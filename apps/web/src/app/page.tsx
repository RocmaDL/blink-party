"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { creerPartieTele } from "../lib/salle";
import { Echelle } from "../tele/Echelle";
import { Chargement } from "../tele/Chargement";
import { Ciel } from "../tele/Ciel";
import { progressionBrute } from "../lib/pont-plateau-chargement";

// Page d’accueil de la Télé : crée une partie puis redirige vers /tele/<CODE>.
export default function Accueil() {
  const router = useRouter();
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let ok = true;
    creerPartieTele()
      // `?telephone=1` et `?qualite=…` restent dans l’adresse : ils valent aussi pour la partie créée ici.
      .then((code) => ok && router.replace(`/tele/${code}${location.search}`))
      .catch((e) => {
        console.warn("[accueil] création impossible", e);
        if (ok) setEchec(true);
      });
    return () => {
      ok = false;
    };
  }, [router, essai]);

  // Même écran de chargement que sur /tele/<CODE> (début de la barre) : pas de saut entre les deux pages.
  if (!echec) {
    return (
      <Echelle>
        <Chargement progression={progressionBrute({ connecte: false, telechargement: 0, pret: false, secondesPreparation: 0 })} />
      </Echelle>
    );
  }
  return (
    <Echelle>
      <Ciel />
      <div className="tele-ecran">
        <div className="attente-tele">
          <div>
            <h1 className="t-titre">Le serveur de jeu ne répond pas</h1>
            <p className="t-consigne t-doux" style={{ margin: "24px 0 40px" }}>Vérifie qu’il tourne sur le port 2567, puis réessaie.</p>
            <button type="button" className="btn-tele" onClick={() => { setEchec(false); setEssai((n) => n + 1); }}>Réessayer</button>
          </div>
        </div>
      </div>
    </Echelle>
  );
}
