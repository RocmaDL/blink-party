"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Un QR code en SVG, noir sur blanc avec sa marge de quatre modules (DESIGN.md). Vide le temps de le dessiner. */
export function useQrSvg(texte: string): string {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let actif = true;
    QRCode.toString(texte, { type: "svg", margin: 4, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#FFFFFF" } })
      .then((resultat) => { if (actif) setSvg(resultat); })
      .catch((erreur: unknown) => console.error("Impossible de générer le QR code.", erreur));
    return () => { actif = false; };
  }, [texte]);
  return svg;
}
