"use client";

import { useState } from "react";
import { Bouton, Feuille } from "../composants";
import { construireInvitation, type Invitation } from "../lib/invitation";
import { useQrSvg } from "../lib/use-qr";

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

/** À poser dans `<Presence>`. */
export function FeuilleInvitation({ code, fermer }: { code: string; fermer: () => void }) {
  const invitation = construireInvitation(window.location.origin, code);
  const qr = useQrSvg(invitation.lien);
  const [copie, setCopie] = useState<boolean | null>(null);

  return (
    <Feuille titre="Inviter quelqu’un" fermer={fermer}>
      <div className="invitation__qr" role="img" aria-label={`QR code pour rejoindre la partie ${code}`} dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="invitation__adresse">{invitation.lien.replace(/^https?:\/\/|\/[^/]*$/g, "")}</p>
      <p className="invitation__code" aria-label={`Code ${code.split("").join(" ")}`}>{code}</p>
      <div className="invitation__actions">
        <a className="bp-bouton bp-bouton--secondaire bp-bouton--compact" href={invitation.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="bp-bouton bp-bouton--secondaire bp-bouton--compact" href={invitation.sms}>SMS</a>
        <Bouton variante="secondaire" taille="compact" onClick={() => void copierTexte(invitation.lien).then(setCopie)}>{copie ? <span className="bp-chiffre">Copié</span> : "Copier"}</Bouton>
      </div>
      <p role="status">{copie === false ? "Copie impossible\u00A0: recopie l’adresse ci-dessus." : <>{copie && <span className="sr-only">Lien copié. </span>}Il faut être sur le même Wi-Fi que la télé.</>}</p>
      <Bouton large variante="secondaire" taille="moyen" data-focus-initial onClick={fermer}>Fermer</Bouton>
    </Feuille>
  );
}
