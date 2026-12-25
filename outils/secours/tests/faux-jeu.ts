// Faux serveur du jeu : note ce qu’il reçoit et rend ce qu’on lui a préparé.
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Dossier } from "../src/jeu.ts";

export const JETON = "jeton-d-essai-0123456789";

export const dossier = (plus: Partial<Dossier> = {}): Dossier => ({
  heure: 1_000,
  code: "ABCD",
  moment: "Tour 2 sur 8, tour de Lou",
  diagnostic: { situation: "en_cours", attend: "Que Lou lance son dé.", resteMs: 4200, alertes: [] },
  journal: [{ a: 1_000, texte: "Lou : -10 pièces (case_bleue)." }],
  erreurs: [],
  sauvegarde: { phase: "tour_joueur" },
  etat: { phase: "tour_joueur" },
  ...plus,
});

export interface FauxJeu {
  port: number;
  dossierJeton: string;
  recues: { commande: string; [cle: string]: unknown }[];
  reponses: Record<string, unknown>;
  arreter(): Promise<void>;
}

export async function demarrerFauxJeu(): Promise<FauxJeu> {
  const recues: FauxJeu["recues"] = [];
  const reponses: Record<string, unknown> = { dossier: dossier() };
  const serveur: Server = createServer((req, res) => {
    let corps = "";
    req.on("data", (m: Buffer) => (corps += m.toString()));
    req.on("end", () => {
      const refuse = req.headers.authorization !== `Bearer ${JETON}` || req.headers.origin !== undefined;
      const demande = JSON.parse(corps) as FauxJeu["recues"][number];
      if (!refuse) recues.push(demande);
      const r = reponses[demande.commande];
      const erreur = refuse ? "Accès refusé." : r === undefined ? "Demande refusée par le jeu." : null;
      res.writeHead(refuse ? 401 : erreur ? 422 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(erreur ? { erreur } : { resultat: r }));
    });
  });
  await new Promise<void>((pret) => serveur.listen(0, "127.0.0.1", pret));
  const dossierJeton = mkdtempSync(join(tmpdir(), "secours-mcp-"));
  writeFileSync(join(dossierJeton, "jeton"), `${JETON}\n`);
  return {
    port: (serveur.address() as { port: number }).port,
    dossierJeton,
    recues,
    reponses,
    arreter: () => new Promise((fini) => {
      serveur.closeAllConnections();
      serveur.close(() => fini());
    }),
  };
}
