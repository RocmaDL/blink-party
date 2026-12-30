"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ActionJoueur, EtatPublic, JoueurPublic, MessagesClient } from "@blink/shared";
import { Icone } from "../composants";
import { Blink, Casquette, Piece, type Regard } from "../da";
import { pluriel } from "../lib/format";

export type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

/** Son téléphone est à sa couleur. Le blanc de la lune se confondrait avec le papier : il fonce un peu en grand aplat. */
export function styleJoueur(couleur: JoueurPublic["couleur"] | null): CSSProperties {
  return { ["--joueur" as string]: couleur === "lune" ? "var(--j-lune-fond)" : `var(--j-${couleur ?? "ciel"})` } as CSSProperties;
}

// ---------- Vibration ----------

/** Petite vibration au toucher. Rien si l’appareil ne sait pas vibrer (iPhone) ou si le mouvement est réduit. */
export function vibrer(motif: number | number[]): void {
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate?.(motif);
  } catch {
    /* pas de vibration sur cet appareil */
  }
}

// ---------- Lien avec le serveur ----------

export interface Lien {
  /** Faux pendant une coupure : aucun appui ne part, les réponses sont neutralisées à l’écran. */
  enLigne: boolean;
  /** Change à chaque coupure et à chaque refus du serveur : tout envoi en attente est alors réarmé. */
  jeton: string;
  envoyer: Envoyer;
  maintenant: () => number;
}

export const LienContexte = createContext<Lien>({ enLigne: true, jeton: "", envoyer: () => undefined, maintenant: () => 0 });

/** Au-delà, on considère que l’appui s’est perdu : le bouton redevient actif. */
const DELAI_REARMEMENT_MS = 4000;

/**
 * Un seul envoi à la fois : l’appui se voit tout de suite et un second appui ne part pas. L’attente tombe quand `cle`
 * change (le serveur a répondu), après un refus, après une coupure ou au bout de 4 s.
 */
export function useEnvoi(cle: string): { enCours: string | null; envoyer: (quoi: string, action: ActionJoueur) => void } {
  const { enLigne, jeton, envoyer: partir } = useContext(LienContexte);
  const reference = `${cle}|${jeton}`;
  const [envoi, setEnvoi] = useState<{ quoi: string; reference: string } | null>(null);
  const enCours = envoi && envoi.reference === reference ? envoi.quoi : null;
  /** Lu dans l’appui même : deux appuis avant que l’écran se redessine n’envoient qu’une action. */
  const parti = useRef<string | null>(null);
  useEffect(() => {
    if (!envoi) {
      parti.current = null;
      return;
    }
    const id = setTimeout(() => setEnvoi(null), DELAI_REARMEMENT_MS);
    return () => clearTimeout(id);
  }, [envoi]);
  const envoyer = useCallback(
    (quoi: string, action: ActionJoueur) => {
      if (!enLigne || enCours !== null || parti.current === reference) return;
      parti.current = reference;
      setEnvoi({ quoi, reference });
      partir("action", action);
    },
    [enLigne, enCours, partir, reference],
  );
  return { enCours, envoyer };
}

export type Envoi = ReturnType<typeof useEnvoi>;

// ---------- En-tête ----------

/** Posé sur la couleur du joueur, sans cadre. Au lobby : son pseudo, et sa casquette. En partie : ses Blinks et ses pièces. À droite, la carte et le menu. */
export function Entete({ joueur, capitaine, actions, compteurs }: { joueur: JoueurPublic; capitaine: boolean; actions?: ReactNode; compteurs?: ReactNode }) {
  return (
    <header className={`bp-entete ${compteurs ? "bp-entete--jeu" : ""}`}>
      <span className="bp-entete__identite">
        <span className="bp-entete__pseudo">{joueur.pseudo}</span>
        {capitaine && !compteurs && <Casquette taille={32} />}
      </span>
      {compteurs}
      <span className="bp-entete__droite">{actions}</span>
    </header>
  );
}

/** Blinks et pièces du joueur. Les noms sont dans les étiquettes accessibles ; le rang est sur la télé. */
export function Compteurs({ joueur, pieces = joueur.pieces }: { joueur: JoueurPublic; pieces?: number }) {
  return (
    <span className="tel__compteurs" role="group" aria-label="Tes compteurs">
      <span className="bp-compteur" role="img" aria-label={`Blinks\u00A0: ${joueur.blinks}`}>
        <Blink largeur={40} /><b key={joueur.blinks} className="bp-chiffre">{joueur.blinks}</b>
      </span>
      <span className="bp-compteur" role="img" aria-label={`Pièces\u00A0: ${pieces}`}>
        <Piece taille={30} /><b key={pieces} className="bp-chiffre">{pieces}</b>
      </span>
    </span>
  );
}

/** Un prix, avec sa pièce : le même dessin partout. */
export const Prix = ({ n }: { n: number }) => <span className="prix-tel"><Piece taille={22} />{n}</span>;

/** Le bouton d’un achat montre l’après : ce qu’il coûte et ce qui restera. `reste` faux : on ne peut pas encore acheter. */
export const Achat = ({ mot, prix, reste }: { mot: string; prix: number; reste: number | false }) => (
  <span className="achat"><span>{mot}<Prix n={prix} /></span>{reste !== false && reste >= 0 && <small>Il te restera {pluriel(reste, "pièce", "pièces")}</small>}</span>
);

/** L’image d’un objet : le même modèle que sur l’étal de la télé. Le nom est toujours écrit à côté ou dit par le bouton. */
export { ImageObjet } from "../da/objet";

/** Où regarde le n° `i` de `n` joueurs à viser : en l’air, vers ce qui les menace, puis vers celui qu’on vise, qui sursaute. */
export function regardCible(i: number, vise: number, n: number): Regard {
  if (vise < 0) return "haut";
  if (i === vise) return "surpris";
  const colonnes = n > 4 ? 3 : 2;
  const rangs = Math.floor(i / colonnes) - Math.floor(vise / colonnes);
  return rangs < 0 ? "bas" : rangs > 0 ? "haut" : i < vise ? "droite" : "gauche";
}

/** Une tuile : un dessin, un nom, un détail. Pour les joueurs à viser. Choisie, elle prend ma couleur et une coche. */
export function Tuile({ visuel, nom, detail, choisie, eteinte = false, attente = false, desactivee, classe = "", etiquette, surAppui }: { visuel: ReactNode; nom?: ReactNode; detail?: ReactNode; choisie?: boolean; eteinte?: boolean; attente?: boolean; desactivee?: boolean; classe?: string; etiquette?: string; surAppui: () => void }) {
  return (
    <button
      type="button"
      className={`tuile ${eteinte ? "tuile--eteinte" : ""} ${classe}`}
      aria-pressed={choisie}
      aria-label={etiquette}
      aria-busy={attente || undefined}
      disabled={desactivee}
      onClick={() => {
        vibrer(10);
        surAppui();
      }}
    >
      <span className="tuile__visuel" aria-hidden="true">{visuel}</span>
      {nom && <span className="tuile__nom">{nom}</span>}
      {detail && <span className="tuile__detail">{detail}</span>}
      {(choisie || attente) && <span className="tuile__coche" aria-hidden="true"><Icone nom="coche" taille={18} /></span>}
    </button>
  );
}

/** Ce qu’il faut réunir pour le prochain Blink : une barre d’argent qui avance vers l’œil. Le prix monte avec les Blinks. */
export function JaugeBlink({ joueur }: { joueur: JoueurPublic }) {
  const prix = joueur.prixBlink;
  if (!prix) return null;
  const part = Math.min(1, joueur.pieces / prix);
  const manque = prix - joueur.pieces;
  return (
    <div className="jauge-blink" role="img" aria-label={manque <= 0 ? `Tu as assez de pièces pour un Blink\u00A0: il coûte ${prix}` : `Ton prochain Blink coûte ${prix} pièces, il t’en manque ${manque}`}>
      <span className="jauge-blink__barre"><i style={{ transform: `scaleX(${part})` }} /></span>
      <span className="jauge-blink__prix"><Piece taille={22} />{Math.min(joueur.pieces, prix)}/{prix}</span>
      <Blink largeur={44} />
    </div>
  );
}

/** Ce qui change la règle en ce moment : l’événement du plateau (« +4 pièces au Port »), et le Crépuscule. */
export function rappelEvenement(etat: EtatPublic): string | null {
  const e = etat.evenement;
  // Le serveur écrit ses rappels sans majuscule : la télé les met après un titre. Une virgule, elle, n’ouvre jamais une ligne.
  const mots = [e && e.etape !== "choix" ? e.rappel : null, etat.plateau.crepuscule ? "tout compte double" : null].filter(Boolean).join(", ");
  return mots ? mots.charAt(0).toUpperCase() + mots.slice(1) : null;
}
