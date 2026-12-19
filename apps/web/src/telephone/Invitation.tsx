"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { construireInvitation, type Invitation } from "../lib/invitation";
import { Dialogue } from "./Ecrans";

function useQrSvg(texte: string): string {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let actif = true;
    QRCode.toString(texte, { type: "svg", margin: 4, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#FFFFFF" } })
      .then((resultat) => { if (actif) setSvg(resultat); })
      .catch((erreur: unknown) => console.error("Impossible de générer le QR code d’invitation.", erreur));
    return () => { actif = false; };
  }, [texte]);
  return svg;
}

/** Copie sans l’API du presse-papiers (absente en HTTP sur le réseau local) : champ texte et `execCommand`. */
function copierRepli(texte: string): boolean {
  const champ = document.createElement("textarea");
  champ.value = texte;
  champ.setAttribute("readonly", "");
  champ.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
  document.body.appendChild(champ);
  champ.select();
  champ.setSelectionRange(0, texte.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  champ.remove();
  return ok;
}

export async function copierTexte(texte: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texte);
      return true;
    }
  } catch {
    /* On retombe sur la méthode du champ texte. */
  }
  return copierRepli(texte);
}

/** Ouvre le partage natif s’il existe. Renvoie faux quand il faut afficher la feuille. */
export async function partagerNatif(invitation: Invitation): Promise<boolean> {
  if (typeof navigator.share !== "function") return false;
  try {
    await navigator.share({ title: invitation.titre, text: invitation.texte, url: invitation.lien });
  } catch (e) {
    // Fermer la feuille native (AbortError) n’est pas une panne : on ne bascule pas sur la nôtre.
    if ((e as { name?: string })?.name !== "AbortError") return false;
  }
  return true;
}

export function FeuilleInvitation({ code, fermer }: { code: string; fermer: () => void }) {
  const invitation = construireInvitation(window.location.origin, code);
  const qr = useQrSvg(invitation.lien);
  const [message, setMessage] = useState("");

  const copier = async () => {
    setMessage((await copierTexte(invitation.lien)) ? "Lien copié" : "Copie impossible\u00A0: recopie l’adresse ci-dessus");
  };

  return (
    <Dialogue titreId="invitation-titre" classe="invitation" fermer={fermer} enfants={
      <>
        <h2 id="invitation-titre">Inviter quelqu’un</h2>
        <div className="invitation__qr" role="img" aria-label={`QR code pour rejoindre la partie ${code}`} dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="invitation__adresse">{invitation.lien.replace(/^https?:\/\//, "")}</p>
        <p className="invitation__code" aria-label={`Code ${code.split("").join(" ")}`}>{code}</p>
        <div className="invitation__actions">
          <a className="bp-bouton bp-bouton--ghost bp-bouton--moyen" href={invitation.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="bp-bouton bp-bouton--ghost bp-bouton--moyen" href={invitation.sms}>SMS</a>
          <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" onClick={copier}>Copier le lien</button>
        </div>
        <p className="lobby-sous-titre" role="status">{message || "Il faut être sur le même Wi-Fi que la télé."}</p>
        <button type="button" className="bp-bouton bp-bouton--large" data-focus-initial onClick={fermer}>Fermer</button>
      </>
    } />
  );
}
