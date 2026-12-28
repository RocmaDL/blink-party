"use client";

import { useSyncExternalStore } from "react";
import { estNavigateurIntegre } from "../lib/navigateur-integre";
import { lireAppareilId } from "../lib/appareil";
import { useEcranAllume } from "../lib/ecran-allume";
import { useSalle } from "../lib/salle";
import { EcranTelephone } from "./EcranTelephone";
import { BandeauNavigateur } from "./BandeauNavigateur";

const sansAbonnement = () => () => undefined;

function Connecte({ code, appareilId }: { code: string; appareilId: string }) {
  const salle = useSalle({ role: "joueur", code, appareilId });
  useEcranAllume(true);
  const integre = useSyncExternalStore(sansAbonnement, () => estNavigateurIntegre(navigator.userAgent), () => false);
  const aBord = salle.etat?.joueurs.some((j) => j.id === salle.prive?.joueurId) ?? false;
  const inscription = !!salle.prive && !aBord;
  return (
    <div className={integre && inscription ? "tel-pile" : undefined}>
      {integre && inscription && <BandeauNavigateur />}
      <EcranTelephone
        etat={salle.etat}
        prive={salle.prive}
        statut={salle.statut}
        vueMiniJeu={salle.vueMiniJeu}
        erreur={salle.erreur}
        envoyer={salle.envoyer}
        rejoindre={salle.rejoindre}
        maintenant={salle.maintenant}
      />
    </div>
  );
}

/** Manette d’un joueur : l’identifiant d’appareil n’existe que côté navigateur. */
export function Manette({ code }: { code: string }) {
  const appareilId = useSyncExternalStore(sansAbonnement, lireAppareilId, () => null);
  if (!appareilId) {
    return <main className="tel bp-tel" />;
  }
  return <Connecte code={code} appareilId={appareilId} />;
}
