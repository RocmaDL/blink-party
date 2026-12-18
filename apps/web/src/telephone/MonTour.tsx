"use client";

import { useState } from "react";
import type { ActionAttendue, ActionJoueur, EtatPrive, EtatPublic, MessagesClient } from "@blink/shared";
import { De } from "../da";
import { Barre, Inventaire } from "./Ecrans";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

function vibrer(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* pas de vibration sur cet appareil */
  }
}

/** Gros bouton dé : une seule action, `lancer_de`, pour le dé d’ordre comme pour le dé du tour. */
function BoutonDe({ lance, valeur, libelle, onClick }: { lance: boolean; valeur: number; libelle: string; onClick: () => void }) {
  const [secoue, setSecoue] = useState(false);
  return (
    <button
      type="button"
      className={`bp-bouton-de ${secoue ? "secoue" : ""}`}
      disabled={lance}
      aria-label={lance ? "Dé lancé" : libelle}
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
    <div className="tel__corps">
      <div className="tel__haut">
        <h1>Dé d’ordre</h1>
        <p className="doux">Le plus haut joue en premier. En cas d’égalité, les ex æquo relancent.</p>
      </div>
      <div className="tel__centre" style={{ flex: 1, justifyContent: "center", minHeight: 96 }}>
        {lance && <p aria-live="polite">Envoyé. Regarde la télé</p>}
      </div>
      <div className="tel__bas">
        <BoutonDe
          lance={lance}
          valeur={6}
          libelle="Lancer"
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
  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <Barre finA={lance ? null : etat.phaseFinA} dureeMs={20000} maintenant={maintenant} />
        <h1>À toi de jouer</h1>
        {!lance && <p className="doux">Un objet si tu veux, puis le dé. Sans réponse, le dé part tout seul.</p>}
      </div>
      <div className="tel__centre" style={{ flex: 1, justifyContent: "center", minHeight: 96 }}>
        {lance && prive.deTire ? (
          <>
            <span className="tel__geant de-resultat" aria-live="polite">{prive.deTire}</span>
            <p>Regarde la télé</p>
          </>
        ) : lance ? (
          <p aria-live="polite">Lancé. Regarde la télé</p>
        ) : null}
      </div>
      <div className="tel__bas">
        {!lance && <Inventaire prive={prive} utilisables={action.objetsUtilisables} envoyer={act} dans />}
        <BoutonDe lance={lance} valeur={prive.deTire ?? 6} libelle="Lancer le dé" onClick={() => act({ type: "lancer_de" })} />
      </div>
    </div>
  );
}
