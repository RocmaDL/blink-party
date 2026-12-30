// Les écrans du téléphone, redessinés dans leur repère de 390 × 844 : mêmes couleurs, mêmes mots, mêmes touches que dans l’app,
// mais on peut y écrire et y poser le doigt image par image. À placer dans <Telephone>.
import type { ReactNode } from "react";
import { alea, av, borne } from "./temps";
import { Bloc, Blink, C, De, G, type Humeur, largeur, melange, Objet, type Perso, Piece, Pion, T, TEINTE } from "./dessins";

/** La feuille blanche où l’on touche. `haut` : le sommet de son arc. */
export const Feuille = ({ haut, fond = C.papier }: { haut: number; fond?: string }) => <path d={`M0 ${haut + 34}A195 34 0 0 1 390 ${haut + 34}V844H0Z`} fill={fond} />;
const Menu = () => <>{[-11, 0, 11].map((d) => <circle key={d} cx={358} cy={28 + d} r={3.4} fill={C.encre} />)}</>;

/** Un écran de mini-jeu : la couleur du joueur, « À toi ! », la question, et la feuille blanche. `suite` : la consigne à côté du titre ;
 *  `question` : une ou deux lignes dessous ; `reste` : le temps, de 1 à 0. `haut` : le sommet de la feuille (70 au-dessus d’un clavier) ; `derriere` : ce qui en dépasse. */
export function Ecran({ perso, titre = "À toi !", suite, question = [], reste, haut = reste !== undefined ? 144 : 104 + question.length * 28, pion = true, regard = [-0.6, -0.4], clin = 0, derriere, children }: { perso: Perso; titre?: string; suite?: string; question?: readonly string[]; reste?: number; haut?: number; pion?: boolean; regard?: readonly [number, number]; clin?: number; derriere?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <rect width={390} height={844} fill={TEINTE[perso.couleur]} />
      <T x={20} y={46} taille={42} ancre="g">{titre}</T>
      {suite && <T x={34 + largeur(titre, 42)} y={38} taille={19} ancre="g" max={300 - largeur(titre, 42)}>{suite}</T>}
      {question.map((l, i) => <T key={i} x={20} y={88 + i * 29} taille={25} ancre="g" max={pion ? 262 : 340}>{l}</T>)}
      {reste !== undefined && <Temps y={116} reste={reste} />}
      <Menu />
      {pion && <Pion {...perso} x={330} y={haut + 26} taille={96} ombre={false} regard={regard} clin={clin} />}
      {derriere}
      <Feuille haut={haut} />
      {children}
    </>
  );
}
/** « Regarde la télé » : rien à toucher, son pion en grand, une phrase sur la feuille. `haut` : le sommet de la feuille ; `pied` : où pose le pion. */
export function EcranTele({ perso, titre = "Regarde la télé", phrase = [], regard = [0.3, -0.8], clin = 0, humeur, taille = 260, haut = 470, pied = haut + 14, children }: { perso: Perso; titre?: string; phrase?: readonly string[]; regard?: readonly [number, number]; clin?: number; humeur?: Humeur; taille?: number; haut?: number; pied?: number; children?: ReactNode }) {
  return (
    <>
      <rect width={390} height={844} fill={TEINTE[perso.couleur]} />
      <T x={20} y={38} taille={25} ancre="g">{titre}</T><Menu />
      <Pion {...perso} x={195} y={pied} taille={taille} ombre={false} regard={regard} clin={clin} humeur={humeur} />
      <Feuille haut={haut} />
      {phrase.map((l, i) => <T key={i} x={195} y={haut + 150 + i * 48} taille={42} max={350}>{l}</T>)}
      {children}
    </>
  );
}
/** « À toi ! » sur le plateau : le gros bouton du dé, et les objets du sac s’il y en a. `appui` : le dé enfoncé ; `joue` : l’objet touché ; `cases` : la distance du Blink. */
export function EcranTour({ perso, appui = 0, sac = [], joue, blinks = 0, pieces = 0, cases = 13, parti = 0 }: { perso: Perso; appui?: number; sac?: readonly { id: string; nom: string; effet: readonly string[] }[]; joue?: number; blinks?: number; pieces?: number; cases?: number; parti?: number }) {
  const teinte = TEINTE[perso.couleur], plein = sac.length > 0, y = plein ? 640 : 712, r = 104, haut = plein ? 178 : 586, x = plein ? 20 : 195 - largeur("À toi !", 52) / 2, demi = Math.sqrt(r * r - 36);
  return (
    <>
      <rect width={390} height={844} fill={teinte} />
      <Blink x={40} y={29} l={36} /><T x={64} y={38} taille={26} ancre="g">{blinks}</T><Piece x={114} y={28} taille={27} /><T x={136} y={38} taille={26} ancre="g">{pieces}</T>
      <path d="M299 19l8-4 8 4 8-4v21l-8 4-8-4-8 4ZM307 15v21M315 19v21" fill="none" stroke={C.encre} strokeWidth={3} strokeLinejoin="round" /><Menu />
      <T x={x} y={112} taille={52} ancre="g">À toi !</T>
      <Blink x={plein ? 42 : 138} y={142} l={42} /><T x={plein ? 76 : 172} y={150} taille={26} ancre="g">{`${cases} cases`}</T>
      <Pion {...perso} x={plein ? 322 : 195} y={haut + (plein ? 16 : 6)} taille={plein ? 100 : 210} ombre={false} regard={[plein ? -0.5 : 0, 0.6]} />
      <Feuille haut={haut} />
      {sac.map((o, i) => (
        <Bloc key={o.id} x={195} y={250 + i * 93} l={350} h={86} arc={13} fond={joue === i ? teinte : C.creux} tranche={joue === i ? 3 : 7} e={joue === i ? 0.97 : 1}>
          <Objet id={o.id} x={-134} y={-4} taille={58} />
          <T x={-92} y={-16} taille={21} ancre="g">{o.nom}</T>{o.effet.map((l, j) => <T key={j} x={-92} y={6 + j * 21} taille={17} police="texte4" ancre="g" couleur={joue === i ? C.encre : C.douce} max={256}>{l}</T>)}
        </Bloc>
      ))}
      {/* Le dé parti, le disque reste creux et enfoncé. */}
      {parti > 0.5 ? <circle cx={195} cy={y} r={0.96 * r} fill={C.creux} /> : (
        <G x={195} y={y + 4 * appui} ey={1 - 0.03 * appui}>
          <circle r={r} fill={melange(teinte, C.encre, 0.19)} /><path d={`M${-demi} -6A${r} ${r} 0 0 1 ${demi} -6A${r} ${r} 0 0 1 ${-demi} -6Z`} transform={`translate(0 ${6 * appui})`} fill={teinte} />
          <De y={-32} taille={76} valeur={5} rot={-10} /><T y={46} taille={29}>Lancer</T>
        </G>
      )}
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
    <G key={l} x={x} y={y - (tenue ? 34 : 0)} e={tenue ? 1.3 : 1}><rect x={-17.5} y={-33} width={35} height={66} rx={14} fill={tenue ? C.encre : C.papier} /><T y={9} taille={25} couleur={tenue ? C.papier : C.encre}>{l}</T></G>
  );
  const lettres = RANGS.flatMap((r) => [...r]);
  return (
    <>
      <rect y={y0 - 6} width={390} height={320} fill={C.creux} />
      <rect x={295} y={y0 + 150} width={91} height={66} rx={14} fill={C.presse} /><T x={341} y={y0 + 189} taille={18}>Effacer</T>
      <Bloc x={195} y={y0 + 260 + (appui === ">" ? 2 : 0)} l={382} h={66} arc={16} fond={pret ? TEINTE[perso.couleur] : C.presse} tranche={pret ? (appui === ">" ? 3 : 7) : 0}><T y={6} taille={25} couleur={pret ? C.encre : C.douce}>Envoyer</T></Bloc>
      {lettres.filter((l) => l !== appui).map((l) => cap(l, ...touche(l, y0), false))}
      {appui && lettres.includes(appui) && cap(appui, ...touche(appui, y0), true)}
    </>
  );
}
const RANGS_TEL = ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN’"];
/** Centre d’une touche du clavier du téléphone. Une lettre accentuée est sur sa lettre ; l’espace, sur sa barre. */
export function toucheTel(l: string, y0: number): [number, number] {
  const c = l.normalize("NFD")[0]!.toUpperCase(), r = RANGS_TEL.findIndex((x) => x.includes(c));
  return r < 0 ? [195, y0 + 196] : [(r === 2 ? 78 : 19.5) + 39 * RANGS_TEL[r]!.indexOf(c), y0 + 28 + 56 * r];
}
/** Le clavier du téléphone, ouvert sous un champ de texte : celui de l’appareil, pas celui du jeu. `appui` : la touche tenue. */
export function ClavierTel({ y0, appui }: { y0: number; appui?: string | null }) {
  const tenue = (l: string) => !!appui && toucheTel(l, y0).join() === toucheTel(appui, y0).join(), grise = melange(C.presse, C.bord, 0.3);
  return (
    <>
      <rect y={y0 - 6} width={390} height={400} fill={C.presse} />
      {[[29, 140, 50], [361, 140, 50], [48, 196, 88], [342, 196, 88]].map(([x, y, l]) => <rect key={`${x}`} x={x! - l! / 2} y={y0 + y! - 23} width={l} height={46} rx={9} fill={grise} />)}
      <path d={`M29 ${y0 + 129}l11 11h-6v9h-10v-9h-6zM372 ${y0 + 131}h-16l-9 9 9 9h16zM360 ${y0 + 137}l6 6m0-6l-6 6M356 ${y0 + 188}v8h-26m8-8l-8 8 8 8`} fill="none" stroke={C.encre} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /><T x={48} y={y0 + 203} taille={19} police="texte4">123</T>
      <rect x={98} y={y0 + 173} width={194} height={46} rx={9} fill={tenue(" ") ? grise : C.papier} />
      {[...RANGS_TEL.join("")].sort((a, b) => +tenue(a) - +tenue(b)).map((l) => { const [x, y] = toucheTel(l, y0), vif = tenue(l); return <G key={l} x={x} y={y - (vif ? 30 : 0)} e={vif ? 1.35 : 1}><rect x={-16.5} y={-23} width={33} height={46} rx={9} fill={vif ? C.encre : C.papier} /><T y={8} taille={24} police="texte4" couleur={vif ? C.papier : C.encre}>{l.toLowerCase()}</T></G>; })}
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
/** La place du doigt pour une frappe, dans le repère de l’écran. `place` : `toucheTel` sur le clavier du téléphone. */
export function doigtFrappe(f: ReturnType<typeof frappe>, y0 = 540, place: typeof toucheTel = touche): [number, number] {
  const [a, b] = place(f.de, y0), [c, d] = place(f.vers, y0);
  return [a + (c - a) * f.q, b + (d - b) * f.q + 14];
}

/** Un champ de texte et sa flèche. */
export function Champ({ y, texte, exemple, curseur = true, t, couleur, envoye = 0 }: { y: number; texte: string; exemple?: string; curseur?: boolean; t: number; couleur: string; envoye?: number }) {
  const plein = texte.length > 0;
  return (
    <>
      <rect x={20} y={y} width={294} height={60} rx={16} fill={C.bord} /><path d={`M20 ${y + 16}q0-16 16-16h262q16 0 16 16v24q0 16-16 16h-262q-16 0-16-16Z`} fill={C.creux} />
      <T x={36} y={y + 37} taille={23} police={plein ? "titre" : "texte4"} ancre="g" couleur={plein ? C.encre : C.douce} max={262}>{plein ? texte : exemple ?? " "}</T>
      {curseur && Math.sin(t * 7) > -0.2 && !plein && <rect x={31} y={y + 15} width={3} height={28} fill={C.encre} />}
      <Bloc x={346} y={y + 30} l={48} h={60} arc={9} coin={18} e={1 - envoye * 0.1} fond={plein ? couleur : C.creux} tranche={plein ? 6 : 0}><path d="M-5-13L7-2-5 9" stroke={plein ? C.encre : C.douce} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Bloc>
    </>
  );
}
/** Une grande touche : le haut en arc, une tranche en bas. `choisie` : 0 à 1, elle prend la couleur du joueur. Son contenu part de son centre. */
export function Tuile({ x, y, l, h, choisie = 0, couleur, children }: { x: number; y: number; l: number; h: number; choisie?: number; couleur: string; children?: ReactNode }) {
  return <Bloc x={x + l / 2} y={y + h / 2} l={l} h={h} arc={Math.min(13, h * 0.12)} fond={choisie > 0.5 ? couleur : C.creux} tranche={7} e={1 - 0.05 * borne(choisie * 2) * (1 - choisie) * 4}>{children}</Bloc>;
}
/** Un bouton large, au bas de la feuille. `actif` : il a la couleur du joueur ; sinon il attend. `appui` : 0 à 1. */
export function Bouton({ y, texte, couleur, actif = true, appui = 0, x = 195, l = 350, h = 68 }: { y: number; texte: string; couleur: string; actif?: boolean; appui?: number; x?: number; l?: number; h?: number }) {
  return <Bloc x={x} y={y + 2 * appui} l={l} h={h} arc={16} fond={actif ? couleur : C.creux} tranche={actif ? 7 - 4 * appui : 0}><T y={6} taille={26} couleur={actif ? C.encre : C.douce} max={l - 30}>{texte}</T></Bloc>;
}
/** La barre du temps, sous la question. `reste` : 1 pleine, 0 vide. */
export const Temps = ({ y, reste, l = 236 }: { y: number; reste: number; l?: number }) => <><rect x={20} y={y} width={l} height={14} rx={7} fill={C.encre} opacity={0.16} /><rect x={20} y={y} width={Math.max(14, l * borne(reste))} height={14} rx={7} fill={C.encre} /></>;
/** Le pavé de chiffres du jeu, sur la feuille : « Effacer », 0 et « Envoyer » ferment la dernière rangée. `couleur` : prêt à envoyer. */
const PAVE = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Effacer", "0", "Envoyer"];
export function Chiffres({ y0 = 440, appui, couleur }: { y0?: number; appui?: string | null; couleur?: string }) {
  return <>{PAVE.map((n) => {
    const [x, y] = chiffre(n, y0), envoyer = n === "Envoyer", tenu = n === appui, fond = envoyer ? (couleur ?? C.presse) : tenu ? C.encre : C.creux;
    return <Bloc key={n} x={x} y={y + (tenu ? 3 : 0)} l={110} h={74} arc={8} coin={18} fond={fond} tranche={tenu || (envoyer && !couleur) ? 0 : 5}><T y={n.length > 1 ? 7 : 13} taille={n.length > 1 ? 23 : 38} couleur={envoyer ? (couleur ? C.encre : C.douce) : tenu ? C.papier : C.encre}>{n}</T></Bloc>;
  })}</>;
}
export function chiffre(n: string, y0 = 440): [number, number] {
  const i = PAVE.indexOf(n);
  return [75 + (i % 3) * 120, y0 + 38 + Math.floor(i / 3) * 90];
}
/** Point de l’écran d’un téléphone (390 × 844) vers le film, pour un téléphone centré en (x, y), haut de `h`, penché de `rot` degrés. */
export function surTelephone([u, v]: readonly [number, number], { x, y, h, rot = 0 }: { x: number; y: number; h: number; rot?: number }): [number, number] {
  const e = h / 884, a = (u - 195) * e, b = (v - 428) * e, r = (rot * Math.PI) / 180;
  return [x + a * Math.cos(r) - b * Math.sin(r), y + a * Math.sin(r) + b * Math.cos(r)];
}
export { alea };

/** Un mot en cours : les lettres de la bombe sur leur touche vive, comme dans le jeu. */
export function MotBombe({ x, y, taille, mot, lettres, max = 350, fond = C.store }: { x: number; y: number; taille: number; mot: string; lettres: string; max?: number; fond?: string }) {
  const i = mot.indexOf(lettres);
  if (i < 0) return <T x={x} y={y} taille={taille} max={max}>{mot || " "}</T>;
  const p = [mot.slice(0, i), lettres, mot.slice(i + lettres.length)], j = taille * 0.12, l = p.map((q) => (q ? largeur(q, taille) : 0)), total = l[0]! + l[1]! + l[2]! + 4 * j, e = Math.min(1, max / total), lt = l[1]! + 2 * j;
  return <G x={x} y={y} e={e}><T x={-total / 2} taille={taille} ancre="g">{p[0] || " "}</T><Bloc x={-total / 2 + l[0]! + j * 0.5 + lt / 2} y={-taille * 0.33} l={lt} h={taille * 1.16} arc={taille * 0.12} coin={taille * 0.26} fond={fond} tranche={taille * 0.09} /><T x={-total / 2 + l[0]! + 1.5 * j} taille={taille} ancre="g">{lettres}</T><T x={-total / 2 + l[0]! + l[1]! + 3.2 * j} taille={taille} ancre="g">{p[2] || " "}</T></G>;
}
