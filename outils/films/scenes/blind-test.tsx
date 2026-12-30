// « Blind test ». Tout bat au rythme de l’extrait : les barres, les pions, et les points qui fondent. L’extrait est « La Lettre à Élise »,
// de Beethoven, jouée par son.py : une œuvre du domaine public, aucune musique du commerce.
import { pointsMoitie } from "@serveur/mini-jeux/blind-test";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, flotte, mele, ressort, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, Main, Onde, Pion, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Champ, ClavierTel, Ecran, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
/** Pulsation de l’extrait : 132 croches à la minute, comme dans son.py. */
const BAT = 60 / 132;
const REPONSE = "lettre a elise beethoven", FILM = "titanic";

function instants(m: Montage) {
  const tel = m.mot(1, "écris") - 0.55, ecrit = m.mot(1, "écris") + 0.1;
  const ecran = m.v(2).a - 0.25, titre = m.mot(2, "titre") - 0.05, artiste = m.mot(2, "artiste") - 0.1, deux = m.mot(2, "deux") - 0.05, envoi = m.mot(2, "même réponse") + 0.1;
  const film = m.mot(2, "Pour un") - 0.15, nom = m.mot(2, "écris son nom") - 0.35, envoi2 = m.v(2).b + 0.05, course = m.v(3).a - 0.25, un = m.mot(3, "rapide") + 0.05, trois = m.v(3).b + 0.35;
  return { tel, ecrit, ecran, titre, artiste, deux, envoi, film, nom, envoi2, course, un, trois };
}
const BARRES = [34, 58, 82, 52, 94, 66, 40];
/** La télé pendant l’écoute : ce qu’on cherche à gauche ; à droite la pochette où dansent les barres de l’extrait, et son disque qui tourne. */
function Ecoute({ t, extrait, lignes, corps }: { t: number; extrait: string; lignes: readonly string[]; corps: number }) {
  return (
    <>
      <Colline t={t} y={606} courbe={50} />
      <T x={64} y={216} taille={122} ancre="g" couleur={C.douce}>{extrait}</T>
      {lignes.map((l, i) => <T key={i} x={64} y={250 + corps * (0.75 + i * 1.08)} taille={corps} ancre="g">{l}</T>)}
      <G x={930} y={316} e={1.08}>
        <G x={107} rot={t * 150}><circle r={165} fill={C.encre} /><path d="M0-139A139 139 0 0 1 139 0M0 139A139 139 0 0 1-139 0M0-112A112 112 0 0 1 112 0M0 112A112 112 0 0 1-112 0" fill="none" stroke={C.douce} strokeWidth={6} /></G>
        <rect x={-180} y={-180} width={360} height={360} rx={16} fill={C.papier} />
        {BARRES.map((b, i) => { const h = 3.6 * b * (0.4 + 0.6 * Math.abs(Math.sin(t * (3.1 + alea(i, 2) * 2.4) + i * 1.7)) * (0.62 + 0.38 * Math.exp(-3.5 * ((t / BAT) % 1)))); return <path key={i} d={`M${i * 47 - 159} 180v${(17.5 - h).toFixed(1)}a17.5 17.5 0 0 1 35 0V180Z`} fill={C.encre} />; })}
      </G>
    </>
  );
}
function Note({ x, y, e, rot, couleur, double }: { x: number; y: number; e: number; rot: number; couleur: string; double: boolean }) {
  const d = double ? "M-26 34V-40L34-52V22" : "M10 34V-46Q14-22 36-18";
  return <G x={x} y={y} e={e} rot={rot}>{([[C.nuit, 20], [couleur, 10]] as const).map(([c, l]) => <path key={l} d={d} fill="none" stroke={c} strokeWidth={l} strokeLinejoin="round" strokeLinecap="round" />)}{(double ? [[-38, 36], [22, 24]] : [[-3, 36]]).map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx={18} ry={14} fill={couleur} stroke={C.nuit} strokeWidth={6} transform={`rotate(-18 ${a} ${b})`} />)}</G>;
}
/** Les notes sortent de derrière la télé : sur ses côtés tant que le titre est là, puis par le haut (`monte` : 0 à 1 ; elles s’effacent entre les deux). */
const Notes = ({ t, x, y, monte }: { t: number; x: number; y: number; monte: number }) => <>{Array.from({ length: 6 }, (_, i) => { const u = (t * 0.42 + i / 6) % 1, g = -Math.PI * (monte > 0.5 ? 0.24 + 0.104 * i : i % 2 ? 0.08 + 0.05 * alea(i, 5) : 0.92 - 0.05 * alea(i, 5)); return <Note key={i} x={x + Math.cos(g) * (240 + 230 * u)} y={y + Math.sin(g) * (130 + 140 * u)} e={Math.sin(Math.PI * u) * 1.05 * Math.abs(1 - 2 * monte)} rot={flotte(t, i, 2) * 16} couleur={[C.lagon, C.rose, C.pomme, C.mandarine, C.papier][i % 5]!} double={i % 3 !== 1} />; })}</>;
/** Un pion qui danse sur le temps. */
const danse = (t: number, i: number) => { const b = (t / BAT / 2 + i * 0.5) % 1; return { haut: 26 * Math.sin(Math.PI * b), rot: 9 * Math.sin((t / BAT) * Math.PI + i), ecrase: 1 + 0.07 * Math.sin(2 * Math.PI * b) }; };

/** Une case à trouver, comme dans le jeu : en pointillés, puis à la couleur du joueur quand elle se retourne, à l’instant `a`. */
function CaseReponse({ x, nom, trouve = [], points = 0, t, a = Infinity, vif = 0 }: { x: number; nom: string; trouve?: readonly string[]; points?: number; t: number; a?: number; vif?: number }) {
  const q = av(t, a, 0.16, "lin"), fait = q > 0.5;
  return (
    <G x={x} y={307} ex={Math.max(0.05, Math.abs(Math.cos(Math.PI * q)))} e={1 + 0.06 * vif + 0.06 * Math.sin(Math.PI * av(t, a, 0.4, "lin"))}>
      <rect x={-84} y={-50} width={168} height={100} rx={14} fill={fait ? TEINTE[HERO.couleur] : C.papier} stroke={fait ? TEINTE[HERO.couleur] : vif > 0.1 ? C.encre : C.bord} strokeWidth={3 + 2 * vif} strokeDasharray={fait ? undefined : "8 6"} />
      {fait ? <><path d="M-68-25l5 5 9-11" fill="none" stroke={C.encre} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /><T x={-47} y={-19} taille={18} police="texte" ancre="g">{nom}</T><T x={73} y={-19} taille={19} ancre="d">{`+${points}`}</T>{trouve.map((s, i) => <T key={i} x={-70} y={10 + i * 26} taille={24} ancre="g">{s}</T>)}</>
        : <T x={-68} y={9} taille={25} ancre="g">{nom}</T>}
    </G>
  );
}
/** Le milieu des deux cases, côte à côte. */
const [CASE_1, CASE_2] = [105, 285];

const Decor = ({ t, y = 492 }: { t: number; y?: number }) => <><Ciel /><Colline t={t} y={y} courbe={56} /></>;
/** Le téléphone en gros plan : le bas de l’appareil sort du cadre. */
const TEL = { x: 1037, y: 459, h: 805 };
function Ecouter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.tel, 0.5, "rebond"), glisse = av(t, k.tel, 0.5), monte = av(t, k.tel + 0.3, 0.4, "douce"), tel = { ...TEL, x: mele(1560, TEL.x, arrive) }, n = Math.floor(borne((t - k.ecrit) / 1.1) * 15);
  const tv = { x: mele(640, 417, glisse), y: mele(372, 330, monte), l: mele(600, 640, monte) * (1 + 0.012 * Math.exp(-4 * ((t / BAT) % 1))) };
  return (
    <>
      <Decor t={t} />
      <Notes t={t} x={tv.x} y={tv.y} monte={monte} />
      <Tele id="blind" {...tv}><Ecoute t={t} extrait="1/12" lignes={["Le titre", "et l’artiste"]} corps={112} /></Tele>
      <Titre t={t} a={0.25} tenue={Math.max(1.3, k.tel - 1.15)} x={tv.x} y={140} taille={132}>Blind test</Titre>
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = mele([108, 274, 1000, 1168][i]!, [120, 313, 507, 700][i]!, glisse); return <Pion key={i} {...p} x={x} y={690} taille={166} {...danse(t, i)} regard={i === 0 && t > k.tel + 0.2 ? [1, -0.4] : vers(x, 600, tv.x, tv.y)} clin={cligne(t, i)} />; })}
      {arrive > 0 && (
        <Telephone id="b1" {...tel}>
          <Ecran perso={HERO} question={["Le titre et l’artiste"]} reste={0.92 - (t - k.tel) * 0.03} regard={[-0.7, 0.8]}>
            <Champ y={180} t={t} texte={REPONSE.slice(0, n)} exemple={"ex.\u00a0: Zaz Je veux"} couleur={TEINTE[HERO.couleur]} />
            <CaseReponse x={CASE_1} nom="Titre" t={t} /><CaseReponse x={CASE_2} nom="Artiste" t={t} />
            <ClavierTel y0={452} appui={t > k.ecrit && n < 15 ? REPONSE[n - (n % 2)] : null} />
          </Ecran>
        </Telephone>
      )}
    </>
  );
}

/** Le téléphone en très gros : le champ et les cases prennent l’écran. */
function Repondre({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), film = t >= k.film + 0.24, bascule = av(t, k.film, 0.24, "entree") - av(t, k.film + 0.24, 0.3, "sortie"), tel = { x: 905, y: 730, h: 1326 }, monte = av(t, k.ecran + 0.03, 0.5, "rebond"), y = mele(1500, tel.y, monte);
  const texte = film ? FILM : REPONSE, a = film ? k.nom : k.ecran + 0.4, b = film ? k.envoi2 - 0.3 : k.deux + 0.1, envoi = film ? k.envoi2 : k.envoi, ecrit = t > envoi + 0.12 ? "" : texte.slice(0, Math.floor(borne((t - a) / (b - a)) * texte.length + 0.001));
  const fleche = surTelephone([346, 212], tel), mainY = trajet(t, [[0, 900], [k.envoi - 0.5, fleche[1], 0.4, "sortie"], [k.envoi + 0.2, 900, 0.4, "entree"], [k.envoi2 - 0.5, fleche[1], 0.4, "sortie"], [k.envoi2 + 0.2, 900, 0.4, "entree"]]), appui = Math.max(...[k.envoi, k.envoi2].map((e) => av(t, e - 0.08, 0.08) * (1 - av(t, e + 0.14, 0.12))));
  const vif = (c: number, d = 0.5) => Math.max(0, Math.sin(Math.PI * borne((t - c) / d))), joie = Math.max(vif(k.envoi + 0.15, 0.7), vif(k.envoi2 + 0.15, 0.7));
  return (
    <>
      <Decor t={t} y={366} />
      <G ey={1 - bascule} y={bascule * 212}><Tele id="b2" x={285} y={212} l={490}>{film ? <Ecoute t={t} extrait="2/12" lignes={["Film"]} corps={210} /> : <Ecoute t={t} extrait="1/12" lignes={["Le titre", "et l’artiste"]} corps={122} />}</Tele></G>
      <Eclats t={t} a={k.envoi + 0.2} x={285} y={560} r={250} n={16} /><Eclats t={t} a={k.envoi2 + 0.2} x={285} y={560} r={250} n={16} />
      <Pion {...HERO} x={285} y={690} taille={270} {...danse(t, 0)} haut={danse(t, 0).haut * 0.5 + joie * 80} regard={t < k.titre ? [0, -1] : [1, -0.3]} humeur={joie > 0.02 ? "clin" : undefined} clin={cligne(t, 2)} />
      <Telephone id="b3" {...tel} y={y}>
        <Ecran perso={HERO} question={[film ? "Le nom du film" : "Le titre et l’artiste"]} reste={film ? 0.95 - (t - k.film) * 0.03 : 0.86 - (t - k.ecran) * 0.03} regard={[-0.7, 0.8]}>
          <Champ y={180} t={t} texte={ecrit} exemple={film ? "ex.\u00a0: Le Parrain" : "ex.\u00a0: Zaz Je veux"} couleur={TEINTE[HERO.couleur]} envoye={appui} />
          {film ? <><CaseReponse key="f" x={CASE_1} nom="Film" trouve={["Titanic"]} points={pointsMoitie("principal", true, 3600)} t={t} a={k.envoi2 + 0.12} /><CaseReponse key="b" x={CASE_2} nom="Bonus" t={t} /></>
            : <><CaseReponse key="t" x={CASE_1} nom="Titre" trouve={["La Lettre", "à Élise"]} points={pointsMoitie("principal", false, 6000)} t={t} a={k.envoi + 0.12} vif={vif(k.titre)} /><CaseReponse key="a" x={CASE_2} nom="Artiste" trouve={["Beethoven"]} points={pointsMoitie("second", false, 6000)} t={t} a={k.envoi + 0.3} vif={vif(k.artiste)} /></>}
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.envoi} x={fleche[0]} y={fleche[1]} r={90} /><Onde t={t} a={k.envoi2} x={fleche[0]} y={fleche[1]} r={90} />
      <Main x={fleche[0] + (mainY - fleche[1]) * 0.7} y={mainY + 10} appui={appui} e={1.3} rot={-38} />
    </>
  );
}

/** Les points fondent avec la musique : chacun garde ce qu’il reste au moment où il trouve. */
function Vite({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), delai = (u: number) => 30_000 * borne((u - k.course - 0.25) / (k.trois - k.course + 0.1)), valeur = pointsMoitie("principal", false, delai(t));
  const files = [{ p: HERO, a: k.un, x: 250 }, { p: TOM, a: (k.un + k.trois) / 2 + 0.1, x: 640 }, { p: LEA, a: k.trois, x: 1030 }], reste = (valeur - 250) / 250;
  return (
    <>
      <Decor t={t} />
      <Confettis t={t} a={k.un} n={22} x0={180} l={300} duree={1.2} />
      <rect x={190} y={56} width={900} height={40} rx={20} fill={C.encre} opacity={0.16} /><rect x={190} y={56} width={900 * mele(0.5, 1, reste)} height={40} rx={20} fill={C.encre} />
      <T x={640} y={290} taille={210}>{String(valeur)}</T>
      {files.map(({ p, a, x }, i) => {
        const fait = t >= a, pts = pointsMoitie("principal", false, delai(a)), joie = fait ? Math.abs(Math.sin((t - a) * 6.4)) * 60 * Math.exp(-0.9 * (t - a)) * (1 - i * 0.25) : 0, e = 0.72 + (0.5 * (pts - 250)) / 250;
        return (
          <G key={i}>
            <Eclats t={t} a={a} x={x} y={460} n={12} r={150} couleurs={[TEINTE[p.couleur], C.papier]} />
            <Pion {...p} x={x} y={690} taille={230} {...(fait ? {} : danse(t, i))} haut={fait ? joie : danse(t, i).haut} regard={fait ? [0, -0.8] : vers(x, 600, 640, 240)} humeur={fait ? (i === 0 ? "clin" : undefined) : t > k.un + 0.2 ? "surpris" : undefined} clin={cligne(t, i + 4)} />
            {fait && <G x={x} y={466 - av(t, a, 0.4) * 10 - joie} e={ressort(t, a)}><T taille={108 * e}>{`+${pts}`}</T></G>}
          </G>
        );
      })}
    </>
  );
}

export const blindTest: Definition = {
  id: "blind-test",
  sol: "lilas",
  voix: [1, 2, 3].map((n) => `film.blind-test.${n}`),
  pauses: { 1: 0.7, 2: 0.95 },
  queue: 1.3,
  musique: { fichier: "lettre-a-elise", gain: -8 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.ecran ? <Ecouter t={t} m={m} /> : t < k.course ? <Repondre t={t} m={m} /> : <Vite t={t} m={m} />}<Clin t={t} a={k.ecran} /><Clin t={t} a={k.course} /></>;
  },
  sons: (m) => {
    const k = instants(m);
    return [
      { t: k.tel, son: "notification", gain: -9 }, { t: k.ecran - 0.12, son: "transition", gain: -8 }, { t: k.envoi, son: "clic", gain: -2 }, { t: k.envoi + 0.14, son: "verdict_bon", gain: -6 }, { t: k.envoi + 0.34, son: "pret", gain: -6, vitesse: 1.12 },
      { t: k.film, son: "transition", gain: -8 }, { t: k.envoi2, son: "clic", gain: -2 }, { t: k.envoi2 + 0.14, son: "verdict_bon", gain: -6 }, { t: k.course - 0.12, son: "transition", gain: -8 },
      { t: k.un, son: "pret", gain: -3, vitesse: 1.15 }, { t: (k.un + k.trois) / 2 + 0.1, son: "pret", gain: -5 }, { t: k.trois, son: "pret", gain: -7, vitesse: 0.85 },
    ];
  },
};
