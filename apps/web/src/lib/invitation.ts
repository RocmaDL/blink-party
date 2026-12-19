// Invitation à rejoindre la partie : lien, texte partagé et liens WhatsApp / SMS. Fonction pure, sans accès au navigateur.

export interface Invitation {
  /** Adresse de la page « rejoindre » : `<origine>/j/<code>`. */
  lien: string;
  titre: string;
  /** Texte complet, lien compris, tel qu’il est envoyé. */
  texte: string;
  whatsapp: string;
  sms: string;
}

const TITRE = "Blink Party";

/** Construit l’invitation d’une partie. `origine` est l’adresse du site utilisée par le téléphone, sans barre finale. */
export function construireInvitation(origine: string, code: string): Invitation {
  const codeNet = code.trim().toUpperCase();
  const lien = `${origine.replace(/\/+$/, "")}/j/${encodeURIComponent(codeNet)}`;
  const texte = `Rejoins ma partie de Blink Party ! Code ${codeNet}, sur le même Wi-Fi que la télé : ${lien}`;
  const encode = encodeURIComponent(texte);
  return {
    lien,
    titre: TITRE,
    texte,
    whatsapp: `https://wa.me/?text=${encode}`,
    sms: `sms:?&body=${encode}`,
  };
}

/** Le téléphone sait-il ouvrir sa propre feuille de partage ? Absent en HTTP sur le réseau local. */
export function peutPartager(nav: { share?: unknown } | undefined): boolean {
  return !!nav && typeof nav.share === "function";
}
