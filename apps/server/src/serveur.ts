// Amorçage du serveur Colyseus : salle « partie », route HTTP /sante, CORS ouvert pour le réseau local,
// reprise des parties en cours.
import { NOM_SALLE } from "@blink/shared";
import { Server, WebSocketTransport, matchMaker } from "colyseus";
import { HorlogeReelle, type Horloge } from "./moteur/horloge.js";
import { graphePourPlateauId } from "./moteur/plateau.js";
import type { OptionsPartie } from "./moteur/partie.js";
import type { Persistance } from "./persistance/interface.js";
import { creerClasseSalle } from "./salle/PartieRoom.js";

/** Le strict nécessaire d’Express (les types complets ne sont pas installés) : middleware et route GET. */
interface RequeteMinimale {
  method: string;
}
interface ReponseMinimale {
  setHeader(nom: string, valeur: string): void;
  status(code: number): ReponseMinimale;
  end(): void;
  json(corps: unknown): void;
}
interface AppMinimale {
  use(fn: (req: RequeteMinimale, res: ReponseMinimale, suite: () => void) => void): void;
  get(chemin: string, fn: (req: RequeteMinimale, res: ReponseMinimale) => void | Promise<void>): void;
}

export interface OptionsServeur {
  port: number;
  hote?: string;
  persistance: Persistance;
  horloge?: Horloge;
  optionsPartie?: Partial<OptionsPartie>;
  /** Faux dans les tests : pas de gestion des signaux d’arrêt du processus. */
  arretPropre?: boolean;
}

export interface ServeurJeu {
  server: Server;
  port: number;
  /** Nombre de parties reprises depuis la base au démarrage. */
  reprises: number;
  arreter(): Promise<void>;
}

export async function demarrerServeur(options: OptionsServeur): Promise<ServeurJeu> {
  const horloge = options.horloge ?? new HorlogeReelle();
  const demarre = Date.now();
  const server = new Server({
    transport: new WebSocketTransport(),
    gracefullyShutdown: options.arretPropre ?? true,
    greet: false,
    express: (appExpress) => {
      const app = appExpress as unknown as AppMinimale;
      // CORS ouvert : la télé et les téléphones viennent de l’adresse IP locale du PC, quelle qu’elle soit.
      app.use((req, res, next) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        if (req.method === "OPTIONS") {
          res.status(204).end();
          return;
        }
        next();
      });
      app.get("/sante", async (_req, res) => {
        const salles = await matchMaker.query({ name: NOM_SALLE });
        res.json({ statut: "ok", parties: salles.length, enMarcheDepuisMs: Date.now() - demarre });
      });
    },
  });
  server.define(NOM_SALLE, creerClasseSalle({ persistance: options.persistance, horloge, ...(options.optionsPartie ? { optionsPartie: options.optionsPartie } : {}) }));
  await server.listen(options.port, options.hote);

  // Reprise des parties en cours (US-41) : chaque partie recommence au début de sa phase.
  let reprises = 0;
  try {
    for (const etat of await options.persistance.chargerPartiesEnCours()) {
      if (!graphePourPlateauId(etat.plateauId)) {
        console.error(`[reprise] partie ${etat.code} ignorée : plateau absent ou inconnu (${etat.plateauId ?? "non renseigné"})`);
        continue;
      }
      try {
        await matchMaker.createRoom(NOM_SALLE, { restaurer: etat });
        reprises += 1;
      } catch (e) {
        console.error(`[reprise] partie ${etat.code} impossible à reprendre :`, e);
      }
    }
  } catch (e) {
    console.error("[reprise] lecture des parties en cours impossible :", e);
  }

  return {
    server,
    port: options.port,
    reprises,
    arreter: async () => {
      await server.gracefullyShutdown(false);
    },
  };
}
