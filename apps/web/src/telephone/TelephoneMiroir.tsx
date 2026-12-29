"use client";

import { useCallback, useEffect, useState } from "react";
import type { EtatPrive, EtatPublic } from "@blink/shared";
import { HeureServeur } from "../lib/heure-serveur";
import { MESSAGE_MIROIR, MESSAGE_MIROIR_PRET, type MessageMiroir } from "../lib/telephone-tele";
import { EcranTelephone } from "./EcranTelephone";

const rien = () => undefined;

/** Le vrai écran du téléphone, nourri par la page télé qui l’entoure : aucune connexion au serveur, aucun appui possible. */
export function TelephoneMiroir() {
  const [vu, setVu] = useState<{ etat: EtatPublic; prive: EtatPrive } | null>(null);
  const [heure] = useState(() => new HeureServeur());
  const maintenant = useCallback(() => heure.lire(), [heure]);
  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || e.origin !== window.location.origin) return;
      const m = e.data as MessageMiroir | null;
      if (m?.type !== MESSAGE_MIROIR) return;
      heure.caler({ maintenantServeur: m.maintenant, pause: m.etat.pause });
      setVu({ etat: m.etat, prive: m.prive });
    };
    window.addEventListener("message", surMessage);
    window.parent.postMessage({ type: MESSAGE_MIROIR_PRET }, window.location.origin);
    return () => window.removeEventListener("message", surMessage);
  }, [heure]);
  return (
    <div inert>
      {vu && (
        <EcranTelephone miroir key={vu.prive.joueurId} etat={vu.etat} prive={vu.prive} statut="connecte" vueMiniJeu={null} erreur={null} envoyer={rien} rejoindre={rien} maintenant={maintenant} />
      )}
    </div>
  );
}
