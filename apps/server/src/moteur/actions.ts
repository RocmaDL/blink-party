// Validation et aiguillage des actions des joueurs (message « action »).
import { OBJETS, SELECTIONS_MAX, type ActionJoueur, type IdObjet, type SelectionPari } from "@blink/shared";
import { repondreAttraction } from "./attraction-moteur.js";
import { lancerDeDuel, participeAuDuel } from "./duel-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { repondreEvenement } from "./evenements-moteur.js";
import { repondreBlink, repondreHalte } from "./halte-moteur.js";
import { utiliserObjet } from "./objets-moteur.js";
import { lancerDeOrdre } from "./ordre-passage.js";
import { annulerPariAvance, parierAvance } from "./paris-avance-moteur.js";
import { estChoixPari, parier, passerPari } from "./paris-moteur.js";
import type { Partie } from "./partie.js";
import { choisirObjetGratuit, jeterObjet, refuserObjetGratuit } from "./recompenses.js";
import { choisirRoute } from "./route-moteur.js";
import { acheterStation, fermerStationJoueur, regarderStation } from "./station-moteur.js";
import { lancerDeTour, verifierAttenteParis } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

const INVALIDE = "Action non reconnue.";

function estObjet(v: unknown): v is IdObjet {
  return typeof v === "string" && (OBJETS as readonly string[]).includes(v);
}

function selectionPari(v: unknown): SelectionPari {
  const s = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
  const { tour, joueurId, choix } = s;
  if (!Number.isInteger(tour) || typeof joueurId !== "string" || !estChoixPari(choix)) throw new ErreurJeu("message_invalide", INVALIDE);
  return { tour: tour as number, joueurId, choix };
}

/** Vérifie la forme d’un message `action` reçu du réseau. Lève ErreurJeu (message_invalide) sinon. */
export function parserAction(brut: unknown): ActionJoueur {
  if (typeof brut !== "object" || brut === null) throw new ErreurJeu("message_invalide", INVALIDE);
  const a = brut as Record<string, unknown>;
  switch (a["type"]) {
    case "lancer_de":
    case "station_fermer":
    case "passer_pari":
      return { type: a["type"] };
    case "parier":
      if (!estChoixPari(a["choix"]) || typeof a["mise"] !== "number" || !Number.isFinite(a["mise"])) throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "parier", choix: a["choix"], mise: a["mise"] };
    case "parier_avance": {
      const brutes = a["selections"];
      if (!Array.isArray(brutes) || brutes.length > SELECTIONS_MAX || typeof a["mise"] !== "number" || !Number.isFinite(a["mise"])) throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "parier_avance", selections: brutes.map(selectionPari), mise: a["mise"] };
    }
    case "annuler_pari_avance":
      if (typeof a["id"] !== "string" || a["id"].length > 40) throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "annuler_pari_avance", id: a["id"] };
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
    case "refuser_objet_gratuit":
      return { type: "refuser_objet_gratuit" };
    case "repondre_evenement":
      if (typeof a["option"] !== "string" || a["option"].length > 40) throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "repondre_evenement", option: a["option"] };
    case "choisir_attraction":
      if (typeof a["option"] !== "string" || a["option"].length > 80) throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "choisir_attraction", option: a["option"] };
    case "repondre_blink":
      if (typeof a["acheter"] !== "boolean") throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "repondre_blink", acheter: a["acheter"] };
    case "repondre_halte":
      if (typeof a["entrer"] !== "boolean") throw new ErreurJeu("message_invalide", INVALIDE);
      return { type: "repondre_halte", entrer: a["entrer"] };
    case "station_regarder":
      if (a["objet"] !== null && !estObjet(a["objet"])) throw new ErreurJeu("message_invalide", "Cet objet n’existe pas.");
      return { type: "station_regarder", objet: a["objet"] };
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
    throw new ErreurJeu("spectateur", "Tu regardes ce tour : tu pourras jouer au tour suivant.");
  }
  switch (action.type) {
    case "lancer_de":
      if (p.s.phase === "ordre_passage") return lancerDeOrdre(p, j);
      return participeAuDuel(p, j.id) ? lancerDeDuel(p, j) : lancerDeTour(p, j);
    case "utiliser_objet":
      return utiliserObjet(p, j, action);
    case "choisir_route":
      return choisirRoute(p, j, action.direction);
    case "choisir_attraction":
      return repondreAttraction(p, j, action.option);
    case "repondre_blink":
      return repondreBlink(p, j, action.acheter);
    case "repondre_halte":
      return repondreHalte(p, j, action.entrer);
    case "station_regarder":
      return regarderStation(p, j, action.objet);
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
    case "repondre_evenement":
      return repondreEvenement(p, j, action.option);
    case "parier":
      parier(p, j, action.choix, action.mise);
      return verifierAttenteParis(p);
    case "passer_pari":
      passerPari(p, j);
      return verifierAttenteParis(p);
    case "parier_avance":
      parierAvance(p, j, action.selections, action.mise);
      return verifierAttenteParis(p); // un ticket simple sur le dé en cours vaut réponse
    case "annuler_pari_avance":
      return annulerPariAvance(p, j, action.id);
  }
}
