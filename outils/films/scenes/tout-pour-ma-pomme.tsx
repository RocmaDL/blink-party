// « Tout pour ma pomme ». Quatre amis autour d’un coffre, des regards en coin, et des cloches qui racontent la vérité.
import type { ChoixPomme } from "@blink/shared";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, mele, ressort, secousse, trajet } from "../moteur/temps";
import { Bloc, C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, type Humeur, largeur, Main, Pion, T, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { Chocolat, Choix, Cloche, Coffre, CoffreVide } from "../moteur/accessoires";
import { Bouton, Ecran, EcranTele, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
/** Deux amis de chaque côté du coffre, d’un bout à l’autre du film. `tete` : où se pose ce qu’il porte, dans le repère du pion. */
const TABLE = [{ p: HERO, x: 138, y: 650, tete: 30 }, { p: TOM, x: 344, y: 622, tete: 31 }, { p: SAMIR, x: 908, y: 622, tete: 29 }, { p: LEA, x: 1128, y: 650, tete: 16 }] as const;
const TAILLE = 212, SOL = 630;
/** Règles du jeu à quatre : 8 pièces au coffre, 2 de mise. */
const COFFRE = 8, MISE = 2;

function instants(m: Montage) {
  const pose = 0.75, plein = m.mot(1, "plein") - 0.05, louche = m.mot(1, "amis"), ecran = m.v(2).a - 0.25, partager = m.mot(2, "partager") - 0.15, rafler = m.mot(2, "tout rafler") - 0.05, touche = m.v(2).b + 0.08, cloche = touche + 0.35;
  const un = m.v(3).a - 0.25, leve = m.mot(3, "seul") - 0.05, tout = m.mot(3, "prends") - 0.05, mais = m.mot(3, "Mais") - 0.1, leve2 = m.mot(3, "plusieurs") - 0.1, perdez = m.mot(3, "perdez") - 0.05, va = m.mot(3, "coffre") - 0.05;
  return { pose, plein, louche, ecran, partager, rafler, touche, cloche, un, leve, tout, mais, leve2, perdez, va };
}
const Decor = ({ t }: { t: number }) => <><Ciel /><Colline t={t} y={526} /></>;
const Ombre = ({ op = 1 }: { op?: number }) => <ellipse cx={640} cy={SOL - 2} rx={176} ry={17} fill={C.encre} opacity={0.16 * op} />;
/** Pièces en chocolat qui volent. */
function Pluie({ t, a, de, vers: b, n, taille = 58, fleche = 150, ecart = 0.06 }: { t: number; a: number; de: [number, number]; vers: [number, number]; n: number; taille?: number; fleche?: number; ecart?: number }) {
  return <>{Array.from({ length: n }, (_, i) => { const q = (t - a - i * ecart) / 0.55; return q < 0 || q > 1 ? null : <Chocolat key={i} x={mele(de[0], b[0], q)} y={mele(de[1], b[1], q) - Math.sin(q * Math.PI) * fleche * (1 + (i % 3) * 0.2)} taille={taille} tour={q * 1.4 + i * 0.2} />; })}</>;
}
/** Ce qu’il gagne ou perd, au-dessus de sa tête. Une perte a sa pastille de papier, comme à la télé. */
function Somme({ t, a, x, y, n, tenue = 1.4 }: { t: number; a: number; x: number; y: number; n: number; tenue?: number }) {
  if (t < a || t > a + tenue + 0.3) return null;
  const perte = n < 0, s = perte ? `−${-n}` : `+${n}`, taille = perte ? 96 : 128, l = largeur(s, taille);
  return <G x={x} y={y + av(t, a, 0.8) * (perte ? 18 : -24)} e={ressort(t, a)} op={1 - av(t, a + tenue, 0.3, "lin")}>{perte && <rect x={-l / 2 - 22} y={-84} width={l + 44} height={98} rx={49} fill={C.papier} />}<T taille={taille} couleur={perte ? C.perte : C.encre}>{s}</T></G>;
}

function Amis({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tombe = av(t, k.pose - 0.35, 0.5, "sol"), louche = av(t, k.louche, 0.35), choc = t > k.pose ? Math.exp(-7 * (t - k.pose)) : 0;
  return (
    <>
      <Decor t={t} /><Titre t={t} a={0.3} tenue={2.9} y={156} taille={124} max={1130}>Tout pour ma pomme</Titre>
      <Eclats t={t} a={k.pose - 0.05} x={640} y={580} r={350} n={14} />
      <Ombre op={tombe} />
      <G x={640} y={mele(-330, SOL - 153, tombe)} ex={1 + 0.1 * choc} ey={1 - 0.12 * choc}><Coffre taille={380} /></G>
      {Array.from({ length: 10 }, (_, i) => { const u = t - k.plein - i * 0.05, g = -Math.PI / 2 + (((i * 7) % 10) - 4.5) * 0.17; return u < 0 || u > 1.5 ? null : <Chocolat key={i} x={640 + Math.cos(g) * 560 * u} y={400 + Math.sin(g) * 700 * u + 980 * u * u} taille={66} tour={u * 1.5 + i * 0.1} />; })}
      {TABLE.map(({ p, x, y }, i) => {
        const cote = i < 2 ? 1 : -1, voisin = i % 2 ? -1 : 1;
        // D’abord des sourires entre amis ; puis les yeux glissent vers le coffre, un par un.
        const regard = t < k.pose ? [0, -0.8] : t < k.louche ? [(t - k.pose) % 1.1 < 0.55 ? voisin * 0.9 : cote * 0.8, 0] : Math.sin((t - k.louche) * 4 + i * 1.9) > 0.55 ? [-cote * 0.9, 0] : [cote, -0.1];
        return <Pion key={i} {...p} x={x + (louche - 1) * cote * 12} y={y} haut={choc * 14} taille={TAILLE} rot={louche * cote * 7} regard={regard} humeur={louche > 0.4 ? "malin" : undefined} clin={cligne(t, i)} ecrase={1 - 0.1 * choc} />;
      })}
    </>
  );
}

const TEL = { x: 906, y: 360, h: 650, rot: 0 };
/** Le milieu des deux touches du choix. */
const PARTAGER = 318, RAFLER = 618;
/** L’icône de « Maintiens pour revoir », comme dans l’app. */
const OEIL_FERME = "M-50-10Q0 38 50-10M-34 7L-46 22M-11 17L-16 35M11 17L16 35M34 7L46 22";
function Secret({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), monte = av(t, k.ecran + 0.05, 0.5, "rebond"), tel = { ...TEL, y: mele(1200, TEL.y, monte) };
  const but = [trajet(t, [[0, 300], [k.partager - 0.3, 322, 0.35], [k.rafler - 0.32, 322, 0.35]]), trajet(t, [[0, 860], [k.partager - 0.3, PARTAGER + 96, 0.35], [k.rafler - 0.32, RAFLER + 66, 0.35]])] as const, d = surTelephone(but, tel);
  const choisi = av(t, k.touche, 0.08), couvre = av(t, k.cloche, 0.4, "sol"), baisse = av(t, k.touche + 0.12, 0.2, "douce"), chut = t > k.cloche;
  const carte = (y: number, quoi: ChoixPomme, nom: string, gain: number, si: string, c: number) => {
    const s = borne(1 - Math.abs(but[1] - y - 80) / 130) * (t > k.partager - 0.3 ? 1 : 0);
    return <Bloc x={195} y={y + 3 * c} l={350} h={285} arc={13} fond={C.creux} tranche={7 - 4 * c} ex={1 + 0.01 * c} ey={1 - 0.06 * c}><Choix quoi={quoi} x={-107} y={2} taille={120 * (1 + 0.07 * s)} /><T x={-28} y={-34} taille={43} ancre="g">{nom}</T><T x={-28} y={22} taille={48} ancre="g">{`+${gain}`}</T><Chocolat x={-4 + largeur(`+${gain}`, 48)} y={5} taille={38} /><T x={-28} y={60} taille={24} ancre="g">{si}</T></Bloc>;
  };
  return (
    <>
      <Decor t={t} />
      {/* Les voisins essaient de voir. */}
      {[TOM, SAMIR].map((p, i) => { const q = av(t, k.ecran + 0.7 + i * 0.35, 0.5, "rebond"); return <Pion key={i} {...p} x={mele(-160, i ? 118 : 294, q)} y={i ? 634 : 612} taille={172} rot={q * 9} regard={chut ? [0.4, 0.3] : [1, 0]} humeur={chut ? "decu" : "malin"} clin={cligne(t, i + 5)} />; })}
      <Pion {...HERO} x={528} y={674} taille={416} regard={chut ? [-0.9, 0] : t > k.partager - 0.6 ? [1, mele(-0.6, 0.1, av(t, k.rafler - 0.3, 0.3))] : [-0.8 * Math.sin(t * 3), 0]} humeur={t > k.rafler - 0.1 ? "malin" : undefined} clin={cligne(t, 4)} ecrase={1 - 0.1 * Math.exp(-8 * Math.abs(t - k.cloche - 0.36))} />
      <Telephone id="pomme" {...tel}>
        {baisse === 0 ? (
          <Ecran perso={HERO} suite="Choisis en secret." question={[`${COFFRE} pièces dans le coffre`]} haut={144} regard={[0, 0.8]}>
            {carte(PARTAGER, "partage", "Partager", COFFRE / 4, "si tous partagent", 0)}
            {carte(RAFLER, "rafle", "Rafler", COFFRE, "si tu es seul", choisi)}
            {["À plusieurs à rafler\u00a0: 2 pièces de moins", "chacun, et le coffre va à ceux qui partagent."].map((l, i) => <T key={i} x={195} y={798 + i * 25} taille={18} police="texte4" couleur={C.douce} max={350}>{l}</T>)}
          </Ecran>
        ) : (
          // Le même écran, quel que soit son choix : un voisin n’y apprend rien.
          <EcranTele perso={HERO} titre="On attend les autres" haut={mele(144, 452, baisse)} pied={mele(660, 437, baisse)} taille={220} regard={[0.8, 0]} humeur="malin">
            <T x={276} y={37} taille={20} ancre="g">3 sur 4</T>
            <Cloche x={195} y={mele(-160, 216, couvre)} taille={200} />
            <T x={195} y={572} taille={30}>Choix enregistré</T>
            <Bouton y={711} h={61} texte="" couleur={C.creux} /><G x={74} y={711} e={0.28}><path d={OEIL_FERME} fill="none" stroke={C.encre} strokeWidth={13} strokeLinecap="round" /></G><T x={222} y={719} taille={25}>Maintiens pour revoir</T>
            <Bouton y={791} h={61} texte="Changer d’avis" couleur={C.creux} />
          </EcranTele>
        )}
      </Telephone>
      <Main x={d[0]} y={d[1] + 8 + (1 - monte) * 200 + av(t, k.cloche - 0.05, 0.4, "entree") * 500} appui={av(t, k.touche - 0.1, 0.1) * (1 - av(t, k.touche + 0.16, 0.12))} e={0.84} rot={-56} />
    </>
  );
}

const ROND1: ChoixPomme[] = ["rafle", "partage", "partage", "partage"], ROND2: ChoixPomme[] = ["rafle", "rafle", "partage", "partage"];
function Verite({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), deux = t >= k.mais + 0.28, choix = deux ? ROND2 : ROND1, a = deux ? k.leve2 : k.leve;
  const vide = deux ? av(t, k.va + 0.3, 0.6) : av(t, k.tout + 0.3, 0.6) * (1 - av(t, k.mais, 0.25)), claque = deux ? secousse(t, k.perdez, 8) : 0;
  const amis = TABLE.map(({ p, x, y, tete }, i) => {
    const rafle = choix[i] === "rafle", gagne = deux ? !rafle : rafle, quand = deux ? (rafle ? k.perdez : k.va + 0.45) : k.tout + 0.35, fait = t > quand;
    const joie = fait && gagne ? Math.abs(Math.sin((t - quand) * 6.5)) * 46 : 0, triste = (deux ? t > k.perdez : t > k.tout + 0.3) && !gagne, ecrase = (1 + joie / 420) * (triste ? 0.92 : 1);
    // Seul à rafler, il jubile et les autres sont déçus ; à plusieurs, c’est l’inverse (logique.ts du jeu).
    const humeur: Humeur | undefined = triste ? "decu" : fait && deux ? "clin" : rafle ? "malin" : undefined;
    return { p, x: x + (deux && rafle ? secousse(t, k.perdez, 12) : 0), y, rafle, quand, joie, triste, ecrase, humeur, sommet: y - joie - ((102 - tete) / 120) * TAILLE * ecrase };
  });
  return (
    <>
      <Decor t={t} />
      {deux && <Confettis t={t} a={k.va + 0.8} n={30} x0={680} l={540} duree={1.5} />}
      {deux && [0, 1].map((i) => <Eclats key={i} t={t} a={k.perdez} x={TABLE[i]!.x} y={560} n={12} r={190} />)}
      <Ombre />
      <CoffreVide x={640 + claque} y={SOL - 153} taille={380} vide={vide} ex={1 + 0.2 * Math.sin(t * 20) * vide * (1 - vide)} />
      {!deux && <Pluie t={t} a={k.tout + 0.05} de={[640, 400]} vers={[166, 430]} n={COFFRE} />}
      {deux && [2, 3].map((i) => <Pluie key={i} t={t} a={k.va + 0.2} de={[640, 400]} vers={[TABLE[i]!.x, 410]} n={COFFRE / 2} fleche={45} ecart={0.1} />)}
      {amis.map(({ p, x, y, joie, triste, ecrase, humeur }, i) => (
        // Sous sa cloche, il regarde ailleurs, l’air de rien.
        <Pion key={i} {...p} x={x} y={y} taille={TAILLE} haut={joie} ecrase={ecrase} regard={t < a + 0.2 ? [i < 2 ? -0.8 : 0.8, -0.6] : triste ? (deux ? [i ? -0.9 : 0.9, 0.2] : vers(x, 480, TABLE[0].x, 430)) : [0, -0.9]} humeur={humeur} clin={cligne(t, i + 1)} />
      ))}
      {amis.map(({ x, sommet, rafle, quand }, i) => {
        // Les cloches de la première manche s’envolent ; celles de la seconde retombent, puis s’envolent à leur tour.
        const d = i * 0.07, haut = av(t, a + d, 0.42, "entree"), tombe = deux ? av(t, k.mais + 0.3 + d * 0.5, 0.32, "sol") : 1, y = mele(mele(-600, 0, tombe), -720, haut), taille = rafle ? 190 : 168;
        return (
          <G key={i} x={x} y={sommet}>
            {haut > 0.02 && <Choix quoi={choix[i]!} x={rafle ? 16 : 0} y={-0.4 * taille} taille={taille} rot={rafle && t < quand ? Math.sin(t * 14) * 9 : 0} op={deux ? 1 : 1 - av(t, k.mais, 0.2)} />}
            {y > -640 && <Cloche y={y - 70} taille={190} rot={haut * (i % 2 ? 18 : -18)} />}
          </G>
        );
      })}
      {!deux && <Somme t={t} a={k.tout + 0.45} x={TABLE[0].x + 8} y={304} n={COFFRE} tenue={Math.max(0.5, k.mais - k.tout - 0.6)} />}
      {deux && [0, 1].map((i) => <Somme key={i} t={t} a={k.perdez + 0.05} x={TABLE[i]!.x} y={262} n={-MISE} tenue={2.6} />)}
      {deux && [2, 3].map((i) => <Somme key={i} t={t} a={k.va + 0.75} x={TABLE[i]!.x} y={304} n={COFFRE / 2} tenue={3} />)}
    </>
  );
}

export const toutPourMaPomme: Definition = {
  id: "tout-pour-ma-pomme",
  sol: "menthe",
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
