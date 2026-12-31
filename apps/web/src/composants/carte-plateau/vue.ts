// Le cadrage de la carte à explorer : calcul pur, sans navigateur (essais : ../carte-plateau.test.ts).
// Le cadre reçu est la place libre, au-dessus des boutons. Les voisines sont à 75 unités au moins (ECHELLE_CARTE).
import type { CadreCarte, PointCarte, VueCarte } from "../../lib/gestes-carte";

/** Largeur du plateau montrée de près, en unités du dessin : quatre ou cinq cases autour de soi, et davantage sur une tablette. */
const LARGEUR_PRES = 300;
const K_PRES_MAX = 1.6;
/** En dessous, les nombres du dé ne tiennent plus entre deux cases : la carte ne les écrit pas. */
export const K_NOMBRES = 0.34;
/** En dessous, les cases sont petites : la carte ne recule pas plus pour montrer aussi le Blink. */
const K_AISE = 0.85;
/** En dessous, elles sont trop petites, même grossies (`echelleCases`) : mieux vaut en montrer moins. */
const K_CASES = 0.34;
/** Ce qui dépasse du centre d’une case, en pixels : le nombre à gauche, le pion en haut, le prix du Blink en bas. */
const DEBORD = { cote: 27, haut: 32, bas: 35 };

/** Zoom de près, dans les limites du cadre. */
export const kDePres = (c: CadreCarte): number => Math.min(c.kMax, Math.max(c.kMin, Math.min(K_PRES_MAX, c.largeur / LARGEUR_PRES)));

/** `p` au milieu du cadre. */
export const centrerSur = (p: PointCarte, k: number, c: CadreCarte): VueCarte => ({ k, x: c.largeur / 2 - p.x * k, y: c.hauteur / 2 - p.y * k });

/**
 * La vue d’ouverture : mon pion, les cases que mon dé atteint et le Blink. Si le Blink est trop loin pour garder de belles
 * cases, mon pion et ses cases, des plus proches aux plus lointaines, tant qu’elles tiennent (une navette mène parfois à l’autre
 * bout). Sans pion : le Blink.
 * `haut` : ce que l’aide et l’arc de la feuille couvrent en haut, en pixels.
 */
export function vueDeDepart(moi: PointCarte | undefined, portee: readonly PointCarte[], blink: PointCarte | undefined, c: CadreCarte, haut = 0): VueCarte {
  const utile = c.hauteur - haut;
  const cadrer = (points: readonly PointCarte[]): VueCarte => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(kDePres(c), (c.largeur - 2 * DEBORD.cote) / Math.max(1, x1 - x0), (utile - DEBORD.haut - DEBORD.bas) / Math.max(1, y1 - y0));
    const v = centrerSur({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, Math.max(c.kMin, k), c);
    return { ...v, y: v.y + (haut + DEBORD.haut - DEBORD.bas) / 2 };
  };
  if (!moi) return blink ? cadrer([blink]) : centrerSur({ x: c.carteL / 2, y: c.carteH / 2 }, c.kMin, c);
  const tout = cadrer([moi, ...portee, ...(blink ? [blink] : [])]);
  if (tout.k >= K_AISE) return tout;
  const proches = [...portee].sort((a, b) => Math.hypot(a.x - moi.x, a.y - moi.y) - Math.hypot(b.x - moi.x, b.y - moi.y));
  const montrees = proches.reduce<PointCarte[]>((avant, p) => (cadrer([...avant, p]).k >= K_CASES ? [...avant, p] : avant), [moi]);
  return cadrer(montrees);
}

/** Taille des cases, face à celle du dessin : vues de loin, elles gardent leur taille à l’écran tant que leurs voisines ont la place. */
export const echelleCases = (k: number): number => Math.round(Math.min(1.8, Math.max(1, K_AISE / k)) * 20) / 20;

/** Échelle des nombres écrits en 16 sur le dessin : ils grandissent avec la carte, mais font toujours 16 px à l’écran au moins. */
export const echelleNombres = (k: number): number => Math.max(0.875, 1 / k);
