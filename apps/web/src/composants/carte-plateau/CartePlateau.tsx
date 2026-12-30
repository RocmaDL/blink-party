"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Blink, Pion } from "../../da";
import { versEcran, type CadreCarte, type VueCarte } from "../../lib/gestes-carte";
import { cadreDuPlan, caseTouchee, pointsDuPlan } from "../../lib/plan-plateau";
import { useGestesCarte } from "../../lib/use-gestes-carte";
import { Icone } from "../icone/Icone";
import { MiniCarte, type PropsMiniCarte } from "../mini-carte/MiniCarte";
import { Presence } from "../presence";

export interface RepereCarte {
  caseId: string;
  /** Ce qu’on lit au clavier ou au lecteur d’écran : « La Pie, à 4 cases de toi ». */
  libelle: string;
}

/** Où l’on en était : la vue, et la taille du cadre qui la montrait. */
export interface VueGardee extends VueCarte {
  largeur: number;
  hauteur: number;
}

export interface PropsCartePlateau extends Pick<PropsMiniCarte, "plateau" | "joueurs" | "moiId" | "actifId" | "caseBlink" | "navettes" | "gains" | "itineraire" | "tournesol" | "citerne" | "pousses" | "pieges" | "atteignables" | "prixBlink"> {
  /** Ce que la carte montre, pour les lecteurs d’écran. */
  etiquette: string;
  /** La case touchée, ou null. */
  caseChoisie: string | null;
  /** On touche une case, ou le vide (null). */
  surCase: (id: string | null) => void;
  /** Cases jusqu’au Blink, écrites sur le bouton qui y mène : « 7 cases ». Absent : « Blink ». */
  distanceBlink?: number | null;
  /** Un mot en haut de la carte, le temps d’apprendre : « Touche une case ». */
  aide?: ReactNode;
  /** Les cases qui comptent, dans l’ordre : des boutons, visibles au clavier seulement. */
  reperes?: readonly RepereCarte[];
  /** La carte repart de cette vue au lieu de se centrer sur soi. Lue une fois, à l’ouverture. */
  reprendre?: () => VueGardee | null;
  /** Cases à montrer toutes ensemble : la carte s’y cadre quand la liste change. Null : elle revient sur soi. */
  aMontrer?: readonly string[] | null;
  /** Appelée à chaque mouvement : de quoi rouvrir la carte où on l’a laissée. */
  surVue?: (vue: VueGardee) => void;
  /** La fiche de la case touchée : posée sous la carte, qui se resserre pour lui laisser la place. */
  children?: ReactNode;
}

/** Zoom le plus proche : au-delà, on ne voit plus où l’on est. */
const K_MAX = 2.8;
/** Largeur du plateau montrée au départ, en unités du dessin : six ou sept cases autour de soi. */
const LARGEUR_DEPART = 300;
/** Les nombres font 14 unités dans le dessin (mini-carte.css) : sur un écran étroit, la carte s’ouvre d’assez près pour les écrire en 16 px. */
const K_LISIBLE = 16 / 14;
const kDepart = (largeur: number) => Math.max(K_LISIBLE, largeur / LARGEUR_DEPART);
const DUREE_MS = 320;
/** Cases écartées pour qu’on les lise au doigt : une voisine à 75 au moins, soit environ 60 px de vide au zoom de départ. */
const ECHELLE_CARTE = 25;
/** Place des boutons en bas de la carte, et marge autour de ce qu’on cadre (px). */
const OUTILS_PX = 64;
const MARGE_PX = 40;
/** Vide au-dessus et au-dessous du dessin, dans ses unités : la case du bord sort de sous l’aide ou les boutons. */
const AUTOUR = 46;

/** Taille de mon pion sur le dessin : à peu près la même à l’écran quel que soit le zoom, par paliers. */
const cotePion = (k: number): number => (k < 0.85 ? 62 : k < 1.15 ? 50 : k < 1.7 ? 40 : 28);
const limites = (l: number, h: number) => (cadre: { largeur: number; hauteur: number }) => {
  const kMin = Math.min(cadre.largeur / l, cadre.hauteur / h);
  return { kMin, kMax: Math.max(K_MAX, kMin * 1.5) };
};

/** Le plateau à explorer du doigt : pincer, glisser, double appui, et toucher une case pour savoir ce qu’elle fait. */
export function CartePlateau({ etiquette, caseChoisie, surCase, distanceBlink = null, aide, reperes = [], reprendre, surVue, aMontrer = null, children, ...carte }: PropsCartePlateau) {
  const { plateau, joueurs, moiId, caseBlink } = carte;
  const plan = useMemo(() => {
    const points = pointsDuPlan(plateau.cases, ECHELLE_CARTE);
    const c = cadreDuPlan(points);
    return { points, cadre: { ...c, y: c.y - AUTOUR, h: c.h + 2 * AUTOUR } };
  }, [plateau.cases]);
  const { points, cadre } = plan;
  const fenetre = useRef<HTMLDivElement>(null);
  const feuille = useRef<HTMLDivElement>(null);
  const vue = useRef<VueCarte>({ k: 1, x: 0, y: 0 });
  /** Zoom auquel le dessin a été refait : entre deux, la page ne fait que l’étirer. */
  const rendu = useRef(0);
  const [cote, setCote] = useState(40);

  const moi = joueurs.find((j) => j.id === moiId);
  const maCase = moi?.position ?? null;
  const surPlan = (id: string | null) => {
    const p = id === null ? undefined : points.get(id);
    return p && { x: p.x - cadre.x, y: p.y - cadre.y };
  };
  const centrer = (id: string | null, k: number, c: CadreCarte): VueCarte => {
    const p = surPlan(id) ?? { x: cadre.l / 2, y: cadre.h / 2 };
    // Au milieu de ce qui se voit : les boutons couvrent le bas.
    return { k, x: c.largeur / 2 - p.x * k, y: (c.hauteur - OUTILS_PX) / 2 - p.y * k };
  };

  const { zoomer, aller } = useGestesCarte(fenetre, {
    carteL: cadre.l,
    carteH: cadre.h,
    limites: limites(cadre.l, cadre.h),
    depart: (c) => {
      const avant = reprendre?.();
      // Le cadre a pu changer de taille entre-temps : ce qui était au milieu y reste.
      if (avant) return { k: avant.k, x: avant.x + (c.largeur - avant.largeur) / 2, y: avant.y + (c.hauteur - avant.hauteur) / 2 };
      return centrer(maCase ?? caseBlink, Math.max(c.kMin, kDepart(c.largeur)), c);
    },
    surVue: (v, c, calme) => {
      vue.current = v;
      surVue?.({ ...v, largeur: c.largeur, hauteur: c.hauteur });
      const el = feuille.current;
      if (!el) return;
      // Pendant le geste, la page étire le dessin déjà fait ; au calme, elle le refait à sa vraie taille, net.
      if (calme || rendu.current === 0) {
        rendu.current = v.k;
        el.style.width = `${c.carteL * v.k}px`;
        el.style.height = `${c.carteH * v.k}px`;
        setCote(cotePion(v.k));
      }
      el.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k / rendu.current})`;
      el.style.visibility = "visible";
    },
    surAppui: (p) => {
      const r = cote / 2;
      const pions = joueurs.flatMap((j) => {
        const ici = j.position ? points.get(j.position) : undefined;
        const rayon = j.id === moiId ? r : r * 0.75;
        return ici && j.position ? [{ x: ici.x, y: ici.y - rayon * 0.7, r: rayon, caseId: j.position }] : [];
      });
      const id = caseTouchee({ x: p.x + cadre.x, y: p.y + cadre.y }, points, pions, vue.current.k);
      surCase(id === caseChoisie ? null : id);
    },
    surDouble: () => surCase(null),
  });

  // La fiche vient de prendre le bas : la case touchée revient dans ce qui reste visible, sans changer le zoom.
  const ramener = useRef(() => {});
  useEffect(() => {
    ramener.current = () => {
      const p = surPlan(caseChoisie);
      if (!p) return;
      aller((c) => {
        const v = vue.current;
        const e = versEcran(v, p);
        const marge = 44;
        const dedans = e.x > marge && e.x < c.largeur - marge && e.y > marge && e.y < c.hauteur - OUTILS_PX;
        return dedans ? v : centrer(caseChoisie, v.k, c);
      }, DUREE_MS);
    };
  });
  // Une case déjà choisie à l’ouverture (carte rouverte) ne fait rien bouger.
  const ramenee = useRef(caseChoisie);
  useEffect(() => {
    if (caseChoisie === ramenee.current) return;
    ramenee.current = caseChoisie;
    if (caseChoisie === null) return;
    // Deux images : le cadre a eu le temps de se mesurer à sa nouvelle hauteur.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => ramener.current());
    });
    return () => cancelAnimationFrame(id);
  }, [caseChoisie]);

  const vers = (id: string | null) => aller((c) => centrer(id, Math.max(vue.current.k, c.kMin, kDepart(c.largeur)), c), DUREE_MS);

  // Un raccourci touché dans la liste : ses deux bouts tiennent à l’écran, au-dessus des boutons.
  const montrer = useRef(() => {});
  useEffect(() => {
    montrer.current = () => {
      const pts = (aMontrer ?? []).map(surPlan).filter((p) => p !== undefined);
      if (pts.length === 0) return vers(maCase);
      const [x, y] = [Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y))];
      const [l, h] = [Math.max(...pts.map((p) => p.x)) - x, Math.max(...pts.map((p) => p.y)) - y];
      aller((c) => {
        const place = { l: c.largeur - 2 * MARGE_PX, h: c.hauteur - OUTILS_PX - 2 * MARGE_PX };
        const k = Math.max(c.kMin, Math.min(place.l / Math.max(l, 1), place.h / Math.max(h, 1), kDepart(c.largeur)));
        return { k, x: c.largeur / 2 - (x + l / 2) * k, y: MARGE_PX + place.h / 2 - (y + h / 2) * k };
      }, DUREE_MS);
    };
  });
  const cleMontrer = aMontrer?.join() ?? null;
  const dejaMontre = useRef(cleMontrer);
  useEffect(() => {
    if (cleMontrer === dejaMontre.current) return;
    dejaMontre.current = cleMontrer;
    montrer.current();
  }, [cleMontrer]);

  return (
    <div className="bp-carte-plateau">
      <div className="bp-carte-plateau__cadre">
        <div ref={fenetre} className="bp-carte-plateau__fenetre">
          <div ref={feuille} className="bp-carte-plateau__feuille">
            <MiniCarte {...carte} variante="grande" echelle={ECHELLE_CARTE} sens cadrage={cadre} cotePion={cote} nombres={cote < 60} caseChoisie={caseChoisie} etiquette={etiquette} />
          </div>
        </div>
        <Presence>{aide && <p className="bp-carte-plateau__aide">{aide}</p>}</Presence>
        <div className="bp-carte-plateau__outils">
          <button type="button" className="bp-carte-plateau__blink" aria-label={distanceBlink ? `Blink, à ${distanceBlink} case${distanceBlink > 1 ? "s" : ""}` : "Blink"} onClick={() => vers(caseBlink)}>
            <Blink largeur={36} />{distanceBlink ? `${distanceBlink} case${distanceBlink > 1 ? "s" : ""}` : "Blink"}
          </button>
          <div className="bp-carte-plateau__vue">
            <button type="button" aria-label="Réduire" onClick={() => zoomer(1 / 1.6)}><Icone nom="moins" taille={26} /></button>
            <button type="button" aria-label="Agrandir" onClick={() => zoomer(1.6)}><Icone nom="plus" taille={26} /></button>
            {moi && maCase !== null && <button type="button" aria-label="Moi" onClick={() => vers(maCase)}><Pion astre={moi.astre} couleur={moi.couleur} taille={34} vivant={false} /></button>}
          </div>
        </div>
        {reperes.length > 0 && (
          <ul className="bp-carte-plateau__reperes" aria-label="Les cases à connaître">
            {reperes.map((r) => (
              <li key={r.caseId}>
                <button type="button" aria-pressed={r.caseId === caseChoisie} onFocus={() => vers(r.caseId)} onClick={() => surCase(r.caseId)}>{r.libelle}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {children}
    </div>
  );
}
