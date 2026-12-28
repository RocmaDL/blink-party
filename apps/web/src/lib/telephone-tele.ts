// Téléphone montré dans un coin de la télé : messages entre la page télé et l’iframe, et réglage retenu sur l’appareil.
import type { EtatPrive, EtatPublic, Evenement } from "@blink/shared";

export const MESSAGE_MIROIR = "blink:telephone";
export const MESSAGE_MIROIR_PRET = "blink:telephone-pret";

export interface MessageMiroir {
  type: typeof MESSAGE_MIROIR;
  etat: EtatPublic;
  prive: EtatPrive;
  /** Heure du serveur estimée par la télé, pour les comptes à rebours. */
  maintenant: number;
}

const CLE = "blinkparty.telephone-tele";

/** `?telephone=1` ou `0` dans l’adresse l’emporte, puis le dernier choix fait sur cet appareil ; rangé par défaut. */
export function lireTelephoneMontre(recherche: string, stockage: Pick<Storage, "getItem"> | null): boolean {
  const demande = new URLSearchParams(recherche).get("telephone");
  if (demande === "1" || demande === "0") return demande === "1";
  try {
    return stockage?.getItem(CLE) === "1";
  } catch {
    return false;
  }
}

export function retenirTelephoneMontre(montre: boolean, stockage: Pick<Storage, "setItem"> | null): void {
  try {
    stockage?.setItem(CLE, montre ? "1" : "0");
  } catch {
    /* navigation privée : le choix vaut pour cette partie */
  }
}

/**
 * L’étal de la boutique est-il encore à l’écran ? Le serveur en part avant la télé : il lui reste l’achat à jouer, puis le volet à
 * passer. Rend les événements que l’étal attend encore, `[]` quand il se referme, null quand il n’y en a pas (ou plus).
 * `file` : les événements que la télé n’a pas fini de jouer (`useSalle().evenements`).
 */
export function suivreEtal(avant: readonly string[] | null, etape: EtatPublic["etape"], file: readonly Pick<Evenement, "id">[]): readonly string[] | null {
  const aLaStation = etape === "station";
  if (!aLaStation && avant === null) return null;
  const ids = file.map((e) => e.id);
  const restants = aLaStation ? ids : avant!.filter((id) => ids.includes(id));
  return avant !== null && restants.length === avant.length && restants.every((id, i) => id === avant[i]) ? avant : restants;
}

/** Fin du dernier événement, puis l’étal qui s’efface : 0,3 s de repos (`partie.gd`), 0,74 s de volet (`station_volet.gd`), et une marge. */
export const FERMETURE_ETAL_MS = 1200;
