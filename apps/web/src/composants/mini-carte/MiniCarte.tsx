import { useLayoutEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent } from "react";
import type { Couleur, CoteTournesol, Plateau, TypeCase } from "@blink/shared";
import { Blink } from "../../da";
import { FORMES_CASE, Pousse, SymboleCase } from "../../da/cases";
import { PIONS_SVG } from "../../da/svg.generated";
import { arcNavette, chevrons, ECHELLE_PLAN as E, type CadrePlan } from "../../lib/plan-plateau";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";
import type { JoueurAffiche } from "../types";

export interface JoueurSurCarte extends JoueurAffiche {
  id: string;
  /** Case où le montrer, `null` pour ne pas le montrer. */
  position: string | null;
}

export interface TrajetCarte {
  id: string;
  /** Lettre écrite au bout du trajet, la même que sur son bouton : « A ». */
  repere: string;
  /** Cases du trajet, départ compris. */
  cases: readonly string[];
  /** Nombre de cases certaines, départ compris. Au-delà, un autre choix attend : le ruban pâlit. */
  certaines: number;
}

export interface PousseSurCarte {
  caseId: string;
  /** Couleur du joueur qui l’a plantée. */
  couleur: Couleur;
  /** Son âge : 1 semis, 2 pousse (par défaut), 3 citrouille. */
  stade?: 1 | 2 | 3;
}

export interface QuartierSurCarte {
  /** Quartier du plateau : « port ». */
  id: string;
  /** Nom écrit sur la carte : « Port ». */
  nom: string;
}

export interface PiegeSurCarte {
  caseId: string;
  /** Couleur du joueur qui l’a posé. */
  couleur: Couleur;
}

export interface PropsMiniCarte {
  /** Les cases et les liens du plateau, tels que `@blink/shared` les publie. */
  plateau: Pick<Plateau, "cases" | "liens">;
  /** Les joueurs et leur case. Plusieurs sur la même case se rangent autour. */
  joueurs: readonly JoueurSurCarte[];
  /** Le joueur de ce téléphone : son pion est plus grand, dans un repère clair. */
  moiId?: string;
  /** Le joueur dont c’est le tour : un anneau bat autour de son pion. */
  actifId?: string | null;
  /** Case où attend le Blink. */
  caseBlink: string;
  /** Navettes à quai ce tour-ci : une courbe fléchée, du départ à l’arrivée. Les autres ne sont pas dessinées. */
  navettes?: readonly number[];
  /** Cases qu’une navette fait gagner, écrites au milieu de sa courbe : « −7 cases ». Absente ou 0 : rien d’écrit. */
  gains?: ReadonlyMap<number, number>;
  /** Le chemin à suivre, tracé sous les cases : jaune quand il mène au Blink, à la couleur du joueur sinon. */
  itineraire?: { cases: readonly string[]; blink: boolean } | null;
  /** Route ouverte à la sortie de la Clairière ; l’autre est barrée. Absent : les deux se ressemblent. */
  tournesol?: CoteTournesol | null;
  /** Pièces dans la Citerne, écrites à côté d’elle. 0 ou absent : rien. */
  citerne?: number | null;
  /** Pousses plantées par les joueurs. */
  pousses?: readonly PousseSurCarte[];
  variante?: "petite" | "grande";
  /** Couleurs du sol : le lilas du Potager, ou l’eau et les quais de Port-Brume. Les cases ne changent pas. */
  decor?: "ciel" | "port";
  /** Quartiers à toucher : la carte n’en montre plus que les noms, les pions et le Blink. */
  quartiers?: readonly QuartierSurCarte[];
  /** Quartier retenu. */
  quartierChoisi?: string | null;
  /** On touche un quartier, au doigt ou au clavier. */
  surQuartier?: (id: string) => void;
  /** Trajets à comparer : la carte se cadre sur eux. */
  trajets?: readonly TrajetCarte[];
  /** Trajet retenu : les autres pâlissent. */
  trajetChoisi?: string | null;
  /** On touche un trajet. Prévoir aussi un bouton par trajet : la carte seule ne se lit pas au clavier. */
  surTrajet?: (id: string) => void;
  /** Pièges connus de tous : une peau de banane au bord de la case. */
  pieges?: readonly PiegeSurCarte[];
  /** Cases où le prochain dé peut m’arrêter, avec les nombres qui y mènent : un anneau clair, et le nombre à côté. */
  atteignables?: ReadonlyMap<string, readonly number[]>;
  /** Écrire ces nombres. Faux quand la carte est trop petite pour les lire : il reste les anneaux. */
  nombres?: boolean;
  /** Case touchée : un grand anneau à la couleur du joueur. */
  caseChoisie?: string | null;
  /** Un chevron par lien : le sens de la marche. */
  sens?: boolean;
  /** Prix du Blink pour ce joueur, écrit sous lui. */
  prixBlink?: number | null;
  /** Côté du pion du joueur, en unités du dessin ; les autres en ont les trois quarts. Par défaut, selon la variante. */
  cotePion?: number;
  /** Taille des cases, face à celle du dessin : plus de 1 quand la carte est vue de loin et qu’elles ont la place. Par défaut 1. */
  tailleCases?: number;
  /** Taille des nombres écrits en 16, posée par CartePlateau pour qu’ils fassent toujours 16 px à l’écran au moins. */
  tailleNombres?: number;
  /** Unités du dessin par unité du plateau : plus grand, les cases s’écartent sans grossir. Par défaut ECHELLE_PLAN. */
  echelle?: number;
  /** Partie du plan à montrer (`cadreDuPlan`). Par défaut, tout ce que la variante doit montrer. */
  cadrage?: CadrePlan;
  /** La carte devient un bouton, par exemple pour ouvrir la grande. */
  surAppui?: () => void;
  /** Ce que la carte montre, pour les lecteurs d’écran. */
  etiquette?: string;
}

interface Point {
  x: number;
  y: number;
}

const RAYON = 11;
const COULEURS = ["var(--joueur)", "var(--papier)", "var(--c-brume)"];
/** Les lieux où il se passe quelque chose : grands, avec leur symbole. Les autres cases ne sont que le chemin. */
const LIEUX: ReadonlySet<TypeCase> = new Set(["boutique", "serre", "lunette", "vol_blink", "cueillette", "citerne"]);

interface NomPose { id: string; x: number; y: number; l: number }
/** Les noms des quartiers, au milieu de leur zone : ramenés dans le cadre, puis écartés quand le doigt pourrait en toucher deux. */
const placerNoms = (noms: readonly NomPose[], cadre: { x: number; l: number }): Map<string, NomPose> => {
  const ECART = 92;
  const poses = noms
    .map((n) => ({ ...n, x: Math.min(Math.max(n.x, cadre.x + n.l / 2 + 4), cadre.x + cadre.l - n.l / 2 - 4) }))
    .sort((a, b) => a.y - b.y);
  poses.forEach((a, i) => {
    for (const b of poses.slice(i + 1)) {
      const manque = ECART - (b.y - a.y);
      if (manque <= 0 || Math.abs(a.x - b.x) >= (a.l + b.l) / 2) continue;
      a.y -= manque / 2;
      b.y += manque / 2;
    }
  });
  return new Map(poses.map((n) => [n.id, n]));
};

const reduit = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ligne = (points: readonly Point[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("");
/** `haut` : place gardée au-dessus de la case la plus haute, car un pion se dresse au-dessus de sa case. */
const boite = (points: readonly Point[], marge: number, haut = marge, cote = 0) => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const l = Math.max(cote, Math.max(...xs) - x + 2 * marge);
  const h = Math.max(cote * 0.6, Math.max(...ys) - y + marge + haut);
  return { x: (Math.max(...xs) + x) / 2 - l / 2, y: (Math.max(...ys) + y + marge - haut) / 2 - h / 2, l, h };
};

/** La route derrière une sortie de la Clairière, jusqu’à la case où une autre la rejoint, comprise. */
function bras(liens: Plateau["liens"], de: string): string[] {
  const suites = liens.filter((l) => l.de === de);
  const rejointe = liens.filter((l) => l.vers === de).length > 1;
  return rejointe || suites.length !== 1 ? [de] : [de, ...bras(liens, suites[0]!.vers)];
}

/** Les cases d’un pion entre deux positions, vers l’avant. Vide si c’est loin ou à reculons : il glisse tout droit. */
function parcours(liens: Plateau["liens"], de: string, vers: string): string[] {
  let bord = [[de]];
  const vus = new Set([de]);
  for (let n = 0; n < 14 && bord.length > 0; n++) {
    const fin = bord.find((c) => c.at(-1) === vers);
    if (fin) return fin;
    bord = bord.flatMap((c) => liens.filter((l) => l.de === c.at(-1) && !vus.has(l.vers)).map((l) => (vus.add(l.vers), [...c, l.vers])));
  }
  return [];
}

/** Au bout du trajet, le côté le plus dégagé : la lettre ne cache ni une case, ni un pion, ni l’autre lettre. */
function placerRepere(bout: Point, evites: readonly Point[], ecart: number): Point {
  let mieux = bout;
  let note = -Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const p = { x: bout.x + ecart * Math.cos(a), y: bout.y + ecart * Math.sin(a) };
    const n = Math.min(60, ...evites.map((e) => Math.hypot(e.x - p.x, e.y - p.y)));
    if (n > note + 0.01) {
      mieux = p;
      note = n;
    }
  }
  return mieux;
}

interface Rond extends Point { r: number }

/**
 * La pastille d’une case, contre elle, du premier côté où elle ne cache rien : dessous de préférence, puis en remontant par
 * la droite et la gauche, et un peu plus loin s’il le faut (un pion se dresse au-dessus). Rien de libre : là où elle cache le moins.
 */
function placerPastille(c: Rond, l: number, h: number, evites: readonly Rond[]): Point {
  const vide = (p: Point, e: Rond) => Math.hypot(Math.max(0, Math.abs(e.x - p.x) - l / 2), Math.max(0, Math.abs(e.y - p.y) - h / 2)) - e.r;
  let mieux: Point = c;
  let note = -Infinity;
  for (const loin of [0, 12, 24, 36]) {
    for (let k = 0; k <= 16; k++) {
      const a = Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8);
      const p = { x: c.x, y: c.y };
      while (vide(p, c) < loin) {
        p.x += 2 * Math.cos(a);
        p.y += 2 * Math.sin(a);
      }
      const n = Math.min(...evites.map((e) => vide(p, e)));
      if (n >= 0) return p;
      if (n > note) [mieux, note] = [p, n];
    }
  }
  return mieux;
}

interface PropsPion {
  joueur: JoueurSurCarte;
  x: number;
  y: number;
  points: ReadonlyMap<string, Point>;
  liens: Plateau["liens"];
  cote: number;
  moi: boolean;
  actif: boolean;
  /** Loin des trajets à comparer : en retrait. */
  hors: boolean;
}

function PionSurCarte({ joueur, x, y, points, liens, cote, moi, actif, hors }: PropsPion) {
  const ref = useRef<SVGGElement>(null);
  const avant = useRef({ x, y, position: joueur.position });
  // Quand sa case change, le pion passe par les cases du chemin. L’état final reste celui du style.
  useLayoutEffect(() => {
    const de = avant.current;
    avant.current = { x, y, position: joueur.position };
    if ((de.x === x && de.y === y) || reduit() || !ref.current?.animate) return;
    const route = de.position && joueur.position ? parcours(liens, de.position, joueur.position) : [];
    const milieu = route.slice(1, -1).map((id) => points.get(id)).filter((p): p is Point => !!p);
    const pas = [de, ...milieu, { x, y }];
    ref.current.animate(pas.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px)` })), { duration: Math.min(1400, 260 + 130 * pas.length), easing: "ease-in-out" });
  }, [x, y, joueur.position, points, liens]);
  const r = cote / 2;
  return (
    <g ref={ref} className="bp-mini-carte__pion" style={{ transform: `translate(${x}px, ${y}px)`, ["--pion" as string]: `var(--j-${joueur.couleur})`, opacity: joueur.connecte === false || hors ? 0.45 : 1 } as CSSProperties}>
      {actif && <circle className="bp-mini-carte__onde" cy={-r * 0.7} r={r * 1.15} />}
      {actif && <circle className="bp-mini-carte__anneau" cy={-r * 0.7} r={r * 1.15} />}
      {moi && <path className="bp-mini-carte__repere" d={`M0 ${r * 0.72}L${-r * 0.62} ${-r * 0.02}A${r} ${r} 0 1 1 ${r * 0.62} ${-r * 0.02}Z`} />}
      <svg x={-r} y={-r * 1.7} width={cote} height={cote} viewBox="0 0 120 120" aria-hidden="true" style={{ color: "var(--pion)" }} dangerouslySetInnerHTML={{ __html: PIONS_SVG[joueur.astre] ?? "" }} />
    </g>
  );
}

/** Le plateau vu de haut : où sont les pions, le Blink et les navettes à quai, et où mène chaque trajet. */
export function MiniCarte({ plateau, joueurs, moiId, actifId = null, caseBlink, navettes = [], gains, itineraire = null, variante = "petite", decor = "ciel", trajets = [], trajetChoisi = null, surTrajet, tournesol = null, citerne = null, pousses = [], quartiers = [], quartierChoisi = null, surQuartier, pieges = [], atteignables, nombres = true, caseChoisie = null, sens = false, prixBlink = null, cotePion, tailleCases = 1, tailleNombres, cadrage, echelle = E, surAppui, etiquette = "Carte du plateau" }: PropsMiniCarte) {
  const { points, chemins, zones, sorties, fleches } = useMemo(() => {
    const pts = new Map(plateau.cases.map((c) => [c.id, { x: c.x * echelle, y: c.y * echelle }]));
    const entre = (l: { de: string; vers: string }) => ligne([pts.get(l.de), pts.get(l.vers)].filter((p): p is Point => !!p));
    const sols = plateau.liens.filter((l) => l.navette === undefined);
    const quartier = new Map(plateau.cases.map((c) => [c.id, c.quartier]));
    const parQuartier = new Map<string, { d: string; x: number; y: number }>();
    for (const id of new Set(quartier.values())) {
      if (!id) continue;
      const siennes = plateau.cases.filter((c) => c.quartier === id && c.type !== "depart").map((c) => pts.get(c.id)!);
      const d = sols.filter((l) => !l.sensUnique && quartier.get(l.de) === id && quartier.get(l.vers) === id).map(entre).join("");
      const moyenne = (lire: (p: Point) => number) => siennes.reduce((n, p) => n + lire(p), 0) / Math.max(1, siennes.length);
      parQuartier.set(id, { d, x: moyenne((p) => p.x), y: moyenne((p) => p.y) });
    }
    const dansUnBras = new Set(sols.filter((l) => l.aiguillage !== undefined).flatMap((l) => bras(sols, l.vers).slice(0, -1)));
    return {
      points: pts,
      chemins: sols.filter((l) => l.aiguillage === undefined && !dansUnBras.has(l.de)).map(entre).join(""),
      sorties: sols.filter((l) => l.aiguillage !== undefined).map((l) => ({ cote: l.aiguillage!, cases: bras(sols, l.vers), points: [l.de, ...bras(sols, l.vers)].map((id) => pts.get(id)!) })),
      zones: parQuartier,
      fleches: chevrons(sols, pts),
    };
  }, [plateau, echelle]);
  const lire = (ids: readonly string[]) => ids.map((id) => points.get(id)).filter((p): p is Point => !!p);
  const vols = useMemo(() => new Map(plateau.liens.flatMap((l) => {
    const [a, b] = [points.get(l.de), points.get(l.vers)];
    return l.navette !== undefined && a && b ? [[`${l.de}>${l.vers}`, { navette: l.navette, ...arcNavette(a, b) }] as const] : [];
  })), [plateau.liens, points]);
  /** Une suite de cases, en suivant la courbe des navettes au lieu de couper droit. */
  const longer = (ids: readonly string[]): Point[] => ids.flatMap((id, i) => {
    const vol = i > 0 ? vols.get(`${ids[i - 1]}>${id}`) : undefined;
    return [...(vol?.points ?? []), ...lire([id])];
  });

  const compare = trajets.length > 0;
  const suivis = new Set((itineraire?.cases ?? []).map((id, i, toutes) => `${toutes[i - 1]}>${id}`));
  const aLEcran = [...vols]
    .filter(([, vol]) => navettes.includes(vol.navette))
    .map(([cle, vol]) => ({ cle, vol, suivie: suivis.has(cle) }));
  const viser = quartiers.length > 0;
  const surTrajets = new Set(trajets.flatMap((t) => t.cases));
  const cotes = cotePion !== undefined ? { moi: cotePion, autre: cotePion * 0.75 } : compare ? { moi: 46, autre: 34 } : viser ? { moi: 58, autre: 44 } : variante === "petite" ? { moi: 72, autre: 54 } : { moi: 64, autre: 46 };
  const blink = points.get(caseBlink);
  const largeurBlink = cotePion !== undefined ? cotePion * 0.95 : compare ? 46 : viser ? 60 : variante === "petite" ? 70 : 56;

  const surCase = new Map<string, JoueurSurCarte[]>();
  for (const j of joueurs) if (j.position && points.has(j.position)) surCase.set(j.position, [...(surCase.get(j.position) ?? []), j]);
  // Le sien par-dessus tous les autres, puis celui qui joue.
  const rang = (j: JoueurSurCarte) => (j.id === moiId ? 2 : j.id === actifId ? 1 : 0);
  const visibles = [...surCase.values()].flat().sort((a, b) => rang(a) - rang(b));

  const evites = [...lire([...surTrajets]), ...(blink && surTrajets.has(caseBlink) ? [{ x: blink.x, y: blink.y - 24 }] : [])];
  const depart = trajets[0] && points.get(trajets[0].cases[0] ?? "");
  if (depart) evites.push({ x: depart.x, y: depart.y - 34 });
  // Une route toute en hauteur se dessine petite : ses lettres grandissent d’autant.
  const gros = compare ? Math.max(1, boite(trajets.flatMap((t) => longer(t.cases)), 24).h / 200) : 1;
  const traces = trajets.map((t, i) => {
    const sures = longer(t.cases.slice(0, t.certaines));
    const suite = longer(t.cases.slice(Math.max(0, t.certaines - 1)));
    const bout = suite.at(-1) ?? { x: 0, y: 0 };
    const lettre = placerRepere(bout, evites, 22 + 14 * gros);
    evites.push(lettre);
    return { ...t, i, sures, suite, lettre, arrivee: t.cases.at(-1) ?? "" };
  });
  const arrivees = new Set(traces.map((t) => t.arrivee));

  // Ce que contient la Citerne s’écrit à côté d’elle, sans cacher les cases voisines : ce sont elles qu’on compare.
  const fermee = (id: string) => tournesol !== null && !viser && !compare && sorties.some((s) => s.cote !== tournesol && s.cases.slice(0, -1).includes(id));
  const reservoir = citerne !== null && citerne > 0 && !viser ? plateau.cases.find((c) => c.type === "citerne" && (!compare || surTrajets.has(c.id))) : undefined;
  const larg = String(citerne ?? "").length * 13 + 34;
  const [n, grosPastille] = [tailleNombres ?? 1, tailleNombres === undefined ? 1 : tailleNombres * 0.8];
  const pastille = reservoir && placerPastille({ ...points.get(reservoir.id)!, r: RAYON * (compare ? 1.4 : 1.9) * tailleCases }, larg * grosPastille, 26 * grosPastille, [
    ...plateau.cases.filter((c) => c.id !== reservoir.id && !fermee(c.id)).map((c) => ({ ...points.get(c.id)!, r: RAYON * (surTrajets.has(c.id) || atteignables?.has(c.id) || LIEUX.has(c.type) ? 1.75 : 1.15) * tailleCases })),
    ...(nombres ? lire([...(atteignables?.keys() ?? [])]).map((p) => ({ x: p.x - 3.5 * tailleCases - 11 * n, y: p.y + 3.5 * tailleCases + 11 * n, r: 13 * n })) : []),
    ...traces.map((t) => ({ ...t.lettre, r: 19 * gros })),
    ...visibles.map((j) => ({ j, r: (j.id === moiId ? cotes.moi : cotes.autre) / 2 })).map(({ j, r }) => ({ x: points.get(j.position!)!.x, y: points.get(j.position!)!.y - r * 0.7, r: r * 1.15 })),
    ...(blink ? [{ ...blink, r: largeurBlink / 2 }] : []),
  ]);
  // La marge du cadre suffit en haut et en bas ; la pastille est plus large qu’elle.
  const bords = pastille && compare ? [{ x: pastille.x - larg / 2 + 20, y: pastille.y }, { x: pastille.x + larg / 2 - 20, y: pastille.y }] : [];
  const cadre = cadrage ?? (compare ? boite([...traces.flatMap((t) => [...t.sures, ...t.suite, t.lettre]), ...evites, ...bords], 7 + 17 * gros, 7 + 17 * gros, 230) : boite([...points.values()], cotes.moi * 0.58, cotes.moi * 0.95));
  const noms = viser ? placerNoms(quartiers.flatMap((q) => (zones.has(q.id) ? [{ id: q.id, l: q.nom.length * 19 + 40, x: zones.get(q.id)!.x, y: zones.get(q.id)!.y }] : [])), cadre) : null;

  const largPrix = String(prixBlink ?? "").length * 11.4 + 30;

  const dessin = (
    <svg className="bp-mini-carte__dessin" style={{ ["--nombres" as string]: tailleNombres } as CSSProperties} viewBox={`${cadre.x} ${cadre.y} ${cadre.l} ${cadre.h}`} {...(viser ? { role: "group", "aria-label": etiquette } : surAppui || compare ? { "aria-hidden": true } : { role: "img", "aria-label": etiquette })}>
      {quartiers.map((q) => {
        const zone = zones.get(q.id);
        return zone && <path key={q.id} className={classes("bp-mini-carte__zone", quartierChoisi === q.id && "bp-mini-carte__zone--choisie")} d={zone.d} />;
      })}
      <path className="bp-mini-carte__route" d={chemins} />
      {sorties.map((s) => {
        const etat = tournesol === null || viser || compare ? null : tournesol === s.cote ? "ouverte" : "fermee";
        return <path key={s.cote} className={classes("bp-mini-carte__route", etat && `bp-mini-carte__route--${etat}`)} d={ligne(s.points)} />;
      })}
      {aLEcran.map(({ cle, vol }) => (
        <g key={cle} className={classes("bp-mini-carte__navette", compare && "bp-mini-carte__case--hors")}>
          <path className="bp-mini-carte__vol-bord" d={ligne(vol.points)} />
          <path className="bp-mini-carte__vol" d={ligne(vol.points)} />
        </g>
      ))}
      {itineraire && itineraire.cases.length > 1 && (
        <>
          <path className="bp-mini-carte__itineraire bp-mini-carte__itineraire--bord" d={ligne(longer(itineraire.cases))} />
          <path className={classes("bp-mini-carte__itineraire", itineraire.blink && "bp-mini-carte__itineraire--blink")} d={ligne(longer(itineraire.cases))} />
        </>
      )}
      {aLEcran.map(({ cle, vol, suivie }) => (
        <g key={cle} className={classes("bp-mini-carte__navette", suivie && (itineraire?.blink ? "bp-mini-carte__navette--blink" : "bp-mini-carte__navette--suivie"), compare && "bp-mini-carte__case--hors")}>
          <path className="bp-mini-carte__vol-sens" d={vol.sens} />
          <path className="bp-mini-carte__vol-pointe" d={vol.pointe} />
        </g>
      ))}
      {sens && <path className="bp-mini-carte__sens" d={fleches} />}
      {traces.map((t) => (
        <g key={t.id} className={classes("bp-mini-carte__trajet", `bp-mini-carte__trajet--${t.i + 1}`, trajetChoisi !== null && trajetChoisi !== t.id && "bp-mini-carte__trajet--pale")} style={{ ["--trajet" as string]: COULEURS[t.i % COULEURS.length] } as CSSProperties}>
          {t.suite.length > 1 && <path className="bp-mini-carte__suite" d={ligne(t.suite)} />}
          <path className="bp-mini-carte__bord" d={ligne(t.sures)} />
          <path className="bp-mini-carte__bande" d={ligne(t.sures)} />
          <path className="bp-mini-carte__creux" d={ligne(t.sures)} />
        </g>
      ))}
      {atteignables && [...atteignables.keys()].map((id) => {
        const p = points.get(id);
        return p && <circle key={id} className="bp-mini-carte__atteinte" cx={p.x} cy={p.y} r={RAYON * 1.75 * tailleCases} />;
      })}
      {plateau.cases.map((c) => {
        const p = points.get(c.id)!;
        const forme = FORMES_CASE[c.type] ?? FORMES_CASE.cadeau;
        const lieu = LIEUX.has(c.type) && !viser;
        // La petite carte ne garde que les lieux : le reste du chemin se réduit à des perles.
        const perle = !lieu && !compare && variante === "petite";
        const echelle = (lieu ? (compare ? 1.25 : variante === "petite" ? 1.8 : 1.6) : 1) * tailleCases;
        return (
          <g key={c.id} transform={`translate(${p.x} ${p.y}) scale(${arrivees.has(c.id) ? Math.max(1.35, echelle) : echelle})`} className={classes("bp-mini-carte__case", perle && "bp-mini-carte__case--perle", fermee(c.id) && "bp-mini-carte__case--fermee", compare && !surTrajets.has(c.id) && "bp-mini-carte__case--hors")}>
            {perle ? <circle r={6.5} /> : <path d={forme.d} fill={forme.fond} />}
            {!perle && <SymboleCase type={c.type} />}
          </g>
        );
      })}
      {pieges.map((q) => {
        const p = points.get(q.caseId);
        return p && (
          <g key={q.caseId} className={classes("bp-mini-carte__piege", compare && !surTrajets.has(q.caseId) && "bp-mini-carte__case--hors")} transform={`translate(${p.x + 9} ${p.y + 8})`} style={{ ["--pion" as string]: `var(--j-${q.couleur})` } as CSSProperties}>
            <circle r={9} />
            <path d="M-.4-6.4C1.6-6.6 1.8-4.4 1.6-2.4 2.8.2 4.8 2 6 2.6 4.6 4 2.4 3.6 1 2.4.8 3.8.2 5 -.6 5.4-1.4 4.6-1.6 3.4-1.4 2.2-2.8 3.4-4.8 3.6-6 2.4-4.4 1.6-2.4-.4-1.6-2.6-1.4-4.4-1.6-6.2-.4-6.4Z" />
          </g>
        );
      })}
      {pousses.map((q) => {
        const p = points.get(q.caseId);
        return p && <g key={q.caseId} className={classes("bp-mini-carte__pousse", compare && !surTrajets.has(q.caseId) && "bp-mini-carte__case--hors")} transform={`translate(${p.x} ${p.y - 3}) scale(${(compare ? 1.15 : 1.5) * tailleCases})`}><Pousse couleur={`var(--j-${q.couleur})`} stade={q.stade} /></g>;
      })}
      {blink && (
        <g transform={`translate(${blink.x - largeurBlink / 2} ${blink.y - largeurBlink * 0.35 - (surCase.has(caseBlink) ? RAYON * 2.2 : 0)})`}>
          <Blink largeur={largeurBlink} />
        </g>
      )}
      {caseChoisie !== null && points.has(caseChoisie) && <circle className="bp-mini-carte__choisie" cx={points.get(caseChoisie)!.x} cy={points.get(caseChoisie)!.y} r={RAYON * 2 * tailleCases} />}
      {visibles.map((j) => {
        // Mon repère reste pile sur ma case ; les autres se rangent autour, sans passer au-dessus du cadre.
        const ici = surCase.get(j.position!)!;
        const moiIci = ici.some((v) => v.id === moiId);
        const autres = ici.filter((v) => v.id !== moiId);
        const base = points.get(j.position!)!;
        const a = (2 * Math.PI * autres.indexOf(j)) / Math.max(1, autres.length);
        const ecart = j.id === moiId || ici.length === 1 ? 0 : (moiIci ? 32 : 12) + autres.length * 1.5;
        const x = Math.round(base.x + ecart * Math.cos(a));
        const y = Math.round(base.y + ecart * Math.sin(a) * 0.55);
        return <PionSurCarte key={j.id} joueur={j} x={x} y={y} points={points} liens={plateau.liens} cote={j.id === moiId ? cotes.moi : cotes.autre} moi={j.id === moiId} actif={!compare && j.id === actifId} hors={compare && !surTrajets.has(j.position!)} />;
      })}
      {nombres && gains && [...vols].map(([cle, vol]) => {
        const gain = gains.get(vol.navette) ?? 0;
        if (gain <= 0) return null;
        const mot = `−${gain}\u00A0case${gain > 1 ? "s" : ""}`;
        const l = mot.length * 10.7 + 16;
        return (
          <g key={cle} className="bp-mini-carte__gain" transform={`translate(${vol.milieu.x} ${vol.milieu.y})`}>
            <g className="bp-mini-carte__nombre">
              <rect x={-l / 2} y={-13.5} width={l} height={27} rx={13.5} />
              <text dy="0.36em" textAnchor="middle">{mot}</text>
            </g>
          </g>
        );
      })}
      {nombres && atteignables && [...atteignables].map(([id, faces]) => {
        const p = points.get(id);
        const mot = faces.join("·");
        const l = Math.max(22, mot.length * 10.3 + 9);
        // Le coin tourné vers la case ne bouge pas : quand le nombre grossit, il s’en écarte au lieu de la couvrir.
        return p && (
          <g key={id} className="bp-mini-carte__face" transform={`translate(${p.x - 3.5 * tailleCases} ${p.y + 3.5 * tailleCases})`}>
            <g className="bp-mini-carte__nombre">
              <rect x={-11 - l / 2} y={0} width={l} height={22} rx={7} />
              <text x={-11} y={11} dy="0.36em" textAnchor="middle">{mot}</text>
            </g>
          </g>
        );
      })}
      {prixBlink !== null && blink && (
        // À portée de mon dé, sa case porte déjà un nombre à gauche : le prix se range à droite.
        <g className="bp-mini-carte__prix" transform={`translate(${blink.x + (nombres && atteignables?.has(caseBlink) ? (largPrix / 2) * n : 0)} ${blink.y + 25})`}>
          <g className="bp-mini-carte__nombre">
            <rect x={-largPrix / 2} y={-12} width={largPrix} height={24} rx={12} />
            <circle cx={-largPrix / 2 + 12.5} r={7} />
            <text x={largPrix / 2 - 8} dy="0.36em" textAnchor="end">{prixBlink}</text>
          </g>
        </g>
      )}
      {traces.map((t) => (
        <g key={t.id} className={classes("bp-mini-carte__cible", trajetChoisi !== null && trajetChoisi !== t.id && "bp-mini-carte__trajet--pale")} style={{ ["--trajet" as string]: COULEURS[t.i % COULEURS.length] } as CSSProperties} onClick={surTrajet ? () => surTrajet(t.id) : undefined}>
          <path className="bp-mini-carte__touche" d={ligne(longer(t.cases).slice(1))} />
          <circle cx={t.lettre.x} cy={t.lettre.y} r={23 * gros} fill="transparent" />
          <circle className="bp-mini-carte__lettre" cx={t.lettre.x} cy={t.lettre.y} r={17 * gros} />
          <text x={t.lettre.x} y={t.lettre.y} dy="0.36em" textAnchor="middle" style={{ fontSize: 20 * gros }}>{t.repere}</text>
        </g>
      ))}
      {pastille && (
        <g className="bp-mini-carte__citerne" transform={`translate(${pastille.x} ${pastille.y}) scale(${grosPastille})`}>
          <rect x={-larg / 2} y={-13} width={larg} height={26} rx={13} />
          <circle cx={-larg / 2 + 14} r={7.5} />
          <text x={larg / 2 - 9} dy="0.36em" textAnchor="end">{citerne}</text>
        </g>
      )}
      {quartiers.map((q) => {
        const zone = zones.get(q.id);
        const nom = noms?.get(q.id);
        if (!zone || !nom) return null;
        const { x, y, l } = nom;
        const viserIci = () => surQuartier?.(q.id);
        return (
          <g
            key={q.id}
            className={classes("bp-mini-carte__quartier", quartierChoisi === q.id && "bp-mini-carte__quartier--choisi")}
            role="button"
            tabIndex={0}
            aria-label={q.nom}
            aria-pressed={quartierChoisi === q.id}
            onClick={viserIci}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              viserIci();
            }}
          >
            <path className="bp-mini-carte__touche" d={zone.d} />
            <rect x={x - l / 2} y={y - 46} width={l} height={92} fill="transparent" />
            <rect className="bp-mini-carte__nom" x={x - l / 2} y={y - 27} width={l} height={54} rx={27} />
            <text x={x} y={y} dy="0.36em" textAnchor="middle">{q.nom}</text>
          </g>
        );
      })}
    </svg>
  );
  const nom = classes("bp-mini-carte", viser && "bp-mini-carte--quartiers", `bp-mini-carte--${variante}`, decor === "port" && "bp-mini-carte--port", compare && "bp-mini-carte--trajets");
  if (!surAppui) return <div className={nom}>{dessin}</div>;
  return (
    <button type="button" className={nom} aria-label={etiquette} onClick={surAppui}>
      {dessin}
      <span className="bp-mini-carte__loupe" aria-hidden="true"><Icone nom="plus" taille={18} /></span>
    </button>
  );
}
