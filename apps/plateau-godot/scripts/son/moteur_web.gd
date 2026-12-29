class_name MoteurSonWeb
extends RefCounted
## Lecture des sons par le navigateur (export web seulement). `Sons` s’en sert à la place des lecteurs de Godot.
##
## Pourquoi : dans l’export web, Godot décode un son en entier, sur le fil principal, à sa première lecture. La musique du
## plateau figeait l’image environ 0,4 s sur un PC, plusieurs secondes sur un appareil lent (mesures dans outils/son/README.md).
## Ici, `decodeAudioData` décode en tâche de fond, et la carte son tient seule les boucles, les fondus et la mesure : une image
## qui saute ne s’entend pas. Les fichiers viennent de `/son/` (déjà servis à la page télé), donc pas du .pck.
##
## Un fichier absent ou illisible est signalé par `echec` : `Sons` repasse alors par les lecteurs de Godot.

signal echec(cle: String)

const DOSSIER: String = "/son/"

var _js: JavaScriptObject = null
var _rappel_echec: JavaScriptObject = null   # conservé : sinon Godot le libère


## Vrai si le navigateur sait jouer les sons et que le moteur est en place.
func demarrer() -> bool:
	if not OS.has_feature("web"):
		return false
	JavaScriptBridge.eval(SOURCE, true)
	_js = JavaScriptBridge.get_interface("blinkSon")
	if _js == null:
		return false
	_rappel_echec = JavaScriptBridge.create_callback(_sur_echec)
	_js.surEchec = _rappel_echec
	return true


func _sur_echec(args: Array) -> void:
	if not args.is_empty():
		echec.emit(str(args[0]))


## Prépare des sons courts, un par un, en tâche de fond.
func precharger(fichiers: Dictionary) -> void:
	_js.precharger(JSON.stringify(fichiers))


## Faux si le fichier n’a pas pu être chargé (l’appelant joue alors sa propre version).
func jouer(cle: String, fichier: String, volume: float) -> bool:
	return bool(_js.jouer(cle, DOSSIER + fichier, volume))


## Lance un morceau sur le lecteur `voie` (« musique » ou « ambiance ») ; clé vide : fondu de sortie. `infos` : l’entrée du
## manifeste (fichier, durée, mesure, boucle).
func fond(voie: String, cle: String, infos: Dictionary = {}, volume: float = 0.0, debut: float = 0.0) -> void:
	_js.fond(voie, cle, DOSSIER + str(infos.get("fichier", "")), volume, debut, float(infos.get("duree_s", 0.0)),
		float(infos.get("mesure_s", 0.0)), bool(infos.get("boucle", false)))


## Pose ou retire (clé vide) une couche sur la musique en cours, au début de la prochaine mesure.
func couche(role: String, cle: String, fichier: String, volume: float, duree: float) -> void:
	_js.couche(role, cle, DOSSIER + fichier, volume, duree)


func baisser(db: float, duree: float) -> void:
	_js.baisser(db, duree)


## Une voix parle : la musique et l’ambiance passent dessous, tout le temps qu’elle dure.
func voix(active: bool, db: float) -> void:
	_js.voix(active, db)


func couper(muet: bool) -> void:
	_js.couper(muet)


const SOURCE: String = """
(() => {
  if (window.blinkSon) return;
  const Classe = window.AudioContext || window.webkitAudioContext;
  if (!Classe) return;
  // 32 kHz : rien dans nos sons ne dépasse 16 kHz, et la mémoire des sons décodés baisse d’un tiers
  let ctx;
  try { ctx = new Classe({ sampleRate: 32000 }); } catch (e) { ctx = new Classe(); }
  const gain = (vers, v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(vers); return g; };
  // `fonds` porte la musique et l’ambiance : une voix les fait passer dessous sans toucher aux effets
  const sortie = gain(ctx.destination, 1), effets = gain(sortie, 1), fonds = gain(sortie, 1), baisse = gain(fonds, 1);
  const tampons = new Map(), prets = new Map(), rates = new Set(), voies = new Map(), couches = new Map();
  let creux = { db: 0, fin: 0 };

  // le navigateur interdit le son avant un premier geste, fait sur la page de la télé qui nous contient
  const reveiller = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  for (const f of [window, window.parent]) for (const e of ['pointerdown', 'keydown', 'touchend'])
    try { f.addEventListener(e, reveiller, { capture: true, passive: true }); } catch (x) {}

  const charger = (cle, url) => {
    if (!tampons.has(cle)) tampons.set(cle, fetch(url)
      .then((r) => { if (!r.ok) throw new Error(url + ' : ' + r.status); return r.arrayBuffer(); })
      .then((o) => ctx.decodeAudioData(o))
      .then((b) => { prets.set(cle, b); return b; })
      .catch((e) => { rates.add(cle); console.warn('Son illisible', cle, String(e)); if (S.surEchec) S.surEchec(cle); return null; }));
    return tampons.get(cle);
  };
  const oublier = (cle) => { tampons.delete(cle); prets.delete(cle); };

  const lancer = (b, vers, quand, position, duree, volume, montee, repete = true) => {
    const s = ctx.createBufferSource(), g = gain(vers, 0);
    s.buffer = b; s.loop = repete; s.loopStart = 0; s.loopEnd = duree > 0 ? Math.min(duree, b.duration) : b.duration;
    s.connect(g); s.start(quand, position);
    g.gain.setValueAtTime(0, quand); g.gain.linearRampToValueAtTime(volume, quand + montee);
    return { s, g, volume, quand, montee };
  };
  const eteindre = (l, quand, duree) => {
    const p = l.g.gain, atteint = Math.min(1, Math.max(0, (quand - l.quand) / l.montee)) * l.volume;
    p.cancelScheduledValues(quand); p.setValueAtTime(atteint, quand); p.linearRampToValueAtTime(0, quand + duree);
    l.s.onended = () => { l.s.disconnect(); l.g.disconnect(); };
    l.s.stop(quand + duree + 0.02);
  };
  const prochaineMesure = (m) => m.t0 + Math.max(0, Math.ceil((ctx.currentTime + 0.12 - m.t0) / m.mesure)) * m.mesure;

  const poserCouche = (role) => {
    const c = couches.get(role), m = voies.get('musique');
    if (!c || !m || !m.lecteur || !m.mesure) return;
    if (c.joue && c.joue.cle !== c.cle) {   // l’ancienne s’efface pendant une mesure, puis sa mémoire est rendue
      eteindre(c.joue.lecteur, prochaineMesure(m), m.mesure);
      const vieille = c.joue.cle; c.joue = null;
      setTimeout(() => { if (![...couches.values()].some((x) => x.cle === vieille)) oublier(vieille); }, (m.mesure * 2 + 1) * 1000);
    }
    if (!c.cle || c.joue) return;
    const cle = c.cle;
    charger(cle, c.url).then((b) => {
      const n = voies.get('musique');
      if (!b || n !== m || c.cle !== cle || c.joue) return;
      const q = prochaineMesure(m);
      c.joue = { cle, lecteur: lancer(b, baisse, q, (((q - m.t0) % c.duree) + c.duree) % c.duree, c.duree, c.volume, m.mesure) };
    });
  };

  const S = window.blinkSon = {
    surEchec: null, ctx, sortie,
    precharger(json) {
      const liste = Object.entries(JSON.parse(json));
      const suite = () => { const f = liste.shift(); if (f) charger(f[0], '/son/' + f[1]).then(() => setTimeout(suite, 20)); };
      suite();
    },
    jouer(cle, url, volume) {
      if (rates.has(cle)) return false;
      reveiller();
      const demande = performance.now();
      const partir = (b) => {
        if (!b || ctx.state !== 'running' || performance.now() - demande > 250) return;
        const s = ctx.createBufferSource(), g = gain(effets, volume);
        s.buffer = b; s.connect(g); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start();
      };
      if (prets.has(cle)) partir(prets.get(cle)); else charger(cle, url).then(partir);
      return true;
    },
    fond(voie, cle, url, volume, debut, duree, mesure, repete) {
      const avant = voies.get(voie);
      if (avant && avant.lecteur) eteindre(avant.lecteur, ctx.currentTime, 0.8);
      if (voie === 'musique') for (const c of couches.values()) if (c.joue) { eteindre(c.joue.lecteur, ctx.currentTime, 0.8); c.joue = null; }
      const m = { cle, mesure, lecteur: null, t0: 0 };
      voies.set(voie, m);
      if (!cle) return;
      reveiller();
      charger(cle, url).then((b) => {
        if (!b || voies.get(voie) !== m) return;
        const q = ctx.currentTime + 0.08;
        m.t0 = q - debut;
        m.lecteur = lancer(b, voie === 'musique' ? baisse : fonds, q, debut, duree, volume, repete ? 1.2 : 0.05, repete);
        if (voie === 'musique') for (const r of couches.keys()) poserCouche(r);
      });
    },
    couche(role, cle, url, volume, duree) {
      const c = couches.get(role) || { joue: null };
      Object.assign(c, { cle, url, volume, duree }); couches.set(role, c);
      poserCouche(role);
    },
    baisser(db, duree) {
      const t = ctx.currentTime;
      creux = { db: t < creux.fin ? Math.max(db, creux.db) : db, fin: Math.max(creux.fin, t + duree) };
      const p = baisse.gain, ici = p.value;
      p.cancelScheduledValues(t); p.setValueAtTime(ici, t);
      p.setTargetAtTime(Math.pow(10, -creux.db / 20), t, 0.05);
      p.setTargetAtTime(1, creux.fin, 0.35);
    },
    voix(active, db) { fonds.gain.setTargetAtTime(active ? Math.pow(10, -db / 20) : 1, ctx.currentTime, active ? 0.08 : 0.4); },
    couper(muet) { sortie.gain.setTargetAtTime(muet ? 0 : 1, ctx.currentTime, 0.05); },
    etat() {
      const m = voies.get('musique');
      return JSON.stringify({ ctx: ctx.state, taux: ctx.sampleRate, musique: m && m.lecteur ? m.cle : '', couches: Object.fromEntries([...couches].map(([r, c]) => [r, c.joue ? c.joue.cle : ''])),
        baisse: baisse.gain.value, fonds: fonds.gain.value, tampons: [...prets].reduce((n, [, b]) => n + b.length * b.numberOfChannels * 4, 0), rates: [...rates] });
    },
  };
})();
"""
