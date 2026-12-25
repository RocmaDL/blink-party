// Outil de secours de Blink Party : serveur MCP lancé par Claude Code (voir .mcp.json à la racine). Il parle au serveur du
// jeu par son port de secours, sur ce PC seulement. Rien ne s’écrit sur la sortie standard : elle porte le protocole.
import { join, resolve } from "node:path";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { CarnetBugs } from "./bugs.ts";
import { Jeu, PORT_PAR_DEFAUT } from "./jeu.ts";
import { creerServeurMcp } from "./outils.ts";

const racine = resolve(import.meta.dirname, "../../..");
const jeu = new Jeu({ dossier: process.env["SECOURS_DOSSIER"] || join(racine, ".secours"), port: Number(process.env["SECOURS_PORT"]) || PORT_PAR_DEFAUT });
const bugs = new CarnetBugs(process.env["SECOURS_BUGS"] || join(racine, "bugs-a-corriger"), racine);

serveStdio(() => creerServeurMcp({ jeu, bugs }), { onerror: (e) => console.error("[secours]", e) });
