"use client";

// Le dessin de « Compte juste » : le bocal, sa toile rayée, les pièces en vrac et l’établi du Potager.
// Les images (pièces, dés, décor) sont des photos des modèles du plateau. Tant qu’elles ne sont pas là, ou si elles manquent,
// les mêmes formes dessinées prennent leur place : le compte affiché ne dépend jamais d’un téléchargement.

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { De, Piece } from "../../da";

export interface Forme {
  largeur: number;
  hauteur: number;
  /** Rayon des coins du bas. */
  coin: number;
  /** Demi-largeur du col. */
  col: number;
  /** Diamètre d’une pièce quand il y en a peu. */
  piece: number;
}
/** Le pot plein, aussi grand que la scène ; un pot plus bas quand les pièces tombent dedans ou qu’il y en a peu ; celui de l’introduction. */
export const GRAND: Forme = { largeur: 1080, hauteur: 440, coin: 124, col: 400, piece: 104 };
export const BAS: Forme = { largeur: 860, hauteur: 340, coin: 108, col: 330, piece: 96 };
export const INTRO: Forme = { largeur: 480, hauteur: 540, coin: 92, col: 176, piece: 80 };

// ---------- Images ----------

const DOSSIER = "/mini-jeux/compte-juste";
const IMAGES = { pieces: `${DOSSIER}/pieces.webp`, fond: `${DOSSIER}/fond.webp` };
/** La planche : six pièces, puis trois dés, sur une ligne. */
const POSES_PIECE = 6;
const POSES_DE = 3;

/** Vrai quand l’image est chargée. Appelé dès l’introduction : le premier pot trouve les images prêtes. */
function useImage(url: string): boolean {
  const [prete, setPrete] = useState(false);
  useEffect(() => {
    let vivant = true;
    const image = new Image();
    image.onload = () => vivant && setPrete(true);
    image.src = url;
    return () => {
      vivant = false;
    };
  }, [url]);
  return prete;
}

/** Hasard fixe entre 0 et 1 : les pièces gardent leur place à chaque rendu, et d’un écran à l’autre. */
export function hasard(i: number, graine: number): number {
  let x = Math.imul(i + 1, 374_761_393) ^ Math.imul(graine + 1, 668_265_263);
  x = Math.imul(x ^ (x >>> 13), 1_274_126_177);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

/** Une pièce ou un dé, dans une des poses de la planche. */
export function Objet({ de = false, pose, taille }: { de?: boolean; pose: number; taille: number }) {
  const prete = useImage(IMAGES.pieces);
  if (!prete) return de ? <De valeur={1 + (pose % 6)} taille={taille * 0.84} /> : <Piece taille={taille} />;
  const colonne = de ? POSES_PIECE + (pose % POSES_DE) : pose % POSES_PIECE;
  return <span className="cj-image" style={{ width: taille, height: taille, backgroundImage: `url(${IMAGES.pieces})`, backgroundPositionX: `${(colonne / (POSES_PIECE + POSES_DE - 1)) * 100}%` }} />;
}

// ---------- Le tas de pièces ----------

/** Épaisseur du verre, et hauteur laissée vide sous le col. */
const VERRE = 22;
const SOUS_LE_COL = 104;
/** Deux pièces se chevauchent au plus de 8 % : chacune se distingue, donc chacune se compte. */
const ECART = 0.92;

interface Place {
  x: number;
  y: number;
}

/** Des pièces lâchées une à une dans le bocal : chacune s’arrête sur le fond ou sur les autres. Les plus grandes qui tiennent. */
function entasser(n: number, f: Forme, graine: number): { taille: number; places: Place[] } {
  const demi = f.largeur / 2 - VERRE - 12;
  const haut = f.hauteur - VERRE - SOUS_LE_COL;
  const coin = f.coin - VERRE / 2;
  for (let taille = Math.min(f.piece, Math.sqrt((demi * 2 * haut * 1.25) / Math.max(n, 1))); ; taille *= 0.96) {
    const [rayon, ecart] = [taille / 2, taille * ECART];
    const places: Place[] = [];
    while (places.length < n) {
      let mieux: Place | null = null;
      for (let essai = 0; essai < 40; essai++) {
        const x = (hasard(places.length * 41 + essai, graine) * 2 - 1) * (demi - rayon);
        const [dx, arrondi] = [Math.abs(x) - (demi - coin), coin - rayon];
        let y = dx > 0 && arrondi > 0 ? Math.max(rayon, coin - Math.sqrt(Math.max(0, arrondi ** 2 - dx ** 2))) : rayon;
        for (const p of places) {
          const d = Math.abs(p.x - x);
          if (d < ecart) y = Math.max(y, p.y + Math.sqrt(ecart ** 2 - d ** 2));
        }
        if (!mieux || y < mieux.y) mieux = { x, y };
      }
      if (!mieux || mieux.y + rayon > haut) break;
      places.push(mieux);
    }
    if (places.length === n) return { taille, places };
  }
}

/** Durée du compte à la révélation, et son départ une fois la toile levée. */
export const COMPTE_MS = 1_100;
export const COMPTE_DEPART_MS = 340;
/** Colline met une demi-seconde à poser un mot : partis à cet instant, les nombres dits tombent juste après le bon. */
export const DITES_MS = COMPTE_DEPART_MS + COMPTE_MS - 540;
/** Une seconde après le bon nombre, le plus proche bondit et les points tombent. */
export const VERDICT_MS = COMPTE_DEPART_MS + COMPTE_MS + 1_000;
/** Dix, pas plus : à huit, l’équipe a déjà 24 mouvements en cours, et la règle en permet 40. */
const VAGUES = 10;

/**
 * Le contenu du pot : autant de pièces dessinées qu’annoncées (la salle peut recompter), et des dés mêlés dedans.
 * `compte` : à la révélation, les pièces s’allument vague après vague, du fond vers le haut ; les dés restent éteints.
 */
export function Contenu({ pieces, des = 0, graine, forme, compte = false }: { pieces: number; des?: number; graine: number; forme: Forme; compte?: boolean }) {
  const n = pieces + des;
  const { taille, objets } = useMemo(() => {
    const tas = entasser(n, forme, graine);
    const sontDes = new Set(Array.from({ length: n }, (_, i) => i).sort((a, b) => hasard(a, graine) - hasard(b, graine) || a - b).slice(0, des));
    let rang = 0;
    const objets = tas.places.map((p, i) => ({ ...p, i, de: sontDes.has(i) })).sort((a, b) => a.y - b.y).map((o) => ({ ...o, rang: o.de ? 0 : ++rang }));
    // Celles du fond sont devant : on les dessine en dernier.
    return { taille: tas.taille * 1.2, objets: objets.reverse() };
  }, [n, des, forme, graine]);
  const dessiner = (liste: typeof objets, classe = "cj-objet") =>
    liste.map(({ x, y, i, de }) => (
      <span key={i} className={classe} style={{ left: `calc(50% + ${(x - taille / 2).toFixed(1)}px)`, bottom: VERRE + y - taille / 2 }}>
        <Objet de={de} pose={Math.floor(hasard(i, graine + 100) * 18)} taille={taille} />
      </span>
    ));
  if (!compte) return dessiner(objets);
  /** Les pièces s’allument par petites vagues : autant de mouvements à la fois pour 20 pièces que pour 300. */
  const vagues = Math.min(VAGUES, pieces);
  return (
    <>
      {dessiner(objets.filter((o) => o.de), "cj-objet cj-objet--eteint")}
      {Array.from({ length: vagues }, (_, k) => vagues - k).map((v) => (
        <span key={v} className="cj-vague" style={{ animationDelay: `${Math.round(COMPTE_DEPART_MS + (v / vagues) * COMPTE_MS)}ms` }}>
          {dessiner(objets.filter((o) => !o.de && Math.ceil((o.rang / pieces) * vagues) === v))}
        </span>
      ))}
    </>
  );
}

/** Sans page (rendu des tests) ou avec les mouvements réduits, rien ne défile. */
const estCalme = () => typeof window === "undefined" || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Le bon nombre qui monte, au rythme des pièces qui s’allument. Tout de suite juste si les mouvements sont réduits. */
export function Compteur({ total }: { total: number }) {
  const [compte, setCompte] = useState(() => (estCalme() ? total : 0));
  useEffect(() => {
    if (estCalme()) return;
    const debut = performance.now() + COMPTE_DEPART_MS;
    let image = 0;
    const avancer = (t: number) => {
      const part = Math.min(1, Math.max(0, (t - debut) / COMPTE_MS));
      setCompte(Math.round(part * total));
      if (part < 1) image = requestAnimationFrame(avancer);
    };
    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, [total]);
  return <>{compte}</>;
}

// ---------- Le bocal ----------

/** Contour du verre : un col, des épaules, un ventre et un fond arrondi. */
function corps({ largeur: l, hauteur: h, coin, col }: Forme): string {
  const [c, k] = [l / 2, col - 12];
  return `M${c - k} 40V70C${c - k} 104 6 92 6 166V${h - coin}C6 ${h - coin * 0.35} ${coin * 0.4} ${h - 6} ${coin} ${h - 6}H${l - coin}C${l - coin * 0.4} ${h - 6} ${l - 6} ${h - coin * 0.35} ${l - 6} ${h - coin}V166C${l - 6} 92 ${c + k} 104 ${c + k} 70V40Z`;
}

/** L’arrière du bocal : l’ombre sur l’établi, le verre et le bord du fond. Les pièces passent devant. */
function Arriere({ f }: { f: Forme }) {
  const c = f.largeur / 2;
  return (
    <svg className="cj-trace" width={f.largeur} height={f.hauteur} viewBox={`0 0 ${f.largeur} ${f.hauteur}`} aria-hidden="true">
      <ellipse cx={c - 34} cy={f.hauteur - 4} rx={c + 26} ry="30" fill="var(--c-nuit)" opacity="0.42" />
      <path d={corps(f)} fill="var(--c-outremer)" fillOpacity="0.86" stroke="var(--c-nuit)" strokeWidth="18" strokeLinejoin="round" />
      <path d={corps(f)} fill="none" stroke="var(--c-brume)" strokeWidth="7" strokeLinejoin="round" />
      <ellipse cx={c} cy="34" rx={f.col} ry="26" fill="var(--c-nuit)" stroke="var(--c-nuit)" strokeWidth="26" />
      <ellipse cx={c} cy="34" rx={f.col} ry="26" fill="var(--c-rue)" stroke="var(--c-brume)" strokeWidth="13" />
    </svg>
  );
}

/** L’avant : le bord du col et deux reflets, sur les côtés pour ne cacher aucune pièce. */
function Avant({ f }: { f: Forme }) {
  const { largeur: l, hauteur: h, col } = f;
  const c = l / 2;
  const bord = `M${c - col} 34A${col} 26 0 0 0 ${c + col} 34`;
  return (
    <svg className="cj-trace" width={l} height={h} viewBox={`0 0 ${l} ${h}`} aria-hidden="true">
      <path d={bord} fill="none" stroke="var(--c-nuit)" strokeWidth="28" strokeLinecap="round" />
      <path d={bord} fill="none" stroke="var(--c-argent)" strokeWidth="14" strokeLinecap="round" />
      <g fill="none" stroke="var(--c-lampe)" strokeLinecap="round">
        <path d={`M${l - 26} 176V${h - f.coin - 70}`} strokeWidth="13" opacity="0.8" />
        <path d={`M${l - 26} ${h - f.coin - 34}v14`} strokeWidth="13" opacity="0.8" />
        <path d={`M24 200V${h - f.coin - 20}`} strokeWidth="7" opacity="0.35" />
      </g>
    </svg>
  );
}

const BANDES = 11;

/** La toile du Potager, rayée comme le store de la Station, nouée sous le col. */
function Toile({ f, troue = false }: { f: Forme; troue?: boolean }) {
  const id = useId();
  const { largeur: l, hauteur: h, col } = f;
  const c = l / 2;
  const [gauche, droite, bas] = [-16, l + 16, h + 4];
  const pas = (droite - gauche) / 8;
  const ourlet = `q${-pas / 2} 26 ${-pas} 0`.repeat(8);
  const contour = `M${c - col - 2} 48A${col} 26 0 0 0 ${c + col + 2} 48C${c + col + 6} 104 ${droite} 88 ${droite} 172V${bas - 12}${ourlet}V172C${gauche} 88 ${c - col - 6} 104 ${c - col - 2} 48Z`;
  const enHaut = (i: number) => c - col - 4 + ((2 * col + 8) * i) / BANDES;
  const enBas = (i: number) => gauche - 4 + ((droite - gauche + 8) * i) / BANDES;
  const bande = (a: number, b: number) => `M${enHaut(a)} 40C${enHaut(a)} 116 ${enBas(a)} 96 ${enBas(a)} 186V${bas + 30}H${enBas(b)}V186C${enBas(b)} 96 ${enHaut(b)} 116 ${enHaut(b)} 40Z`;
  return (
    <svg className="cj-trace" width={l} height={h} viewBox={`0 0 ${l} ${h}`} aria-hidden="true">
      <clipPath id={id}><path d={contour} /></clipPath>
      <path d={contour} fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="18" strokeLinejoin="round" />
      <g clipPath={`url(#${id})`}>
        {Array.from({ length: BANDES }, (_, i) => i % 2 === 0 && <path key={i} d={bande(i, i + 1)} fill="var(--c-boutique)" />)}
        {/* Second ton de l’ombrage : le côté à l’ombre, puis un pli sur chaque couture. */}
        <path d={bande(0, 2.6)} fill="var(--c-nuit)" opacity="0.3" />
        {Array.from({ length: BANDES - 1 }, (_, i) => <path key={i} d={bande(i + 1, i + 1.16)} fill="var(--c-nuit)" opacity="0.22" />)}
        <path d={`M${gauche} ${bas - 52}H${droite}V${bas + 30}H${gauche}Z`} fill="var(--c-nuit)" opacity="0.18" />
      </g>
      {troue && <path d={`M${c - 104} ${h - 62}l34 -22 20 -26 34 10 30 -26 24 24 42 -6 6 28 34 16 -26 22 2 26 -40 0 -24 20 -36 -16 -40 12 -14 -28 -40 -10Z`} fill="var(--c-rue)" stroke="var(--c-nuit)" strokeWidth="12" strokeLinejoin="round" />}
    </svg>
  );
}

/** Le bourrelet qui tient la toile sous le col : elle s’y enroule tout entière quand le pot s’ouvre. */
function Bourrelet({ f }: { f: Forme }) {
  const c = f.largeur / 2;
  const d = `M${c - f.col - 6} 62A${f.col + 4} 26 0 0 0 ${c + f.col + 6} 62`;
  return (
    <svg className="cj-trace" width={f.largeur} height={f.hauteur} viewBox={`0 0 ${f.largeur} ${f.hauteur}`} aria-hidden="true">
      <path d={d} fill="none" stroke="var(--c-nuit)" strokeWidth="38" strokeLinecap="round" />
      <path d={d} fill="none" stroke="var(--c-store)" strokeWidth="22" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Le bocal entier. `toile` : posée (fermé), qui bouge (`delais` la lève puis la rabat), qui se lève, ou qui cligne sans fin.
 * `children` : ce qui est dedans, entre l’arrière et l’avant du verre.
 */
export function Bocal({ forme, toile, delais, troue, etiquette, children }: { forme: Forme; toile: "posee" | "bouge" | "leve" | "cligne"; delais?: string; troue?: boolean; etiquette?: ReactNode; children?: ReactNode }) {
  return (
    <div className="cj-bocal" style={{ width: forme.largeur, height: forme.hauteur }} aria-hidden={etiquette ? undefined : true}>
      <Arriere f={forme} />
      {children}
      <Avant f={forme} />
      <div className={`cj-toile cj-toile--${toile}`} style={{ animationDelay: delais }}><Toile f={forme} troue={troue} /></div>
      <Bourrelet f={forme} />
      {etiquette && <p className="cj-etiquette" style={toile === "bouge" ? { animationDelay: delais?.split(",")[0] } : undefined} data-bouge={toile === "bouge" || undefined} data-troue={troue || undefined}>{etiquette}</p>}
    </div>
  );
}

// ---------- Le décor ----------

/** L’établi devant les collines du Potager. Le dessin est toujours là ; la photo du plateau se pose dessus une fois chargée. */
export function Decor({ children }: { children?: ReactNode }) {
  const photo = useImage(IMAGES.fond);
  return (
    <div className="cj-decor" aria-hidden="true">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={IMAGES.fond} alt="" />
      ) : (
        <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice">
          <rect width="1920" height="1080" fill="var(--c-outremer)" />
          <g stroke="var(--c-nuit)" strokeWidth="8" strokeLinejoin="round">
            <path d="M-20 700C240 500 560 480 860 640S1500 560 1940 520V1080H-20Z" fill="var(--d-allee)" />
            <path d="M-20 760C300 610 620 640 960 700S1640 640 1940 690V1080H-20Z" fill="var(--c-feuille)" />
            <path d="M-20 820C380 740 700 800 1100 790S1700 760 1940 800V1080H-20Z" fill="var(--c-boutique)" />
            {[70, 190, 1720, 1850].map((x, i) => (
              <g key={x}>
                <path d={`M${x - 78} 850a78 70 0 0 1 156 0Z`} fill="var(--c-feuille)" />
                <circle cx={x - 26} cy={816} r="20" fill="var(--c-store)" />
                <circle cx={x + 24} cy={i % 2 ? 806 : 828} r="20" fill="var(--c-store)" />
              </g>
            ))}
            <path d="M-20 856H1940V1006H-20Z" fill="var(--d-ambre)" />
            <path d="M-20 906H1940M-20 956H1940M420 856V906M1300 856V906M820 906V956M1610 906V956M240 956V1006M1120 956V1006" fill="none" strokeWidth="5" />
            <path d="M-20 1006H1940V1100H-20Z" fill="var(--d-braise)" />
          </g>
        </svg>
      )}
      {children}
    </div>
  );
}
