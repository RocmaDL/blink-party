// Point d’entrée du serveur de jeu. Variables d’environnement : PORT (2567), HOST_LAN_IP (affichage),
// DATABASE_URL (PostgreSQL ; sans elle, persistance en mémoire), SECOURS_PORT et SECOURS_DOSSIER (outil de secours, éteint
// sans elles : voir outils/secours).
import { PORT_SERVEUR } from "@blink/shared";
import { creerPersistance } from "./persistance/index.js";
import { lireOptionsSecours } from "./secours/port.js";
import { demarrerServeur } from "./serveur.js";

const port = Number(process.env["PORT"] ?? PORT_SERVEUR);
const ipLocale = process.env["HOST_LAN_IP"];
const urlBase = process.env["DATABASE_URL"];

const persistance = await creerPersistance(urlBase);
const secours = lireOptionsSecours(process.env);
const jeu = await demarrerServeur({ port, persistance, telechargerImages: fetch, ...(secours ? { secours } : {}) });

const adresse = ipLocale ?? "localhost";
console.log(`[serveur] Blink Party écoute sur le port ${jeu.port} (ws://${adresse}:${jeu.port}, santé : http://${adresse}:${jeu.port}/sante)`);
console.log(`[serveur] Base : ${urlBase ? "PostgreSQL" : "mémoire (DATABASE_URL absente)"}, parties reprises : ${jeu.reprises}`);
if (jeu.portSecours !== null) console.log(`[serveur] Outil de secours prêt sur le port ${jeu.portSecours}, pour ce PC seulement.`);
// SIGTERM et SIGINT : l’arrêt propre de Colyseus (instantanés, fermeture des salles, puis de la persistance via
// `server.onShutdown`, voir serveur.ts). Aucun second gestionnaire ici : il entrerait en concurrence avec lui.
