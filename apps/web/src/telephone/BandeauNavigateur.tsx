"use client";

import { useState } from "react";
import { Bouton } from "../composants";
import { libelleOuvrirNavigateur, ouvrirDansNavigateur } from "../lib/plein-ecran";

/**
 * Navigateur intégré à une autre application (lecteur de QR code, messagerie) : on y perd sa place facilement. Une ligne
 * au-dessus du profil, et plus rien une fois à bord : changer de navigateur créerait alors un second joueur.
 */
export function BandeauNavigateur() {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="bandeau-nav" role="region" aria-label="Navigateur">
      <span role="status">{message ?? "Ouvre ton navigateur pour garder ta place."}</span>
      {!message && <Bouton variante="secondaire" taille="compact" onClick={() => void ouvrirDansNavigateur().then(setMessage)}>{libelleOuvrirNavigateur(navigator.userAgent)}</Bouton>}
    </div>
  );
}
