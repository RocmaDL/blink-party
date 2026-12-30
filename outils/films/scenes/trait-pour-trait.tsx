// « Trait pour trait ». Un même trait relie tout : du doigt au téléphone, du téléphone à la télé, puis d’un joueur au suivant.
// Les dessins sont ceux des bots du jeu (trait-pour-trait-dessins.ts), tracés point après point.
import { DESSINS, type TraitModele } from "@serveur/mini-jeux/trait-pour-trait-dessins";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort } from "../moteur/temps";
import { Bloc, C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, jeton, Main, melange, Onde, paupiere, Pion, SOL, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Crayon } from "../moteur/accessoires";
import { Clavier, doigtFrappe, Ecran, EcranTele, frappe, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const MOT = "BATEAU";
const ENCRES = [C.nuit, C.tomate, C.mandarine, C.lilas, jeton("--c-feuille"), C.bleue, C.rose, C.braise], TAILLES = [9, 16, 30];
/** Points : 100 tout de suite, 50 à la fin du temps (90 s). */
const gain = (s: number) => Math.round(50 + 50 * Math.max(0, 1 - s / 90));

/** Longueurs cumulées d’un dessin, pour le tracer à vitesse constante. */
function mesurer(d: readonly TraitModele[]) {
  const traits = d.map(([, , p]) => { const c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c[c.length - 1]! + Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)); return c; });
  return { traits, total: traits.reduce((s, c) => s + c[c.length - 1]! + 60, 0) };
}
const MESURES = new Map<readonly TraitModele[], ReturnType<typeof mesurer>>();
/** Le dessin tracé à `q` (0 à 1), et la pointe du doigt. */
function etat(d: readonly TraitModele[], q: number) {
  const m = MESURES.get(d) ?? mesurer(d); MESURES.set(d, m);
  let reste = q * m.total, pointe: [number, number] = [d[0]![2][0]!, d[0]![2][1]!], encre = d[0]![0], leve = 0;
  const lignes = d.map(([c, taille, p], i) => {
    const cumul = m.traits[i]!, long = cumul[cumul.length - 1]!;
    if (reste <= 0) return null;
    const s = Math.min(reste, long); let k = 1;
    while (k < cumul.length - 1 && cumul[k]! < s) k++;
    const u = borne((s - cumul[k - 1]!) / Math.max(1e-6, cumul[k]! - cumul[k - 1]!)), fin: [number, number] = [mele(p[2 * k - 2]!, p[2 * k]!, u), mele(p[2 * k - 1]!, p[2 * k + 1]!, u)];
    pointe = fin; encre = c;
    if (reste > long && reste < long + 60 && d[i + 1]) { const v = (reste - long) / 60, n = d[i + 1]![2]; pointe = [mele(fin[0], n[0]!, v), mele(fin[1], n[1]!, v)]; leve = Math.sin(Math.PI * v); encre = d[i + 1]![0]; }
    reste -= long + 60;
    return `<${c},${TAILLES[taille]}>M${Array.from({ length: k }, (_, j) => `${p[2 * j]!.toFixed(1)} ${p[2 * j + 1]!.toFixed(1)}`).join("L")}L${fin[0].toFixed(1)} ${fin[1].toFixed(1)}`;
  });
  return { lignes, pointe, encre, leve };
}
/** La feuille blanche du jeu, de côté `l`, avec le dessin. `plate` : celle du téléphone qui dessine, sans arc. */
function Feuille({ x, y, l, dessin, q, e = 1, plate = false }: { x: number; y: number; l: number; dessin: string; q: number; e?: number; plate?: boolean }) {
  const { lignes } = etat(DESSINS[dessin]!, q);
  return <G x={x} y={y} e={(l / 512) * e}><g transform="translate(-256 -256)"><path d={plate ? "M20 0H492Q512 0 512 20V492Q512 512 492 512H20Q0 512 0 492V20Q0 0 20 0Z" : paupiere(512, 512, 20, 32)} fill={C.papier} />{lignes.map((s, i) => { if (!s) return null; const [, c, w, tr] = /^<(\d),(\d+)>(.*)$/.exec(s)!; return <path key={i} d={tr} fill="none" stroke={ENCRES[+c!]} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />; })}</g></G>;
}

function instants(m: Montage) {
  const trace = m.mot(1, "dessine") - 0.55, devine = m.mot(1, "Les") - 0.1, fin = m.v(2).a + 0.1;
  const clavier = m.v(2).a - 0.25, ecrit = m.mot(2, "Écris") + 0.15, envoi = m.mot(2, "savoir") + 0.42, points = m.mot(2, "Plus") - 0.05, gagnes = m.mot(2, "gagnes") + 0.1;
  const tour = m.v(3).a - 0.3;
  return { trace, devine, fin, clavier, ecrit, envoi, points, gagnes, tour };
}

// ---------- Les écrans du jeu ----------
/** Un point du dessin (512 × 512) sur la feuille du téléphone. */
const surFeuille = ([x, y]: readonly [number, number]): [number, number] => [8 + (x / 512) * 374, 340 + (y / 512) * 374];
const OUTILS = [["M11 30Q17 14 24 24T37 18", 3], ["m10 29 15-17 13 11-12 14H17ZM18 20l13 11M14 37h22"], ["M11 30Q17 14 24 24T37 18", 7], ["M13 20h15a8.5 8.5 0 0 1 0 17H18M20 12l-8 8 8 8"], ["M11 30Q17 14 24 24T37 18", 14], ["M13 9h15l8 8v22H13ZM28 9v8h8M19 25l11 8M30 25l-11 8"]] as const;
/** Celui qui dessine : son mot, la feuille sous le doigt, ses crayons sous le pouce. Celui qu’il tient sort de son rond. */
function Dessinateur({ q }: { q: number }) {
  const { encre, pointe } = etat(DESSINS[MOT]!, q), [px, py] = surFeuille(pointe);
  return (
    <Ecran perso={HERO} haut={900} pion={false}>
      <T x={152} y={25} taille={19} police="texte4" ancre="g">Dessine</T><T x={151} y={56} taille={36} ancre="g">{MOT}</T>
      <path d="M25 75l5 6 9-13" fill="none" stroke={C.encre} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />{[54, 71, 88].map((x) => <circle key={x} cx={x} cy={74} r={6} fill={C.encre} opacity={0.16} />)}
      <Pion {...HERO} x={258} y={355} taille={220} ombre={false} humeur="concentre" regard={vers(280, 300, px, py)} />
      <Feuille plate x={195} y={527} l={374} dessin={MOT} q={q} />
      <clipPath id="rond"><path d="M0-31H48V24A24 24 0 0 1 0 24Z" /></clipPath>
      {ENCRES.map((c, i) => { const pris = i === encre; return (
        <G key={i} x={27 + Math.floor(i / 2) * 56} y={748 + (i % 2) * 64} e={pris ? 1.07 : 0.96}><g transform="translate(-24 -24)" clipPath="url(#rond)">
          <circle cx={24} cy={24} r={21.5} fill={pris ? C.encre : c} stroke={pris ? C.encre : C.papier} strokeWidth={4} />
          <g transform={`translate(0 ${pris ? -15 : 13})`} stroke={C.encre} strokeWidth={2.6} strokeLinejoin="round"><path d="M14 60V24L24 6l10 18v36Z" fill={C.lampe} /><path d="M14 60V25q5 5 10 0 5 5 10 0v35Z" fill={c} /><path d="M20 13.2 24 6l4 7.2q-4 2.4-8 0Z" fill={c} /></g>
        </g></G>
      ); })}
      {OUTILS.map(([d, w = 3.4], i) => { const pris = i === 2; return <G key={i} x={251 + Math.floor(i / 2) * 56} y={748 + (i % 2) * 64} e={pris ? 1.07 : 0.96}><circle r={24} fill={pris ? C.encre : C.papier} /><path d={d} transform="translate(-24 -24)" fill="none" stroke={pris ? C.papier : C.encre} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></G>; })}
    </Ecran>
  );
}
/** La télé du jeu : le mot à trouver, le dessin en direct, le crayon sur le trait et celui qui le tient. `range`, de 0 à 1 : fini, il pose son crayon à côté de lui. */
function Direct({ t, q, range = 0 }: { t: number; q: number; range?: number }) {
  const { pointe } = etat(DESSINS[MOT]!, q), e = 555 / 512;
  return (
    <>
      <Colline t={t} y={586} />
      <T x={64} y={188} taille={67} ancre="g">Devinez</T><T x={64} y={253} taille={67} ancre="g">le mot</T>
      {[...MOT].map((_, i) => <Bloc key={i} x={640 + (i - 2.5) * 69} y={73} l={64} h={72} arc={9} coin={19} fond={melange(SOL.pale, C.encre, 0.16)} />)}
      <rect x={426} y={107} width={428} height={12} rx={6} fill={C.braise} />
      <Pion {...HERO} x={184} y={632} taille={220} humeur="concentre" regard={[1, -0.2]} clin={cligne(t, 7)} />
      {[{ p: SAMIR, x: 1006, y: 640 }, { p: LEA, x: 1138, y: 640 }, { p: TOM, x: 1072, y: 508 }].map(({ p, x, y }, i) => <Pion key={i} {...p} x={x} y={y} taille={160} ombre={i < 2} regard={[-1, -0.2]} clin={cligne(t, i + 20)} />)}
      <Feuille x={640} y={407} l={555} dessin={MOT} q={q} />
      <Crayon x={mele(362.5 + pointe[0] * e, 313, range)} y={mele(129.5 + pointe[1] * e, 630, range)} l={mele(150, 180, range)} rot={mele(45, 8, range)} />
    </>
  );
}
/** Celui qui devine : le dessin, son pion qui le regarde, les lettres à trouver, le clavier. */
function Devineur({ q, f }: { q: number; f: ReturnType<typeof frappe> }) {
  return (
    <Ecran perso={TOM} haut={900} pion={false}>
      <T x={152} y={25} taille={18} police="texte" ancre="g">Devine le dessin</T><T x={152} y={46} taille={18} ancre="g">d’Inès</T>
      <Feuille x={121} y={196} l={218} dessin={MOT} q={q} />
      <Pion {...TOM} x={314} y={302} taille={132} ombre={false} regard={[-1, -0.2]} />
      {[...MOT].map((_, i) => { const c = f.ecrit[i]; return <Bloc key={i} x={195 + (i - 2.5) * 58} y={424} l={53} h={60} arc={7} coin={15} fond={c ? C.papier : melange(TEINTE[TOM.couleur], C.encre, 0.16)}>{c && <T y={14} taille={37}>{c}</T>}</Bloc>; })}
      <Clavier perso={TOM} appui={f.appui} pret={f.ecrit.length === MOT.length} />
    </Ecran>
  );
}
/** Trouvé : l’écran que le jeu lui montre aussitôt. */
const Trouve = ({ points }: { points: number }) => (
  <EcranTele perso={TOM} titre="" humeur="clin" haut={420}>
    <circle cx={318} cy={150} r={36} fill={C.encre} /><path d="M303 151l11 12 20-25" fill="none" stroke={C.papier} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
    <T x={195} y={536} taille={42}>{"Trouvé, 1er\u00a0!"}</T><T x={195} y={690} taille={150}>{`+${points}`}</T><T x={195} y={770} taille={20} police="texte" couleur={C.douce}>Pas un mot aux autres.</T>
  </EcranTele>
);

// ---------- Les plans ----------
const TEL = { x: 222, y: 364, h: 700, rot: 0 };
function Dessiner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), entre = av(t, 0.35, 0.6, "rebond"), tel = { ...TEL, y: mele(1400, TEL.y, entre) }, q = av(t, k.trace, k.fin - k.trace, "lin") * 0.86, e = etat(DESSINS[MOT]!, q);
  const [px, py] = surTelephone(surFeuille(e.pointe), tel), pose = av(t, k.trace - 0.3, 0.28), large = mele(640, 760, av(t, 2.6, 0.5, "douce"));
  return (
    <>
      <Ciel /><Colline t={t} y={560} />
      <Titre t={t} a={0.25} tenue={2.3} x={860} y={106} taille={92} max={720}>Trait pour trait</Titre>
      {/* Le titre parti, la télé prend sa place. */}
      <Tele id="t1" x={mele(1700, 860, av(t, 0.45, 0.6, "rebond"))} y={572 - (470 / 1360) * large} l={large}><Direct t={t} q={q} /></Tele>
      {[TOM, SAMIR, LEA].map((p, i) => { const x = [531, 830, 1120][i]!, a = k.devine + i * 0.16, doute = t > a; return (
        <G key={i}>
          <Pion {...p} x={x} y={692} taille={154} regard={vers(x, 620, 860, 300)} humeur={doute ? "concentre" : undefined} rot={doute ? 8 * Math.sin((t - a) * 5 + i) : 0} clin={cligne(t, i)} haut={18 * Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.35)))} />
          <G x={x + 100} y={604} e={ressort(t, a)} rot={flotte(t, i, 2) * 8}><T y={24} taille={76}>?</T></G>
        </G>
      ); })}
      <Telephone id="t2" {...tel}><Dessinateur q={q} /></Telephone>
      <Main x={mele(420, px, pose)} y={mele(900, py - e.leve * 26, pose)} appui={pose * (1 - 0.7 * e.leve)} e={0.82} />
    </>
  );
}

function Deviner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), f = frappe(t, MOT, k.ecrit, k.envoi - 0.35, k.envoi), tel = { x: 1010, y: mele(1300, 364, av(t, k.clavier + 0.05, 0.5, "rebond")), h: 700, rot: 0 }, q = 0.86 + 0.14 * av(t, k.clavier, 1.4, "lin");
  const [dx, dy] = surTelephone(doigtFrappe(f), { ...tel, y: 364 }), part = av(t, k.envoi + 0.3, 0.4, "entree"), classe = av(t, k.points - 0.05, 0.45, "douce");
  // Le premier à trouver gagne plus : chacun trouve à son tour.
  const files = [{ p: TOM, a: k.envoi + 0.15, s: 9 }, { p: LEA, a: k.points + 0.45, s: 38 }, { p: SAMIR, a: k.gagnes, s: 74 }], ou = (i: number) => mele([322, 112, 684][i]!, [640, 250, 1030][i]!, classe);
  return (
    <>
      <Ciel /><Colline t={t} y={mele(472, 368, classe)} />
      <Tele id="t3" x={mele(400, 640, classe)} y={mele(262, 208, classe)} l={mele(640, 480, classe)}><Direct t={t} q={q} range={av(t, k.clavier + 1.4, 0.45, "douce")} /></Tele>
      {files.map(({ p, a }, i) => <Eclats key={i} t={t} a={a} x={ou(i)} y={mele(604, 484, classe)} n={12} r={140} couleurs={[C.papier, TEINTE[p.couleur]]} />)}
      {files.map(({ p, a, s }, i) => { const x = ou(i), y = mele(690, 564, classe), fait = t > a, pts = gain(s); return (
        <G key={i}>
          <Pion {...p} x={x} y={y} taille={mele(i === 0 ? 220 : 150, 220, classe)} regard={fait ? [0, -0.8] : vers(x, 600, 480, 280)} humeur={fait ? (i === 0 ? "clin" : "malin") : "concentre"} clin={cligne(t, i + 2)} haut={fait ? Math.abs(Math.sin((t - a) * 6.4)) * 64 * Math.exp(-1.1 * (t - a)) : 0} />
          {/* Ses points sont sur son téléphone, puis sous lui quand la scène se range. */}
          {fait && <G x={x} y={680} e={ressort(t, a) * borne(classe * 2 - 1)}><T taille={58 + (pts - 50) * 1.05}>{`+${pts}`}</T></G>}
        </G>
      ); })}
      <G y={av(t, k.points - 0.15, 0.4, "entree") * 900}>
        <Telephone id="t4" {...tel} couleur={TEINTE[TOM.couleur]}>{t > k.envoi + 0.13 ? <Trouve points={gain(files[0]!.s)} /> : <Devineur q={q} f={f} />}</Telephone>
        {t < k.envoi + 0.13 && <Onde t={t} a={k.envoi} x={dx} y={dy} r={110} />}
        <Main x={dx + 6} y={mele(mele(900, dy, av(t, k.ecrit - 0.5, 0.45)), 940, part)} appui={f.pose} couleur={TEINTE[TOM.couleur]} e={0.82} />
      </G>
    </>
  );
}

/** D’un joueur au suivant : 0,4 s de vol, puis le dessin. */
const PAS = 0.78;
/** Le crayon passe de main en main, et chacun fait son dessin. */
function Tourner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), qui = [{ p: HERO, d: MOT }, { p: TOM, d: "CACTUS" }, { p: SAMIR, d: "MAISON" }, { p: LEA, d: "ESCARGOT" }] as const, pas = PAS, x = (i: number) => 181 + i * 306;
  const u = borne((t - k.tour - 0.3) / pas, 0, 3), i = Math.min(2, Math.floor(u)), v = u >= 3 ? 1 : borne((u - i) / 0.55), s = av(v, 0, 1, "douce");
  // La mine suit le trait en cours ; entre deux joueurs, le crayon vole d’une feuille à l’autre.
  const avance = (j: number) => (j === 0 ? 1 : av(t, k.tour + 0.3 + (j - 1 + 0.55) * pas, j === 3 ? 0.9 : 0.45 * pas + 0.12, "lin")), mine = (j: number): [number, number] => { const [a, b] = etat(DESSINS[qui[j]!.d]!, avance(j)).pointe; return [x(j) + (a - 256) * (282 / 512), 240 + (b - 256) * (282 / 512)]; };
  const [ax, ay] = mine(i), [bx, by] = mine(i + 1), cx = mele(ax, bx, s), cy = mele(ay, by, s) - 130 * Math.sin(Math.PI * s) - 460 * av(t, k.tour + 1.3 + 2.55 * pas, 0.4, "recul");
  return (
    <>
      <Ciel /><Colline t={t} y={548} />
      <Confettis t={t} a={k.tour + 0.9 + 3 * pas} n={40} />
      {qui.map(({ p, d }, j) => { const recu = k.tour + 0.3 + (j - 1 + 0.55) * pas, a = j === 0 ? k.tour - 1 : recu, e = av(t, j === 0 ? k.tour + 0.05 : a - 0.05, 0.4, "rebond"), ici = j === 0 ? t < k.tour + 0.3 + 0.2 * pas : t > a && (j === 3 || t < a + pas * 0.5); return (
        <G key={j}>
          {e > 0 && <Feuille x={x(j)} y={240} l={282} dessin={d} q={avance(j)} e={e} />}
          <Pion {...p} x={x(j)} y={680} taille={236} regard={ici ? [0, -1] : vers(x(j), 610, cx, cy)} humeur={ici ? "concentre" : undefined} clin={cligne(t, j)} haut={ici ? 26 * Math.abs(Math.sin((t - k.tour) * 8)) : 0} />
        </G>
      ); })}
      <Crayon x={cx} y={cy} l={200} couleur={TEINTE[qui[v > 0.5 ? i + 1 : i]!.p.couleur]} rot={28 + 360 * s} />
    </>
  );
}

export const traitPourTrait: Definition = {
  id: "trait-pour-trait",
  sol: "lilas",
  voix: [1, 2, 3].map((n) => `film.trait-pour-trait.${n}`),
  pauses: { 1: 0.8, 2: 0.95 },
  queue: 2.1,
  musique: { fichier: "couche_potager.ogg", gain: -10 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.clavier ? <Dessiner t={t} m={m} /> : t < k.tour ? <Deviner t={t} m={m} /> : <Tourner t={t} m={m} />}<Clin t={t} a={k.clavier} /><Clin t={t} a={k.tour} /></>;
  },
  sons: (m) => {
    const k = instants(m), f = [...MOT].map((_, i) => k.ecrit + ((k.envoi - 0.35 - k.ecrit) * i) / (MOT.length - 1)), pas = PAS;
    return [
      { t: k.trace, son: "clic", gain: -8 }, ...[0, 1, 2].map((i) => ({ t: k.devine + i * 0.16, son: `rejoindre_${i + 2}`, gain: -10 })), { t: k.clavier - 0.12, son: "transition", gain: -7 },
      ...f.map((a, i) => ({ t: a, son: "clic", gain: -7, vitesse: 1 + 0.05 * (i % 3) })), { t: k.envoi, son: "clic", gain: -2 }, { t: k.envoi + 0.13, son: "verdict_bon", gain: -4 }, { t: k.points + 0.45, son: "pret", gain: -6 }, { t: k.gagnes, son: "pret", gain: -8, vitesse: 0.88 },
      { t: k.tour - 0.12, son: "transition", gain: -7 }, ...[0, 1, 2].map((i) => ({ t: k.tour + 0.3 + (i + 0.55) * pas, son: `saut_case_${i + 1}`, gain: -5 })),
    ];
  },
};
