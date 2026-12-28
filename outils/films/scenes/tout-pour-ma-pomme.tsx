// « Tout pour ma pomme ». Quatre amis autour d’un coffre, des regards en coin, et des cloches qui racontent la vérité.
import type { ChoixPomme } from "@blink/shared";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort, secousse, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Confettis, Eclats, G, H, largeur, Main, Onde, Pion, T, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { Chocolat, Choix, Cloche, Coffre, CoffreVide } from "../moteur/accessoires";
import { Ecran, surTelephone, Tuile } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const TABLE = [HERO, TOM, SAMIR, LEA], XS = [180, 480, 800, 1100];
/** Règles du jeu à quatre : 8 pièces au coffre, 2 de mise. */
const COFFRE = 8, MISE = 2;

function instants(m: Montage) {
  const pose = 0.75, plein = m.mot(1, "plein") - 0.05, louche = m.mot(1, "amis"), ecran = m.v(2).a - 0.25, partager = m.mot(2, "partager") - 0.15, rafler = m.mot(2, "tout rafler") - 0.05, touche = m.v(2).b + 0.08, cloche = touche + 0.35;
  const un = m.v(3).a - 0.25, leve = m.mot(3, "seul") - 0.05, tout = m.mot(3, "prends") - 0.05, mais = m.mot(3, "Mais") - 0.1, leve2 = m.mot(3, "plusieurs") - 0.1, perdez = m.mot(3, "perdez") - 0.05, va = m.mot(3, "coffre") - 0.05;
  return { pose, plein, louche, ecran, partager, rafler, touche, cloche, un, leve, tout, mais, leve2, perdez, va };
}
function Nappe() {
  return (
    <>
      <path d={`M-20 602Q640 556 1300 602V${H + 20}H-20Z`} fill={C.lampe} stroke={C.nuit} strokeWidth={8} />
      {Array.from({ length: 9 }, (_, i) => i % 2 === 0 && <path key={i} d={`M${-20 + i * 147} ${602 - 23 * Math.sin((Math.PI * i) / 9)}Q${50 + i * 147} ${592 - 23 * Math.sin((Math.PI * (i + 0.5)) / 9)} ${127 + i * 147} ${602 - 23 * Math.sin((Math.PI * (i + 1)) / 9)}V${H + 20}H${-20 + i * 147}Z`} fill={C.store} />)}
      <path d="M-20 602Q640 556 1300 602" fill="none" stroke={C.nuit} strokeWidth={8} />
    </>
  );
}
/** Pièces en chocolat qui volent. */
function Pluie({ t, a, de, vers: b, n, taille = 58, fleche = 150, ecart = 0.06 }: { t: number; a: number; de: [number, number]; vers: [number, number]; n: number; taille?: number; fleche?: number; ecart?: number }) {
  return <>{Array.from({ length: n }, (_, i) => { const q = (t - a - i * ecart) / 0.55; return q < 0 || q > 1 ? null : <Chocolat key={i} x={mele(de[0], b[0], q)} y={mele(de[1], b[1], q) - Math.sin(q * Math.PI) * (fleche + (i % 3) * 30)} taille={taille} tour={q * 1.4 + i * 0.2} />; })}</>;
}
function Somme({ t, a, x, y, n, tenue = 1.4 }: { t: number; a: number; x: number; y: number; n: number; tenue?: number }) {
  if (t < a || t > a + tenue + 0.3) return null;
  const s = n < 0 ? `−${-n}` : `+${n}`, l = largeur(s, 84);
  return <G x={x} y={y + av(t, a, 0.8) * (n < 0 ? 18 : -24)} e={ressort(t, a)} op={1 - av(t, a + tenue, 0.3, "lin")}><T x={-34} taille={84} contour={9} couleur={n < 0 ? C.store : C.lampe}>{s}</T><Chocolat x={l / 2 + 14} y={-29} taille={70} /></G>;
}

function Amis({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tombe = av(t, k.pose - 0.35, 0.5, "sol"), louche = av(t, k.louche, 0.35), choc = t > k.pose ? Math.exp(-7 * (t - k.pose)) : 0;
  return (
    <>
      <Ciel t={t} /><Titre t={t} a={0.3} tenue={2.9} y={122} taille={92} max={1120}>Tout pour ma pomme</Titre>
      {TABLE.map((p, i) => {
        const x = [128, 338, 942, 1152][i]!, cote = i < 2 ? 1 : -1, pres = louche * cote * 30, voisin = i % 2 ? -1 : 1;
        // D’abord des sourires entre amis ; puis les yeux glissent vers le coffre, un par un.
        const regard = t < k.pose ? [0, -0.8] : t < k.louche ? [(t - k.pose) % 1.1 < 0.55 ? voisin * 0.9 : cote * 0.8, 0] : Math.sin((t - k.louche) * 4 + i * 1.9) > 0.55 ? [-cote * 0.9, 0] : [cote, -0.1];
        return <Pion key={i} {...p} x={x + pres} y={612 - choc * 10} taille={214} rot={louche * cote * 7} regard={regard} sourcils={louche} clin={cligne(t, i)} ecrase={1 - 0.1 * choc} />;
      })}
      <Nappe />
      <G x={640} y={mele(-330, 452, tombe)} ex={1 + 0.1 * choc} ey={1 - 0.12 * choc}><Coffre taille={360} /></G>
      <Eclats t={t} a={k.pose - 0.05} x={640} y={590} r={300} n={14} couleurs={[C.lampe, C.ambre]} />
      {Array.from({ length: 10 }, (_, i) => { const u = t - k.plein - i * 0.05, g = -Math.PI / 2 + (i - 4.5) * 0.17; return u < 0 || u > 1.5 ? null : <Chocolat key={i} x={640 + Math.cos(g) * 560 * u} y={360 + Math.sin(g) * 760 * u + 980 * u * u} taille={64} tour={u * 1.5 + i * 0.1} />; })}
    </>
  );
}

const TEL = { x: 930, y: 372, h: 690, rot: 3 };
function Secret({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), monte = av(t, k.ecran + 0.05, 0.5, "rebond"), tel = { ...TEL, y: mele(1200, TEL.y, monte) };
  const but = [trajet(t, [[0, 260], [k.partager - 0.3, 250, 0.35], [k.rafler - 0.32, 262, 0.35]]), trajet(t, [[0, 760], [k.partager - 0.3, 350, 0.35], [k.rafler - 0.32, 610, 0.35]])] as const, d = surTelephone(but, tel);
  const choisi = av(t, k.touche, 0.08), couvre = av(t, k.cloche, 0.4, "sol"), survol = (y: number) => borne(1 - Math.abs(but[1] - y) / 130) * (t > k.partager - 0.3 ? 1 : 0);
  const carte = (y: number, quoi: ChoixPomme, nom: string, sous: string, c: number) => {
    const s = survol(y + 127);
    return <Tuile x={20} y={y} l={350} h={254} choisie={c} couleur={C.pomme}><rect x={-175} y={-127} width={350} height={254} rx={24} fill="none" stroke={C.pomme} strokeWidth={6 * s} /><Choix quoi={quoi} x={-105} y={-16} taille={116 * (1 + 0.14 * s)} /><T x={-36} y={0} taille={35} ancre="g" max={196} couleur={c > 0.5 ? C.nuit : C.lampe}>{nom}</T><T x={-160} y={92} taille={20} police="texte" ancre="g" max={322} couleur={c > 0.5 ? C.nuit : C.lampe}>{sous}</T></Tuile>;
  };
  const chut = t > k.cloche;
  return (
    <>
      <Ciel t={t} graine={7} />
      <path d={`M-20 640Q640 590 1300 640V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      {/* Les voisins essaient de voir. */}
      {[TOM, SAMIR].map((p, i) => { const q = av(t, k.ecran + 0.7 + i * 0.35, 0.5, "rebond"); return <Pion key={i} {...p} x={mele(-140, 96 + i * 26, q) + flotte(t, i) * 8} y={i ? 668 : 424} taille={i ? 170 : 150} rot={q * 14} ombre={i === 1} regard={chut ? [0.4, 0.3] : [1, 0]} sourcils={chut ? -0.6 : 0.5} clin={cligne(t, i + 5)} />; })}
      <Pion {...HERO} x={420} y={690} taille={300} regard={chut ? [-0.9, 0] : t > k.partager - 0.6 ? [1, mele(-0.6, 0.1, av(t, k.rafler - 0.3, 0.3))] : [-0.8 * Math.sin(t * 3), 0]} sourcils={av(t, k.rafler - 0.2, 0.3) * 0.9} clin={cligne(t, 4)} ecrase={1 - 0.1 * Math.exp(-8 * Math.abs(t - k.cloche - 0.36))} />
      <Telephone id="pomme" {...tel}>
        <Ecran perso={HERO} titre="À TOI !" suite="Choisis en secret.">
          <T x={20} y={174} taille={27} ancre="g" max={350}>{`${COFFRE} pièces dans le coffre`}</T>
          {carte(200, "partage", "Partager", "Si tous partagent : 2 pièces chacun", 0)}
          {carte(472, "rafle", "Rafler", "Seul à rafler : tu prends les 8 pièces", choisi)}
          {couvre > 0 && <><rect width={390} height={724} y={128} fill={C.nuit} opacity={0.8 * couvre} /><Cloche x={195} y={mele(-200, 440, couvre)} taille={330} /></>}
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.touche} x={d[0]} y={d[1]} r={140} couleur={C.pomme} />
      <Main x={d[0]} y={d[1] + 8 + (1 - monte) * 200 + av(t, k.cloche - 0.05, 0.4, "entree") * 500} appui={av(t, k.touche - 0.1, 0.1) * (1 - av(t, k.touche + 0.16, 0.12))} e={0.95} />
    </>
  );
}

const ROND1: ChoixPomme[] = ["rafle", "partage", "partage", "partage"], ROND2: ChoixPomme[] = ["rafle", "rafle", "partage", "partage"];
function Verite({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), deux = t >= k.mais + 0.28, choix = deux ? ROND2 : ROND1, a = deux ? k.leve2 : k.leve;
  const vide = deux ? av(t, k.va + 0.3, 0.6) : av(t, k.tout + 0.3, 0.6), claque = deux ? secousse(t, k.perdez, 8) : 0;
  return (
    <>
      <Ciel t={t} graine={11} />
      <CoffreVide x={640 + claque} y={152} taille={246} vide={vide} ex={1 + 0.2 * Math.sin(t * 20) * vide * (1 - vide)} />
      {TABLE.map((p, i) => {
        const x = XS[i]!, rafle = choix[i] === "rafle", gagne = deux ? !rafle : rafle, quand = deux ? (rafle ? k.perdez : k.va + 0.45) : k.tout + 0.35, fait = t > quand;
        const joie = fait && gagne ? Math.abs(Math.sin((t - quand) * 6.5)) * 46 : 0, triste = (deux ? t > k.perdez : t > k.tout + 0.3) && !gagne;
        return <Pion key={i} {...p} x={x + (deux && rafle ? secousse(t, k.perdez, 12) : 0)} y={612} taille={214} haut={joie} ecrase={(1 + joie / 420) * (triste ? 0.92 : 1)} regard={t < a + 0.2 ? [0, 0.6] : triste ? (deux ? [i ? -0.9 : 0.9, 0.2] : vers(x, 500, XS[0]!, 460)) : [0, -0.9]} sourcils={triste ? -0.9 : rafle && t < quand ? 0.9 : 0} clin={cligne(t, i + 1)} />;
      })}
      <Nappe />
      {TABLE.map((_, i) => {
        // Les cloches de la première manche s’envolent ; celles de la seconde retombent, puis s’envolent à leur tour.
        const d = i * 0.07, haut = deux ? av(t, a + d, 0.42, "entree") : av(t, a + d, 0.42, "entree"), tombe = deux ? av(t, k.mais + 0.3 + d * 0.5, 0.32, "sol") : 1, x = XS[i]!, vu = haut > 0.02, y = mele(mele(-420, 0, tombe), -720, haut), r = choix[i] === "rafle";
        return (
          <G key={i} x={x} y={640}>
            {(vu || (!deux && t > k.mais)) && <Choix quoi={choix[i]!} y={-4} taille={r ? 176 : 150} ex={1} rot={r && t < (deux ? k.perdez : k.tout) + 0.4 ? Math.sin(t * 14) * 9 : 0} op={deux ? 1 : 1 - av(t, k.mais, 0.2)} />}
            {y > -640 && <Cloche y={y} taille={186} rot={haut * (i % 2 ? 18 : -18)} />}
          </G>
        );
      })}
      {!deux && <><Pluie t={t} a={k.tout + 0.05} de={[640, 150]} vers={[XS[0]!, 520]} n={COFFRE} /><Somme t={t} a={k.tout + 0.45} x={XS[0]!} y={368} n={COFFRE} tenue={Math.max(0.5, k.mais - k.tout - 0.6)} /></>}
      {deux && (
        <>
          {[0, 1].map((i) => <G key={i}><Eclats t={t} a={k.perdez} x={XS[i]!} y={620} n={12} r={170} couleurs={[C.store, C.lampe]} /><Somme t={t} a={k.perdez + 0.05} x={XS[i]!} y={368} n={-MISE} tenue={2.6} /></G>)}
          {[2, 3].map((i) => <G key={i}><Pluie t={t} a={k.va + 0.2} de={[640, 150]} vers={[XS[i]!, 520]} n={COFFRE / 2} ecart={0.1} /><Somme t={t} a={k.va + 0.75} x={XS[i]!} y={368} n={COFFRE / 2} tenue={3} /></G>)}
          <Confettis t={t} a={k.va + 0.8} n={30} x0={680} l={540} duree={1.5} />
        </>
      )}
    </>
  );
}

export const toutPourMaPomme: Definition = {
  id: "tout-pour-ma-pomme",
  voix: [1, 2, 3].map((n) => `film.tout-pour-ma-pomme.${n}`),
  pauses: { 1: 0.45, 2: 1.05 },
  queue: 1,
  musique: { fichier: "couche_verger.ogg", gain: -10 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.ecran ? <Amis t={t} m={m} /> : t < k.un ? <Secret t={t} m={m} /> : <Verite t={t} m={m} />}<Clin t={t} a={k.ecran} /><Clin t={t} a={k.un} /></>;
  },
  sons: (m) => {
    const k = instants(m);
    return [
      { t: k.pose - 0.05, son: "fumee_pouf", gain: -5 }, { t: k.plein, son: "jackpot_pieces", gain: -7, duree: 1.2 },
      { t: k.ecran - 0.12, son: "transition", gain: -6 }, { t: k.partager - 0.1, son: "clic_retour", gain: -10 }, { t: k.rafler - 0.1, son: "clic_retour", gain: -10 }, { t: k.touche, son: "clic", gain: -2 }, { t: k.cloche + 0.28, son: "verdict_bon", gain: -10 },
      { t: k.un - 0.12, son: "transition", gain: -6 }, { t: k.leve, son: "station_ouvre", gain: -8 }, { t: k.tout + 0.1, son: "jackpot_pieces", gain: -4 },
      { t: k.mais + 0.5, son: "saut_case", gain: -5 }, { t: k.leve2, son: "station_ouvre", gain: -8 }, { t: k.perdez, son: "verdict_mauvais", gain: -5 }, { t: k.va + 0.3, son: "jackpot_pieces", gain: -5 }, { t: k.va + 0.8, son: "verdict_bon", gain: -7 },
    ];
  },
};
