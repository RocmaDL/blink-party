"use client";

import { useState } from "react";

/** Bandeau pour les navigateurs intégrés (lecteur de QR code, messagerie) : on y perd sa place facilement. */
export function BandeauNavigateur() {
  const [message, setMessage] = useState("");
  const ouvrir = async () => {
    const url = window.location.href;
    if (/Android/i.test(navigator.userAgent)) {
      // Intention Android : ouvre Chrome sur la même adresse.
      const sansProto = url.replace(/^https?:\/\//, "");
      window.location.href = `intent://${sansProto}#Intent;scheme=http;package=com.android.chrome;end`;
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Adresse copiée. Colle-la dans Safari ou Chrome.");
    } catch {
      setMessage(`Copie cette adresse dans ton navigateur : ${url}`);
    }
  };
  return (
    <div className="bandeau-nav" role="region" aria-label="Navigateur">
      <span>Ouvre Blink Party dans ton navigateur pour ne pas perdre ta place</span>
      <button type="button" className="bp-bouton" onClick={ouvrir}>Ouvrir dans le navigateur</button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
