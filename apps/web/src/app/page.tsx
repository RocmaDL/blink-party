"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { creerPartieTele } from "../lib/salle";
import { Echelle } from "../tele/Echelle";
import { Ciel } from "../tele/Ciel";

// Page d’accueil de la Télé : crée une partie puis redirige vers /tele/<CODE>.
export default function Accueil() {
  const router = useRouter();
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let ok = true;
    creerPartieTele()
      .then((code) => ok && router.replace(`/tele/${code}`))
      .catch((e) => {
        console.warn("[accueil] création impossible", e);
        if (ok) setEchec(true);
      });
    return () => {
      ok = false;
    };
  }, [router, essai]);

  return (
    <Echelle>
      <Ciel />
      <div className="tele-ecran">
        <div className="attente-tele">
          {echec ? (
            <div>
              <h1 className="t-titre">Le serveur de jeu ne répond pas</h1>
              <p className="t-consigne t-doux" style={{ margin: "24px 0 40px" }}>Vérifie qu’il tourne sur le port 2567, puis réessaie.</p>
              <button type="button" className="btn-tele" onClick={() => { setEchec(false); setEssai((n) => n + 1); }}>Réessayer</button>
            </div>
          ) : (
            <h1 className="t-titre">On prépare le ciel…</h1>
          )}
        </div>
      </div>
    </Echelle>
  );
}
