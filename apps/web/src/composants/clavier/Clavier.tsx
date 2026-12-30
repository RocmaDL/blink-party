"use client";

// Le clavier maison : des boutons, jamais un champ. Celui du téléphone, son correcteur et ses suggestions ne peuvent pas
// s’ouvrir : ils donneraient les mots.
// Frappe à deux pouces : chaque doigt a son propre `pointerdown`, et la lettre part à l’appui, pas au relâchement.

import { memo, useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { classes } from "../classes";

/** AZERTY : Effacer finit la troisième rangée, Envoyer tient la quatrième. Chiffres : Effacer, 0 et Envoyer la partagent. */
const RANGEES = { lettres: ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN"], chiffres: ["123", "456", "789"] } as const;

/** Effacer tenu : la première répétition, puis les suivantes. */
const TENU_MS = 420;
const REPETITION_MS = 90;
/** Une touche reste levée au moins ce temps : un appui bref se voit quand même. */
const APPUI_VU_MS = 90;

interface PropsTouche {
  genre: "lettre" | "effacer" | "envoyer";
  valeur: string;
  etiquette: string;
  surAppui: (valeur: string) => void;
  /** Se répète tant que le doigt reste posé. */
  repete?: boolean;
  inactive?: boolean;
  /** Dans une troisième rangée plus courte, la première touche se décale pour garder les places d’un clavier AZERTY. */
  decalee?: boolean;
  children: ReactNode;
}

const Touche = memo(function Touche({ genre, valeur, etiquette, surAppui, repete = false, inactive = false, decalee = false, children }: PropsTouche) {
  const minuterie = useRef(0);
  /** L’appui a déjà compté : le `click` qui suit celui d’une souris ne le recompte pas. */
  const compte = useRef(false);
  useEffect(() => () => window.clearTimeout(minuterie.current), []);

  const poser = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const touche = e.currentTarget;
    compte.current = true;
    touche.dataset.appui = `${e.pointerId}-${e.timeStamp}`;
    surAppui(valeur);
    if (!repete) return;
    window.clearTimeout(minuterie.current);
    const encore = () => {
      surAppui(valeur);
      minuterie.current = window.setTimeout(encore, REPETITION_MS);
    };
    minuterie.current = window.setTimeout(encore, TENU_MS);
  };
  const lever = (e: PointerEvent<HTMLButtonElement>) => {
    const touche = e.currentTarget;
    const appui = touche.dataset.appui;
    window.clearTimeout(minuterie.current);
    // Un nouvel appui sur la même touche entre-temps garde son relief.
    window.setTimeout(() => {
      if (touche.dataset.appui !== appui) return;
      delete touche.dataset.appui;
      // Au doigt, aucun `click` ne vient : le prochain sera celui d’un lecteur d’écran.
      compte.current = false;
    }, APPUI_VU_MS);
  };

  return (
    // biblio-ok: une touche réagit à l’appui (pointerdown), colle à ses voisines et se répète ; Bouton réagit au relâchement
    <button
      type="button"
      className={`bp-clavier__touche bp-clavier__touche--${genre}${decalee ? " bp-clavier__touche--decalee" : ""}`}
      aria-label={etiquette}
      aria-disabled={inactive || undefined}
      onPointerDown={poser}
      onPointerUp={lever}
      onPointerCancel={lever}
      onPointerLeave={lever}
      // La souris ne prend pas le focus : Entrée, au clavier d’ordinateur, doit envoyer le mot.
      onMouseDown={(e) => e.preventDefault()}
      // Sans doigt ni souris : lecteur d’écran, contrôle par bouton, touche Entrée sur la touche visée.
      onClick={() => {
        if (!compte.current) surAppui(valeur);
        compte.current = false;
      }}
    >
      <span className="bp-clavier__cap">{children}</span>
    </button>
  );
});

export interface ReperesClavier {
  /** Les lettres à repérer, en majuscules. */
  lettres: readonly string[];
  /** Le petit signe posé dans le coin de ces touches. */
  signe: ReactNode;
  /** Ce que le lecteur d’écran dit après la lettre. */
  dit: string;
}

export interface PropsClavier {
  variante?: "lettres" | "chiffres";
  /** Le mot peut partir. Sinon la touche se grise, mais prévient quand même `surEnvoyer`, au jeu de décider. */
  peutEnvoyer: boolean;
  /** Une lettre de A à Z, sans accent, ou un chiffre, dès que le doigt se pose. Garder la même fonction d’un rendu à l’autre. */
  surLettre: (lettre: string) => void;
  /** Retire la dernière lettre. Se répète tant que la touche est tenue. */
  surEffacer: () => void;
  /** Le joueur envoie son mot. */
  surEnvoyer: () => void;
  /** Des lettres à faire remarquer : celles qui manquent au joueur, par exemple. */
  reperes?: ReperesClavier;
}

export function Clavier({ variante = "lettres", peutEnvoyer, surLettre, surEffacer, surEnvoyer, reperes }: PropsClavier) {
  const chiffres = variante === "chiffres";
  const cadre = useRef<HTMLDivElement>(null);
  // Safari : seul un écouteur non passif empêche le zoom au double appui, la loupe et le menu de l’appui long.
  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const bloquer = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    const genres = ["touchstart", "touchmove", "contextmenu", "dblclick", "gesturestart", "selectstart"];
    genres.forEach((g) => el.addEventListener(g, bloquer, { passive: false }));
    return () => genres.forEach((g) => el.removeEventListener(g, bloquer));
  }, []);
  const effacer = useCallback(() => surEffacer(), [surEffacer]);

  return (
    <div ref={cadre} className={classes("bp-clavier", chiffres && "bp-clavier--chiffres")} data-clavier-maison="" role="group" aria-label="Clavier du jeu">
      {RANGEES[variante].map((rangee, r) => [
        ...[...rangee].map((l, i) => {
          const repere = reperes?.lettres.includes(l) ? reperes : null;
          return (
            <Touche key={l} genre="lettre" valeur={l} etiquette={repere ? `${l}, ${repere.dit}` : l} surAppui={surLettre} decalee={!chiffres && r === 2 && i === 0}>
              {l}
              {repere && <span className="bp-clavier__signe" aria-hidden="true">{repere.signe}</span>}
            </Touche>
          );
        }),
        r === 2 && (
          <Touche key="effacer" genre="effacer" valeur="" etiquette={chiffres ? "Effacer le dernier chiffre" : "Effacer la dernière lettre"} surAppui={effacer} repete>
            Effacer
          </Touche>
        ),
      ])}
      {chiffres && <Touche genre="lettre" valeur="0" etiquette="0" surAppui={surLettre}>0</Touche>}
      <Touche genre="envoyer" valeur="" etiquette={chiffres ? "Envoyer" : "Envoyer le mot"} surAppui={surEnvoyer} inactive={!peutEnvoyer}>
        Envoyer
      </Touche>
    </div>
  );
}
