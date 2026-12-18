// Validation et aiguillage des actions des joueurs (message « action »).
import { OBJETS, type ActionJoueur, type IdObjet } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import { utiliserObjet } from "./objets-moteur.js";
import { lancerDeOrdre } from "./ordre-passage.js";
import type { Partie } from "./partie.js";
import { choisirObjetGratuit, jeterObjet, refuserObjetGratuit } from "./recompenses.js";
import { choisirRoute } from "./route-moteur.js";
import { acheterStation, fermerStationJoueur } from "./station-moteur.js";
import { lancerDeTour, repondreBlink } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

const INVALIDE = "Action non reconnue.";

function estObjet(v: unknown): v is IdObjet {
  return typeof v === "string" && (OBJETS as readonly string[]).includes(v);
}

/** Vérifie la forme d’un message `action` reçu du réseau. Lève ErreurJeu (message_invalide) sinon. */
export function parserAction(brut: unknown): ActionJoueur {
  if (typeof brut !== "object" || brut === null) throw new ErreurJeu("message_invalide", INVALIDE);
  const a = brut as Record<string, unknown>;
  switch (a["type"]) {
    case "lancer_de":
    case "station_fermer":
      return { type: a["type"] };
    case "utiliser_objet": {
      if (!estObjet(a["objet"])) throw new ErreurJeu("message_invalide", "Cet objet n’existe pas.");
      if (a["cible"] !== undefined && typeof a["cible"] !== "string") throw new ErreurJeu("message_invalide", INVALIDE);
      if (a["valeur"] !== undefined && (typeof a["valeur"] !== "number" || !Number.isFinite(a["valeur"]))) {
        throw new ErreurJeu("message_invalide", INVALIDE);
      }
      return {
        type: "utiliser_objet",
        objet: a["objet"],
        ...(typeof a["cible"] === "string" ? { cible: a["cible"] } : {}),
        ...(typeof a["valeur"] === "number" ? { valeur: a["valeur"] } : {}),
      };
    }
    case "choisir_route":
      if (typeof a["direction"] !== "string") throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "choisir_route", direction: a["direction"] };
    case "acheter_blink":
      if (typeof a["accepte"] !== "boolean") throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "acheter_blink", accepte: a["accepte"] };
    case "refuser_objet_gratuit":
      return { type: "refuser_objet_gratuit" };
    case "station_acheter":
    case "jeter_objet": {
      if (!estObjet(a["objet"])) throw new ErreurJeu("message_invalide", "Cet objet n’existe pas.");
      return { type: a["type"], objet: a["objet"] };
    }
    case "choisir_objet_gratuit": {
      if (!estObjet(a["objet"])) throw new ErreurJeu("message_invalide", "Cet objet n’existe pas.");
      if (a["jeter"] !== undefined && !estObjet(a["jeter"])) throw new ErreurJeu("message_invalide", "Cet objet n’existe pas.");
      return { type: "choisir_objet_gratuit", objet: a["objet"], ...(a["jeter"] !== undefined ? { jeter: a["jeter"] } : {}) };
    }
    default:
      throw new ErreurJeu("message_invalide", INVALIDE);
  }
}

export function executerAction(p: Partie, j: JoueurEtat, action: ActionJoueur): void {
  if (p.s.phase === "lobby") throw new ErreurJeu("hors_phase", "La partie n’a pas encore commencé.");
  if (j.retire || !p.estActif(j)) {
    throw new ErreurJeu("spectateur", "Tu regardes ce tour : tu pourras jouer au tour suivant.");
  }
  switch (action.type) {
    case "lancer_de":
      return p.s.phase === "ordre_passage" ? lancerDeOrdre(p, j) : lancerDeTour(p, j);
    case "utiliser_objet":
      return utiliserObjet(p, j, action);
    case "choisir_route":
      return choisirRoute(p, j, action.direction);
    case "acheter_blink":
      return repondreBlink(p, j, action.accepte);
    case "station_acheter":
      return acheterStation(p, j, action.objet);
    case "station_fermer":
      return fermerStationJoueur(p, j);
    case "choisir_objet_gratuit":
      return choisirObjetGratuit(p, j, action.objet, action.jeter);
    case "jeter_objet":
      return jeterObjet(p, j, action.objet);
    case "refuser_objet_gratuit":
      return refuserObjetGratuit(p, j);
  }
}
