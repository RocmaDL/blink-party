import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  ID_COMPTE_JUSTE,
  type MessageCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import type { ModuleReponseMiniJeu } from "./registre.js";

function estVueTelephone(
  vue: unknown,
): vue is VueTelephoneCompteJuste {
  return typeof vue === "object" && vue !== null && "etape" in vue;
}

export const compteJuste: ModuleReponseMiniJeu = {
  id: ID_COMPTE_JUSTE,
  creerMessage(vue): MessageCompteJuste | null {
    if (!estVueTelephone(vue) || vue.etape !== "saisie") return null;
    return {
      valeur:
        Math.floor(Math.random() * (COMPTE_JUSTE_MAX - COMPTE_JUSTE_MIN + 1)) +
        COMPTE_JUSTE_MIN,
    };
  },
};
