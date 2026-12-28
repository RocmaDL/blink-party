// L’outil vu par un vrai client MCP, lancé comme le fait Claude Code (processus à part, entrée et sortie standard).
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { demarrerFauxJeu, dossier, JETON, type FauxJeu } from "./faux-jeu.ts";

const SERVEUR = resolve(import.meta.dirname, "../src/serveur.ts");
let jeu: FauxJeu;
let client: Client;
let bugs: string;

const OUTILS = [
  "annuler_correction", "confier_a_un_bot", "corriger_joueur", "corriger_plateau", "deplacer_blink", "lister_bugs", "lister_sauvegardes", "message_tele",
  "mettre_en_pause", "noter_bug", "passer_etape", "rendre_au_joueur", "reprendre", "revenir_a_une_sauvegarde", "voir_journal", "voir_partie",
];

const fiche = (pieces: number, objets: string[] = ["Ancre"]) => ({ pieces, blinks: 1, objets, case: "P12", prixProchainBlink: 30 });
const corrige = (fait: boolean) => ({ code: "ABCD", fait, effet: "Correction : Lou récupère 10 pièces.", avant: fiche(2), apres: fiche(12), joueur: "Lou", moment: "Tour 2 sur 8, tour de Lou", diagnostic: { situation: "en_pause", attend: "La reprise.", resteMs: null, alertes: [] }, ...(fait ? { dossier: dossier() } : {}) });

async function appeler(nom: string, args: Record<string, unknown> = {}): Promise<{ texte: string; erreur: boolean }> {
  const r = await client.callTool({ name: nom, arguments: args });
  const contenu = r.content as { type: string; text: string }[];
  return { texte: contenu.map((c) => c.text).join("\n"), erreur: r.isError === true };
}

before(async () => {
  jeu = await demarrerFauxJeu();
  bugs = join(mkdtempSync(join(tmpdir(), "secours-bugs-")), "bugs-a-corriger");
  client = new Client({ name: "essai", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVEUR], env: { ...(process.env as Record<string, string>), SECOURS_PORT: String(jeu.port), SECOURS_DOSSIER: jeu.dossierJeton, SECOURS_BUGS: bugs } }));
});

after(async () => {
  await client.close();
  await jeu.arreter();
});

beforeEach(() => {
  jeu.recues.length = 0;
  rmSync(bugs, { recursive: true, force: true });
  for (const c of Object.keys(jeu.reponses)) if (c !== "dossier") delete jeu.reponses[c];
});

test("les outils, leurs consignes et leurs textes tiennent dans les limites de Claude Code", async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), OUTILS);
  const consignes = client.getInstructions() ?? "";
  assert.ok(consignes.length > 500 && consignes.length < 4096, `consignes : ${consignes.length} caractères`);
  for (const nom of OUTILS) {
    const t = tools.find((x) => x.name === nom);
    assert.ok(t?.description && t.description.length < 1000, nom);
    // Tout outil qui change la partie, sauf la pause et la reprise, sait montrer sans faire.
    const proprietes = Object.keys((t.inputSchema as { properties?: object }).properties ?? {});
    const change = !t.annotations?.readOnlyHint && !["mettre_en_pause", "reprendre", "noter_bug"].includes(nom);
    assert.equal(proprietes.includes("montrer_sans_faire"), change, nom);
  }
  // Un outil cité dans les consignes existe vraiment.
  for (const [, cite] of consignes.matchAll(/« ([a-z]+(?:_[a-z]+)+) »/g)) assert.ok(OUTILS.includes(cite ?? ""), cite);
});

test("un essai ne note rien, une correction note le bug avec l’avant et l’après", async () => {
  jeu.reponses["corriger"] = corrige(false);
  const essai = await appeler("corriger_joueur", { joueur: "Lou", pieces: 10, raison: "Case bleue comptée à l’envers", montrer_sans_faire: true });
  assert.match(essai.texte, /^ESSAI, rien n’a changé/);
  assert.equal(jeu.recues[0]?.["essai"], true);
  assert.equal(existsSync(bugs), false);

  jeu.reponses["corriger"] = corrige(true);
  const fait = await appeler("corriger_joueur", { joueur: "Lou", pieces: 10, raison: "Case bleue comptée à l’envers" });
  assert.match(fait.texte, /^FAIT\. Correction : Lou récupère 10 pièces\.\nAvant : 2 pièces, 1 Blink, 1 objet, case P12\nAprès : 12 pièces/);
  assert.match(fait.texte, /EN PAUSE/);
  assert.match(fait.texte, /Noté : bug n° 1/);
  assert.doesNotMatch(fait.texte, /Ancre/); // objet secret, inutile ici
  assert.deepEqual(jeu.recues.find((r) => r.commande === "corriger" && r["essai"] === false), { commande: "corriger", joueur: "Lou", pieces: 10, essai: false });

  const fichiers = readdirSync(bugs).sort();
  assert.equal(fichiers.length, 3);
  const md = readFileSync(join(bugs, fichiers.find((f) => /^001-.*\.md$/.test(f)) as string), "utf8");
  assert.match(md, /# Bug n° 1 : Case bleue comptée à l’envers/);
  assert.match(md, /Avant : 2 pièces.*Ancre/);
  assert.match(md, /-10 pièces \(case_bleue\)/);
  const json = JSON.parse(readFileSync(join(bugs, fichiers.find((f) => f.endsWith(".json")) as string), "utf8")) as { avant: { sauvegarde: unknown }; apres: unknown };
  assert.deepEqual(json.avant.sauvegarde, { phase: "tour_joueur" });
  assert.ok(json.apres);
  assert.match(readFileSync(join(bugs, "LISTE.md"), "utf8"), /## À corriger\n\n- \[n° 1\]/);
  assert.equal(statSync(bugs).mode & 0o077, 0);
  for (const f of fichiers) assert.ok(!readFileSync(join(bugs, f), "utf8").includes(JETON));
});

test("les gestes d’un même incident se regroupent, une pause seule ne note rien", async () => {
  const simple = (effet: string) => ({ code: "ABCD", fait: true, effet, moment: "Tour 2", diagnostic: dossier().diagnostic, dossier: dossier() });
  jeu.reponses["pause"] = simple("La partie se met en pause.");
  await appeler("mettre_en_pause");
  assert.equal(existsSync(bugs), false);
  jeu.reponses["passer"] = simple("On passe à l’étape suivante.");
  await appeler("passer_etape", { raison: "Écran figé après le dé" });
  jeu.reponses["reprendre"] = simple("La partie reprend.");
  await appeler("reprendre");
  await appeler("noter_bug", { titre: "Partie figée après le dé de Lou", description: "Le dé tourne et rien ne vient." });
  const liste = await appeler("lister_bugs");
  assert.match(liste.texte, /^n° 1, .* : Partie figée après le dé de Lou \(/);
  assert.equal(liste.texte.split("\n").length, 1);
  const md = readFileSync(join(bugs, readdirSync(bugs).find((f) => /^001-.*\.md$/.test(f)) as string), "utf8");
  assert.match(md, /On passe à l’étape suivante[\s\S]*La partie reprend/);

  // Un autre bug, avec un autre titre, a son propre numéro ; le premier se marque corrigé.
  await appeler("noter_bug", { titre: "Le classement clignote", description: "À la télé, pendant les récompenses." });
  assert.match((await appeler("noter_bug", { numero: 1, corrige: true, description: "Corrigé." })).texte, /marqué corrigé/);
  assert.match((await appeler("lister_bugs")).texte, /^n° 2.*clignote/);
  assert.equal((await appeler("lister_bugs", { tous: true })).texte.split("\n").length, 2);
  assert.match(readFileSync(join(bugs, "LISTE.md"), "utf8"), /## Corrigés\n\n- \[n° 1\]/);
});

test("la Citerne et les Pousses se corrigent, l’avant et l’après se lisent", async () => {
  const diagnostic = { situation: "en_cours", attend: "Que Lou lance son dé.", resteMs: 4000, alertes: [] };
  jeu.reponses["plateau"] = { code: "ABCD", fait: true, effet: "Correction : la Citerne contient 32 pièces.", avant: { citerne: 10, pousses: [] }, apres: { citerne: 32, pousses: ["P05 : Lou"] }, moment: "Tour 2 sur 8", diagnostic, dossier: dossier() };
  const r = await appeler("corriger_plateau", { citerne: 32, raison: "Total faux" });
  assert.equal(r.erreur, false);
  assert.match(r.texte, /Avant : Citerne : 10 pièces\. Aucune Pousse\./);
  assert.match(r.texte, /Après : Citerne : 32 pièces\. Pousses : P05 : Lou\./);
  assert.equal(jeu.recues.find((x) => x.commande === "plateau")?.["citerne"], 32);
});

test("un refus du jeu arrive en français, marqué comme une erreur, sans rien noter", async () => {
  const r = await appeler("deplacer_blink", { case: "Z9", raison: "Blink disparu" });
  assert.deepEqual(r, { texte: "REFUSÉ. Demande refusée par le jeu.", erreur: true });
  assert.equal(existsSync(bugs), false);
});

test("les valeurs absurdes sont arrêtées avant d’atteindre le jeu", async () => {
  for (const args of [{ pieces: 1e9 }, { pieces: 2.5 }, { pieces: "10" }, { blinks: 9 }, { objets_ajoutes: "Ancre" }, { raison: "" }]) {
    const r = await client.callTool({ name: "corriger_joueur", arguments: { joueur: "Lou", raison: "essai", ...args } }).then((x) => x.isError === true, () => true);
    assert.equal(r, true, JSON.stringify(args));
  }
  assert.equal(jeu.recues.length, 0);
});

test("serveur du jeu éteint ou jeton périmé : la phrase dit quoi faire, et le bug se note quand même", async () => {
  const fichier = join(jeu.dossierJeton, "jeton");
  writeFileSync(fichier, "un-vieux-jeton\n");
  const perime = await appeler("voir_partie");
  assert.match(perime.texte, /vient sans doute de redémarrer/);
  assert.doesNotMatch(perime.texte, /un-vieux-jeton/);
  rmSync(fichier);
  assert.match((await appeler("voir_partie")).texte, /n’est pas lancé/);
  const note = await appeler("noter_bug", { titre: "Le serveur s’est arrêté", description: "Écran « Reconnexion… » sur la télé." });
  assert.equal(note.erreur, false);
  assert.match(note.texte, /Bug n° 1 noté[\s\S]*État de la partie non joint/);
  writeFileSync(fichier, `${JETON}\n`); // relu à chaque demande : rien à relancer
  jeu.reponses["parties"] = [{ code: "ABCD", moment: "Lobby", situation: "lobby", joueurs: ["Lou"] }, { code: "EFGH", moment: "Tour 1", situation: "en_cours", joueurs: [] }];
  assert.match((await appeler("voir_partie")).texte, /Laquelle \?\n {2}ABCD : Lobby, avec Lou\n {2}EFGH : Tour 1, avec personne/);
});

test("deux serveurs lancés : la demande va à celui qui porte la partie", async () => {
  const soiree = await demarrerFauxJeu();
  const sousDossier = join(jeu.dossierJeton, String(soiree.port));
  mkdirSync(sousDossier);
  writeFileSync(join(sousDossier, "jeton"), JETON);
  try {
    const partie = (code: string, situation: string) => ({ code, moment: "Tour 1 sur 8", situation, joueurs: ["Lou"] });
    const reussite = { code: "SOIR", fait: true, effet: "La partie se met en pause.", moment: "Tour 1 sur 8", diagnostic: dossier().diagnostic };
    jeu.reponses["parties"] = [];
    soiree.reponses["parties"] = [partie("SOIR", "en_cours")];
    jeu.reponses["pause"] = soiree.reponses["pause"] = reussite;
    assert.equal((await appeler("mettre_en_pause")).erreur, false);
    assert.equal(soiree.recues.filter((r) => r.commande === "pause").length, 1);

    // Une vieille partie que personne n’a rouverte ne gêne pas ; le code, lui, l’emporte toujours.
    jeu.reponses["parties"] = [partie("DEVV", "attend_un_retour")];
    await appeler("mettre_en_pause");
    assert.equal(soiree.recues.filter((r) => r.commande === "pause").length, 2);
    await appeler("mettre_en_pause", { partie: "devv" });
    assert.equal(jeu.recues.filter((r) => r.commande === "pause").length, 1);

    // Deux parties en jeu : rien n’est envoyé au hasard.
    jeu.reponses["parties"] = [partie("DEVV", "en_cours")];
    const doute = await appeler("mettre_en_pause");
    assert.ok(doute.erreur && doute.texte.includes("SOIR") && doute.texte.includes("DEVV"), doute.texte);

    // Un serveur éteint qui a laissé son jeton est ignoré.
    await soiree.arreter();
    assert.equal((await appeler("mettre_en_pause")).erreur, false);
    assert.equal(jeu.recues.filter((r) => r.commande === "pause").length, 2);
  } finally {
    rmSync(sousDossier, { recursive: true, force: true });
    await soiree.arreter().catch(() => undefined);
  }
});
