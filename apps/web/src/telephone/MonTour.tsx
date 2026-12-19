"use client";

import { useState } from "react";
import type { ActionAttendue, ActionJoueur, EtatPrive, EtatPublic, IdObjet, MessagesClient } from "@blink/shared";
import { De } from "../da";
import { Barre, ObjetsAvantDe } from "./Ecrans";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

function vibrer(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* pas de vibration sur cet appareil */
  }
}

/** Gros bouton dé : une seule action, `lancer_de`, pour le dé d’ordre comme pour le dé du tour.
 *  Le libellé visible tient sur une ligne ; `nomAccessible` donne le nom complet aux lecteurs d’écran. */
function BoutonDe({ lance, valeur, libelle, nomAccessible, onClick }: { lance: boolean; valeur: number; libelle: string; nomAccessible: string; onClick: () => void }) {
  const [secoue, setSecoue] = useState(false);
  return (
    <button
      type="button"
      className={`bp-bouton-de ${secoue ? "secoue" : ""}`}
      disabled={lance}
      aria-label={lance ? "Dé lancé" : nomAccessible}
      onClick={() => {
        setSecoue(true);
        vibrer(30);
        onClick();
        setTimeout(() => setSecoue(false), 900);
      }}
    >
      <De valeur={valeur} taille={72} />
      <span>{lance ? "Lancé" : libelle}</span>
    </button>
  );
}

// ---------- Dé d’ordre de passage (début de partie) ----------

export function DeOrdre({ envoyer }: { envoyer: Envoyer }) {
  const [lance, setLance] = useState(false);
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <h1>Dé d’ordre</h1>
        <p className="doux" aria-live="polite">{lance ? "Envoyé. Regarde la télé" : "Le plus haut commence"}</p>
      </div>
      <div className="tel__bas">
        <BoutonDe
          lance={lance}
          valeur={6}
          libelle="Lancer"
          nomAccessible="Lancer"
          onClick={() => {
            setLance(true);
            envoyer("action", { type: "lancer_de" });
          }}
        />
      </div>
    </div>
  );
}

// ---------- À toi de jouer : objet facultatif, puis le dé ----------

export function MonTour({
  etat,
  prive,
  action,
  envoyer,
  maintenant,
}: {
  etat: EtatPublic;
  prive: EtatPrive;
  action: Extract<ActionAttendue, { type: "mon_tour" }>;
  envoyer: Envoyer;
  maintenant: () => number;
}) {
  const lance = action.deJaLance;
  const act = (a: ActionJoueur) => envoyer("action", a);
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [valeur, setValeur] = useState<number | null>(null);
  const utilisables = lance ? [] : prive.inventaire.filter((id) => action.objetsUtilisables.includes(id));
  const enChoix = choisi !== null && utilisables.includes(choisi);
  const confirmer = () => {
    if (!choisi) return;
    act({ type: "utiliser_objet", objet: choisi, ...(choisi === "de_choisi" && valeur ? { valeur } : {}) });
    setChoisi(null);
    setValeur(null);
  };
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <Barre finA={lance ? null : etat.phaseFinA} dureeMs={20000} maintenant={maintenant} />
        <h1>À toi de jouer</h1>
      </div>
      <div className="tel__bas tel__bas--centre">
        {lance ? (
          prive.deTire ? (
            <>
              <span className="tel__geant tel__geant--de de-resultat" aria-live="polite">{prive.deTire}</span>
              <p>Regarde la télé</p>
            </>
          ) : (
            <p aria-live="polite">Lancé. Regarde la télé</p>
          )
        ) : (
          <>
            {utilisables.length > 0 && (
              <ObjetsAvantDe
                objets={utilisables}
                choisi={enChoix ? choisi : null}
                onChoisir={(id) => { setChoisi(id === choisi ? null : id); setValeur(null); }}
                valeur={valeur}
                onValeur={setValeur}
                onConfirmer={confirmer}
              />
            )}
            {!enChoix && (
              <BoutonDe lance={false} valeur={prive.deTire ?? 6} libelle="Lancer" nomAccessible="Lancer le dé" onClick={() => act({ type: "lancer_de" })} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
