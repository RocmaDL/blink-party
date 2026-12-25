// Port privé de l’outil de secours, séparé du port du jeu et publié sur ce PC seulement (127.0.0.1). Il ne s’ouvre que si
// SECOURS_PORT et SECOURS_DOSSIER sont donnés et si le jeton a pu être écrit. Une panne ici ne touche jamais la partie.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { ErreurJeu } from "../moteur/erreurs.js";
import type { Partie } from "../moteur/partie.js";
import { creerJeton, jetonValide, oublierJeton } from "./acces.js";
import { ErreurDemande, executerCommande } from "./api.js";
import { CaptureErreurs } from "./erreurs.js";

const CORPS_MAX = 16 * 1024;
const HOTES = new Set(["127.0.0.1", "localhost", "[::1]"]);

export interface OptionsSecours {
  port: number;
  /** Dossier où écrire le jeton. */
  dossier: string;
  /** Adresse d’écoute : 127.0.0.1, sauf dans un conteneur (0.0.0.0, port publié sur 127.0.0.1 du PC). */
  hote?: string;
}

export interface PortSecours {
  port: number;
  arreter(): Promise<void>;
}

/** Lit SECOURS_PORT, SECOURS_DOSSIER et SECOURS_HOTE. Null : outil de secours éteint. */
export function lireOptionsSecours(env: Record<string, string | undefined>): OptionsSecours | null {
  const port = Number(env["SECOURS_PORT"]);
  const dossier = env["SECOURS_DOSSIER"]?.trim();
  if (!env["SECOURS_PORT"]?.trim() || !dossier) return null;
  if (!Number.isInteger(port) || port < 0 || port > 65_535) {
    console.warn("[secours] SECOURS_PORT n’est pas un numéro de port : outil de secours éteint.");
    return null;
  }
  const hote = env["SECOURS_HOTE"]?.trim();
  return { port, dossier, ...(hote ? { hote } : {}) };
}

/** Ouvre le port. En cas d’échec, l’outil reste éteint, la raison va au journal et le jeu démarre quand même. */
export async function ouvrirPortSecours(options: OptionsSecours, parties: ReadonlyMap<string, Partie>): Promise<PortSecours | null> {
  let jeton: string;
  try {
    jeton = creerJeton(options.dossier);
  } catch (e) {
    console.warn(`[secours] jeton impossible à écrire (${e instanceof Error ? e.message : String(e)}) : outil de secours éteint.`);
    return null;
  }
  const erreurs = new CaptureErreurs();
  const serveur = createServer((req, res) => void traiter(req, res, jeton, { parties, erreurs: erreurs.dernieres }));
  serveur.requestTimeout = 10_000;
  try {
    await ecouter(serveur, options.port, options.hote ?? "127.0.0.1");
  } catch (e) {
    erreurs.arreter();
    oublierJeton(options.dossier, jeton);
    console.warn(`[secours] port ${options.port} impossible à ouvrir (${e instanceof Error ? e.message : String(e)}) : outil de secours éteint.`);
    return null;
  }
  // Après l’ouverture, une erreur du port ne doit pas arrêter le processus du jeu.
  serveur.on("error", (e) => console.warn("[secours] erreur du port :", e));
  const adresse = serveur.address();
  return {
    port: typeof adresse === "object" && adresse ? adresse.port : options.port,
    arreter: async () => {
      erreurs.arreter();
      oublierJeton(options.dossier, jeton);
      serveur.closeAllConnections();
      await new Promise<void>((fini) => serveur.close(() => fini()));
    },
  };
}

function ecouter(serveur: Server, port: number, hote: string): Promise<void> {
  return new Promise((resolve, reject) => {
    serveur.once("error", reject);
    serveur.listen(port, hote, () => {
      serveur.off("error", reject);
      resolve();
    });
  });
}

function repondre(res: ServerResponse, code: number, corps: unknown): void {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(corps));
}

/** Le nom d’hôte, sans le port : un site web qui aurait détourné son nom vers 127.0.0.1 ne passe pas. */
function hoteLocal(hote: string | undefined): boolean {
  return HOTES.has((hote ?? "").replace(/:\d+$/, "").toLowerCase());
}

async function traiter(req: IncomingMessage, res: ServerResponse, jeton: string, contexte: Parameters<typeof executerCommande>[0]): Promise<void> {
  try {
    // Une page web envoie toujours une origine : ce port n’est pas pour un navigateur.
    if (req.headers.origin !== undefined || !hoteLocal(req.headers.host) || !jetonValide(req.headers.authorization, jeton)) {
      req.resume();
      return repondre(res, 401, { erreur: "Accès refusé." });
    }
    if (req.method !== "POST" || req.url !== "/secours") {
      req.resume();
      return repondre(res, 404, { erreur: "Adresse inconnue." });
    }
    const corps = await lireCorps(req);
    if (corps === null) return repondre(res, 413, { erreur: "Demande trop longue." });
    let demande: unknown;
    try {
      demande = JSON.parse(corps);
    } catch {
      return repondre(res, 400, { erreur: "Demande illisible." });
    }
    if (typeof demande !== "object" || demande === null || Array.isArray(demande)) return repondre(res, 400, { erreur: "Demande illisible." });
    return repondre(res, 200, { resultat: executerCommande(contexte, demande as Record<string, unknown>) });
  } catch (e) {
    // Refus attendu : la phrase est écrite pour être lue telle quelle.
    if (e instanceof ErreurDemande || e instanceof ErreurJeu) return repondre(res, 422, { erreur: e.message });
    console.error("[secours] commande en échec :", e);
    if (!res.headersSent) return repondre(res, 500, { erreur: "Le serveur du jeu a rencontré une erreur sur cette commande. Regarde le journal." });
    res.end();
  }
}

async function lireCorps(req: IncomingMessage): Promise<string | null> {
  const morceaux: Buffer[] = [];
  let taille = 0;
  for await (const m of req) {
    taille += (m as Buffer).length;
    // Au-delà, on lit sans rien garder : couper ici fermerait la connexion avant la réponse.
    if (taille <= CORPS_MAX) morceaux.push(m as Buffer);
  }
  return taille > CORPS_MAX ? null : Buffer.concat(morceaux).toString("utf8");
}
