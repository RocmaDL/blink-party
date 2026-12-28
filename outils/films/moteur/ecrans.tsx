// Les écrans du téléphone, redessinés dans leur repère de 390 × 844 : mêmes couleurs, mêmes mots, mêmes touches que dans l’app,
// mais on peut y écrire et y poser le doigt image par image. À placer dans <Telephone>.
import type { ReactNode } from "react";
import { alea, av, borne } from "./temps";
import { Blink, C, De, G, largeur, Objet, type Perso, Piece, Pion, T, TEINTE } from "./dessins";

/** Le haut de l’écran : pion, Blinks, pièces, menu. */
function Barre({ perso, blinks = 0, pieces = 0 }: { perso: Perso; blinks?: number; pieces?: number }) {
  return (
    <>
      <Pion {...perso} x={42} y={56} taille={50} ombre={false} />
      <Blink x={210} y={32} l={34} /><T x={240} y={41} taille={24} couleur={C.nuit}>{blinks}</T><Piece x={280} y={32} taille={30} /><T x={300} y={41} taille={24} ancre="g" couleur={C.nuit}>{pieces}</T>
      <circle cx={356} cy={32} r={21} fill="none" stroke={C.nuit} strokeWidth={4} />{[-8, 0, 8].map((d) => <circle key={d} cx={356} cy={32 + d} r={2.6} fill={C.nuit} />)}
    </>
  );
}
/** Un écran de mini-jeu. `titre` : ce que dit le bandeau quand c’est à moi ; `suite` : la consigne à côté. */
export function Ecran({ perso, titre, suite, children, chaleur = 0 }: { perso: Perso; titre?: string; suite?: string; children?: ReactNode; chaleur?: number }) {
  return (
    <>
      <rect width={390} height={844} fill={C.nuit} />
      {chaleur > 0 && <rect width={390} height={844} fill={C.store} opacity={chaleur} />}
      <rect width={390} height={titre ? 128 : 64} fill={TEINTE[perso.couleur]} />
      <Barre perso={perso} />
      {titre && <T x={20} y={106} taille={36} ancre="g" couleur={C.nuit}>{titre}</T>}
      {titre && suite && <T x={36 + largeur(titre, 36)} y={103} taille={20} ancre="g" police="texte" couleur={C.nuit} max={334 - largeur(titre, 36)}>{suite}</T>}
      {children}
    </>
  );
}
/** « À toi ! » sur le plateau : le gros bouton du dé, et les objets du sac s’il y en a. `appui` : le dé enfoncé ; `joue` : l’objet touché. */
export function EcranTour({ perso, appui = 0, sac = [], joue, blinks = 0, pieces = 0, parti = 0 }: { perso: Perso; appui?: number; sac?: readonly { id: string; nom: string; effet: readonly string[] }[]; joue?: number; blinks?: number; pieces?: number; parti?: number }) {
  const teinte = TEINTE[perso.couleur], plein = sac.length > 0, y = plein ? 640 : 704, r = plein ? 96 : 110;
  return (
    <>
      <rect width={390} height={844} fill={teinte} /><Barre perso={perso} blinks={blinks} pieces={pieces} />
      {plein ? <><T x={20} y={106} taille={36} ancre="g" couleur={C.nuit}>À toi !</T><T x={20} y={132} taille={18} police="texte" ancre="g" couleur={C.nuit}>Joue un objet, ou lance ton dé</T></> : <><T x={195} y={300} taille={52} couleur={C.nuit}>À toi !</T><T x={195} y={342} taille={24} police="texte" couleur={C.nuit}>Lance ton dé</T></>}
      <path d={plein ? "M0 190Q0 146 44 146H346Q390 146 390 190V844H0Z" : "M0 612Q0 568 44 568H346Q390 568 390 612V844H0Z"} fill={C.nuit} />
      {sac.map((o, i) => (
        <G key={o.id} x={195} y={210 + i * 108} e={joue === i ? 0.95 : 1}>
          <rect x={-177} y={-48} width={354} height={96} rx={18} fill={joue === i ? teinte : C.releve} /><Objet id={o.id} x={-132} taille={66} />
          <T x={-88} y={-10} taille={23} ancre="g" couleur={joue === i ? C.nuit : C.lampe}>{o.nom}</T>{o.effet.map((l, j) => <T key={j} x={-88} y={14 + j * 21} taille={17} police="texte" ancre="g" couleur={joue === i ? C.nuit : C.lampe} max={256}>{l}</T>)}
        </G>
      ))}
      <circle cx={195} cy={y + 9} r={r} fill={C.rue} /><G x={195} y={y + appui * 8} e={1 - 0.04 * appui}><circle r={r} fill={parti > 0.5 ? C.releve : teinte} />{parti > 0.5 ? [-26, 0, 26].map((d) => <circle key={d} cx={d} r={8} fill={C.brume} />) : <><De y={-24} taille={r * 0.78} valeur={5} rot={-10} /><T y={r * 0.56} taille={r * 0.27} couleur={C.nuit}>Lancer</T></>}</G>
    </>
  );
}

const RANGS = ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN"];
/** Centre d’une touche du clavier maison, dans le repère de l’écran. « > » : Envoyer, « < » : Effacer. */
export function touche(l: string, y0 = 540): [number, number] {
  if (l === ">") return [195, y0 + 262];
  if (l === "<") return [341, y0 + 183];
  const r = RANGS.findIndex((x) => x.includes(l)), i = RANGS[r]?.indexOf(l) ?? 0;
  return [r === 2 ? 78 + i * 39 : 19.5 + i * 39, y0 + 37 + r * 73];
}
/** Le clavier du jeu. `appui` : la touche tenue. */
export function Clavier({ appui, perso, y0 = 540, pret = false }: { appui?: string | null; perso: Perso; y0?: number; pret?: boolean }) {
  const cap = (l: string, x: number, y: number, tenue: boolean) => (
    <G key={l} x={x} y={y - (tenue ? 34 : 0)} e={tenue ? 1.35 : 1}><rect x={-17.5} y={-33} width={35} height={66} rx={8} fill={tenue ? C.lampe : C.releve} /><T y={10} taille={27} police="texte" couleur={tenue ? C.nuit : C.lampe}>{l}</T></G>
  );
  const lettres = RANGS.flatMap((r) => [...r]);
  return (
    <>
      <rect y={y0 - 6} width={390} height={320} fill={C.rue} />
      <rect x={294} y={y0 + 150} width={93} height={66} rx={8} fill={C.allee} /><T x={341} y={y0 + 190} taille={19} police="texte">Effacer</T>
      <G y={appui === ">" ? 3 : 0}><rect x={5} y={y0 + 226} width={380} height={64} rx={20} fill={pret ? TEINTE[perso.couleur] : C.releve} /><T x={195} y={y0 + 268} taille={27} couleur={pret ? C.nuit : C.brume}>Envoyer</T></G>
      {lettres.filter((l) => l !== appui).map((l) => cap(l, ...touche(l, y0), false))}
      {appui && lettres.includes(appui) && cap(appui, ...touche(appui, y0), true)}
    </>
  );
}
/** Une frappe : les lettres partent de `a` à `b`. `ecrit` : ce qui est déjà tapé ; `appui` : la touche tenue ; `doigt` : où est le doigt. */
export function frappe(t: number, mot: string, a: number, b: number, envoi?: number) {
  const suite = [...mot, ...(envoi === undefined ? [] : [">"])], instants = suite.map((_, i) => (i < mot.length ? a + ((b - a) * i) / Math.max(1, mot.length - 1) : envoi!));
  let i = -1;
  while (i + 1 < suite.length && t >= instants[i + 1]!) i++;
  const tenue = i >= 0 && t < instants[i]! + 0.13 ? suite[i]! : null;
  const de = suite[Math.max(0, i)]!, vers = suite[Math.min(suite.length - 1, i + 1)]!, prochain = instants[Math.min(suite.length - 1, i + 1)]!, depuis = i >= 0 ? instants[i]! + 0.1 : a - 0.5;
  const q = i + 1 < suite.length ? av(t, Math.max(depuis, prochain - 0.32), Math.max(0.06, prochain - Math.max(depuis, prochain - 0.32) - 0.03), "douce") : 1;
  return { ecrit: mot.slice(0, Math.min(mot.length, i + 1)), appui: tenue, de, vers, q, pose: Math.max(tenue ? 1 : 0, i + 1 < suite.length ? av(t, prochain - 0.07, 0.07) : 0), instants };
}
/** La place du doigt pour une frappe, dans le repère de l’écran. */
export function doigtFrappe(f: ReturnType<typeof frappe>, y0 = 540): [number, number] {
  const [a, b] = touche(f.de, y0), [c, d] = touche(f.vers, y0);
  return [a + (c - a) * f.q, b + (d - b) * f.q + 14];
}

/** Un champ de texte et sa flèche. */
export function Champ({ y, texte, exemple, curseur = true, t, couleur, envoye = 0 }: { y: number; texte: string; exemple?: string; curseur?: boolean; t: number; couleur: string; envoye?: number }) {
  const plein = texte.length > 0;
  return (
    <>
      <rect x={16} y={y} width={286} height={72} rx={16} fill={C.rue} stroke={plein ? couleur : C.trait} strokeWidth={4} />
      <T x={34} y={y + 46} taille={27} police={plein ? "texte" : "texte4"} ancre="g" couleur={plein ? C.lampe : C.brume} max={248}>{plein ? texte : exemple ?? " "}</T>
      {curseur && Math.sin(t * 7) > -0.2 && !plein && <rect x={29} y={y + 20} width={3} height={32} fill={couleur} />}
      <G x={338} y={y + 36} e={1 - envoye * 0.12}><rect x={-34} y={-36} width={68} height={72} rx={18} fill={plein ? couleur : C.releve} /><path d="M-14 0H14M3-12L15 0 3 12" stroke={plein ? C.nuit : C.brume} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" /></G>
    </>
  );
}
/** Une grande tuile à toucher. */
export function Tuile({ x, y, l, h, choisie = 0, couleur, children }: { x: number; y: number; l: number; h: number; choisie?: number; couleur: string; children?: ReactNode }) {
  return (
    <G x={x + l / 2} y={y + h / 2} e={1 - 0.05 * borne(choisie * 2) * (1 - choisie) * 4}>
      <rect x={-l / 2} y={-h / 2} width={l} height={h} rx={24} fill={choisie > 0.5 ? couleur : C.releve} stroke={choisie > 0.5 ? couleur : C.trait} strokeWidth={4} />
      {children}
    </G>
  );
}
/** La barre du temps, sous le bandeau. `reste` : 1 pleine, 0 vide. */
export const Temps = ({ y, reste, couleur }: { y: number; reste: number; couleur: string }) => <><rect x={16} y={y} width={358} height={12} rx={6} fill={C.releve} /><rect x={16} y={y} width={Math.max(12, 358 * borne(reste))} height={12} rx={6} fill={couleur} /></>;
/** Le clavier à chiffres du téléphone. */
export function Chiffres({ y0 = 470, appui }: { y0?: number; appui?: string | null }) {
  return <><rect y={y0 - 10} width={390} height={400} fill={C.rue} />{["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "<"].map((n, i) => { const [x, y] = chiffre(n, y0, i), tenu = n !== "" && n === appui; return n === "" ? null : <G key={i} x={x} y={y} e={tenu ? 1.12 : 1}><rect x={-58} y={-38} width={116} height={76} rx={16} fill={tenu ? C.lampe : C.releve} />{n === "<" ? <path d="M22-14H-8L-24 0-8 14H22Z M0-6L12 6M12-6L0 6" fill="none" stroke={C.lampe} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" /> : <T y={14} taille={38} couleur={tenu ? C.nuit : C.lampe}>{n}</T>}</G>; })}</>;
}
export function chiffre(n: string, y0 = 470, rang?: number): [number, number] {
  const i = rang ?? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"].indexOf(n);
  return [70 + (i % 3) * 125, y0 + 38 + Math.floor(i / 3) * 88];
}
/** Point de l’écran d’un téléphone (390 × 844) vers le film, pour un téléphone centré en (x, y), haut de `h`, penché de `rot` degrés. */
export function surTelephone([u, v]: readonly [number, number], { x, y, h, rot = 0 }: { x: number; y: number; h: number; rot?: number }): [number, number] {
  const e = h / 884, a = (u - 195) * e, b = (v - 428) * e, r = (rot * Math.PI) / 180;
  return [x + a * Math.cos(r) - b * Math.sin(r), y + a * Math.sin(r) + b * Math.cos(r)];
}
export { alea };

/** Un mot en cours, les lettres de la bombe sur leur plaque, comme dans le jeu. */
export function MotBombe({ x, y, taille, mot, lettres, max = 350 }: { x: number; y: number; taille: number; mot: string; lettres: string; max?: number }) {
  const i = mot.indexOf(lettres);
  if (i < 0) return <T x={x} y={y} taille={taille} max={max}>{mot || " "}</T>;
  const p = [mot.slice(0, i), lettres, mot.slice(i + lettres.length)], j = taille * 0.16, l = p.map((q) => (q ? largeur(q, taille) : 0)), total = l[0]! + l[1]! + l[2]! + 4 * j, e = Math.min(1, max / total);
  return <G x={x} y={y} e={e}><T x={-total / 2} taille={taille} ancre="g">{p[0] || " "}</T><rect x={-total / 2 + l[0]! + j * 0.5} y={-taille * 0.86} width={l[1]! + 2 * j} height={taille * 1.04} rx={taille * 0.16} fill={C.lampe} /><T x={-total / 2 + l[0]! + 1.5 * j} taille={taille} ancre="g" couleur={C.nuit}>{lettres}</T><T x={-total / 2 + l[0]! + l[1]! + 3.2 * j} taille={taille} ancre="g">{p[2] || " "}</T></G>;
}
