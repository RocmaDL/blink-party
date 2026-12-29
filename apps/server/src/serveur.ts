// Amorçage du serveur Colyseus : salle « partie », routes HTTP /sante et /souvenirs, CORS ouvert pour le réseau local,
// reprise des parties en cours (avant d’accepter les connexions), fermeture de la persistance à l’arrêt.
import { randomUUID } from "node:crypto";
import { NOM_SALLE } from "@blink/shared";
import { Server, WebSocketTransport, matchMaker } from "colyseus";
import { HorlogeReelle, type Horloge } from "./moteur/horloge.js";
import { graphePourPlateauId } from "./moteur/plateau.js";
import type { OptionsPartie, Partie } from "./moteur/partie.js";
import type { EtatMoteur } from "./moteur/types.js";
import type { Persistance } from "./persistance/interface.js";
import { creerClasseSalle } from "./salle/PartieRoom.js";
import { ouvrirPortSecours, type OptionsSecours, type PortSecours } from "./secours/port.js";
import { ImagesFond, type Telecharger } from "./souvenirs/images.js";
import { repondreAlbum, repondreImage, type ReponseSouvenirs, type RequeteSouvenirs } from "./souvenirs/routes.js";

/** Le strict nécessaire d’Express (les types complets ne sont pas installés) : middleware et route GET. */
interface RequeteMinimale extends RequeteSouvenirs {
  method: string;
}
interface AppMinimale {
  use(fn: (req: RequeteMinimale, res: ReponseSouvenirs, suite: () => void) => void): void;
  get(chemin: string, fn: (req: RequeteMinimale, res: ReponseSouvenirs) => void | Promise<void>): void;
}

export interface OptionsServeur {
  port: number;
  hote?: string;
  persistance: Persistance;
  horloge?: Horloge;
  optionsPartie?: Partial<OptionsPartie>;
  /** Port privé de l’outil de secours (src/secours/port.ts) ; absent : éteint. */
  secours?: OptionsSecours;
  /** Télécharge les images de fond des mèmes (`fetch`) ; absent : aucun accès à Internet, seules les images déjà gardées servent. */
  telechargerImages?: Telecharger;
  /** Faux dans les tests : pas de gestion des signaux d’arrêt du processus. */
  arretPropre?: boolean;
}

export interface ServeurJeu {
  server: Server;
  port: number;
  /** Nombre de parties reprises depuis la base au démarrage. */
  reprises: number;
  /** Port de l’outil de secours, ou null s’il est éteint. */
  portSecours: number | null;
  /** Parties ouvertes, par code. */
  parties: ReadonlyMap<string, Partie>;
  arreter(): Promise<void>;
}

export async function demarrerServeur(options: OptionsServeur): Promise<ServeurJeu> {
  const horloge = options.horloge ?? new HorlogeReelle();
  const demarre = Date.now();
  const parties = new Map<string, Partie>();
  const images = new ImagesFond(options.persistance, options.telechargerImages ?? null);
  let secours: PortSecours | null = null;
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
        const commun = { parties: salles.length, enMarcheDepuisMs: Date.now() - demarre };
        try {
          await verifierBase(options.persistance);
          res.json({ statut: "ok", base: "ok", ...commun });
        } catch (e) {
          // La partie continue sans base (la persistance attrape ses erreurs) ; la sonde, elle, signale le problème.
          res.status(503).json({ statut: "degrade", base: "ko", detail: e instanceof Error ? e.message : String(e), ...commun });
        }
      });
      app.get("/souvenirs/image/:id", (req, res) => repondreImage(images, req, res));
      app.get("/souvenirs/:jeton", (req, res) => repondreAlbum(options.persistance, req, res));
    },
  });
  const aReprendre = new Map<string, EtatMoteur>();
  server.define(NOM_SALLE, creerClasseSalle({ persistance: options.persistance, horloge, parties, images, aReprendre, ...(options.optionsPartie ? { optionsPartie: options.optionsPartie } : {}) }));
  // Arrêt propre (SIGTERM, SIGINT, ou `arreter`) : Colyseus enregistre les instantanés (onBeforeShutdown des salles),
  // ferme les salles (onDispose attend leurs écritures), puis la persistance est fermée en dernier.
  server.onShutdown(async () => {
    await secours?.arreter().catch((e) => console.error("[secours] fermeture :", e));
    await options.persistance.fermer().catch((e) => console.error("[persistance] fermeture :", e));
  });

  // Reprise des parties en cours (US-41), AVANT d’écouter le port : un client qui revient trouve sa salle dès que le
  // serveur accepte les connexions (sinon « salle introuvable » pendant la reprise). Le matchmaker est prêt
  // (`onReady`) avant `listen` ; les salles sont créées sur ce processus.
  await matchMaker.onReady;
  const reprises = await reprendreParties(options.persistance, aReprendre);
  await server.listen(options.port, options.hote);
  if (options.secours) secours = await ouvrirPortSecours(options.secours, parties);

  return {
    server,
    port: options.port,
    reprises,
    portSecours: secours?.port ?? null,
    parties,
    arreter: async () => {
      await server.gracefullyShutdown(false);
    },
  };
}

/** SELECT 1 (ou équivalent) borné à 2 s : la sonde ne reste jamais pendue sur une base qui ne répond pas. */
async function verifierBase(persistance: Persistance): Promise<void> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<never>((_, rejeter) => {
    minuteur = setTimeout(() => rejeter(new Error("La base ne répond pas (2 s).")), 2000);
  });
  try {
    await Promise.race([persistance.verifier(), delai]);
  } finally {
    clearTimeout(minuteur);
  }
}

/** Recrée les salles des parties en cours : chaque partie recommence au début de sa phase. */
async function reprendreParties(persistance: Persistance, aReprendre: Map<string, EtatMoteur>): Promise<number> {
  let reprises = 0;
  try {
    for (const etat of await persistance.chargerPartiesEnCours()) {
      if (!graphePourPlateauId(etat.plateauId)) {
        console.error(`[reprise] partie ${etat.code} ignorée : plateau absent ou inconnu (${etat.plateauId ?? "non renseigné"})`);
        continue;
      }
      try {
        const reprise = randomUUID();
        aReprendre.set(reprise, etat);
        await matchMaker.createRoom(NOM_SALLE, { reprise });
        reprises += 1;
      } catch (e) {
        console.error(`[reprise] partie ${etat.code} impossible à reprendre :`, e);
      }
    }
  } catch (e) {
    console.error("[reprise] lecture des parties en cours impossible :", e);
  }
  return reprises;
}
