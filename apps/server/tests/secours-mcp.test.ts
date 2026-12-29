// Outil de secours de bout en bout : vrai serveur, une télé, trois téléphones et un bot, et le serveur MCP lancé comme le
// fait Claude Code. Pause, correction, blocage provoqué puis débloqué, tour rejoué, redémarrage en pause, bug noté, podium.
// Le paquet outils/secours s’installe à part (npm ci --prefix outils/secours) : sans lui, cet essai est sauté.
import type { EtatPrive, EtatPublic, Evenement } from "@blink/shared";
import { Client, type Room } from "@colyseus/sdk";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { PersistanceMemoire } from "../src/persistance/memoire.js";
import { demarrerServeur, type ServeurJeu } from "../src/serveur.js";
import { enregistreur, HorlogeAcceleree } from "./aides.js";

const SECOURS = resolve(import.meta.dirname, "../../../outils/secours");
const CLIENT_MCP = join(SECOURS, "node_modules/@modelcontextprotocol/client/dist");

interface ClientMcp {
  connect(transport: unknown): Promise<void>;
  callTool(demande: { name: string; arguments: Record<string, unknown> }): Promise<{ content: { text: string }[]; isError?: boolean }>;
  close(): Promise<void>;
}

function portLibre(): Promise<number> {
  return new Promise((ok, ko) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
    s.on("error", ko);
  });
}

async function attendre(condition: () => boolean, message: string, maxMs = 10_000): Promise<void> {
  const debut = Date.now();
  while (!condition()) {
    if (Date.now() - debut > maxMs) throw new Error(`Délai dépassé : ${message}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Un écran branché : la télé rend compte des événements, un téléphone joue vite tant que `joue` est vrai. */
class Ecran {
  etat: EtatPublic | null = null;
  prive: EtatPrive | null = null;
  evenements: Evenement[] = [];
  erreurs: string[] = [];
  joue = true;
  room!: Room;
  private profil = false;

  constructor(readonly pseudo: string | null) {}

  brancher(room: Room): void {
    this.room = room;
    room.onMessage("tele:jeton", () => undefined);
    room.onMessage("etat", (e: EtatPublic) => (this.etat = e));
    room.onMessage("miniJeu:vue", () => undefined);
    room.onMessage("erreur", (e: { message: string }) => this.erreurs.push(e.message));
    room.onMessage("evenements", (l: Evenement[]) => {
      this.evenements.push(...l);
      if (this.pseudo === null) room.send("tele:fini", { ids: l.map((e) => e.id) });
    });
    room.onMessage("prive", (p: EtatPrive) => {
      this.prive = p;
      if (!this.profil && p.profilPropose) {
        this.profil = true;
        room.send("profil", { pseudo: this.pseudo, astre: p.profilPropose.astre, couleur: p.profilPropose.couleur });
      }
      if (this.joue) this.jouer();
    });
  }

  jouer(): void {
    const a = this.prive?.actionAttendue;
    if (a?.type === "de_ordre" || ((a?.type === "mon_tour" || a?.type === "duel") && !a.deJaLance)) this.room.send("action", { type: "lancer_de" });
    else if (a?.type === "route") this.room.send("action", { type: "choisir_route", direction: a.parDefaut });
    else if (a?.type === "blink") this.room.send("action", { type: "repondre_blink", acheter: true });
    else if (a?.type === "halte") this.room.send("action", { type: "repondre_halte", entrer: true });
    else if (a?.type === "station") this.room.send("action", { type: "station_fermer" });
    else if (a?.type === "attraction") this.room.send("action", { type: "choisir_attraction", option: "passer" });
    else if (a?.type === "evenement") this.room.send("action", { type: "repondre_evenement", option: a.options[0]?.id });
    else if (a?.type === "objet_gratuit") this.room.send("action", { type: "choisir_objet_gratuit", objet: a.propositions[0] });
  }
}

describe.skipIf(!existsSync(CLIENT_MCP))("outil de secours de bout en bout", () => {
  const dossier = mkdtempSync(join(tmpdir(), "secours-bout-"));
  const bugs = join(dossier, "bugs-a-corriger");
  const persistance = new PersistanceMemoire();
  const avant = { jeu: process.env["BLINK_MINI_JEU"], tours: process.env["BLINK_TOURS_MAX"] };
  let jeu: ServeurJeu;
  let port: number;
  let secours: number;
  let mcp: ClientMcp;

  const lancer = () =>
    demarrerServeur({ port, hote: "127.0.0.1", persistance, arretPropre: false, horloge: new HorlogeAcceleree(30), secours: { port: secours, dossier } });

  async function outil(name: string, args: Record<string, unknown> = {}, attendu: "fait" | "refus" = "fait"): Promise<string> {
    const r = await mcp.callTool({ name, arguments: args });
    const texte = r.content.map((c) => c.text).join("\n");
    expect(r.isError === true ? "refus" : "fait", `${name} : ${texte}`).toBe(attendu);
    return texte;
  }

  beforeAll(async () => {
    process.env["BLINK_MINI_JEU"] = "compte-juste";
    process.env["BLINK_TOURS_MAX"] = "2";
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    [port, secours] = [await portLibre(), await portLibre()];
    jeu = await lancer();
    const { Client: Mcp } = (await import(pathToFileURL(join(CLIENT_MCP, "index.mjs")).href)) as { Client: new (qui: object) => ClientMcp };
    const { StdioClientTransport } = (await import(pathToFileURL(join(CLIENT_MCP, "stdio.mjs")).href)) as { StdioClientTransport: new (o: object) => unknown };
    mcp = new Mcp({ name: "essai", version: "1.0.0" });
    await mcp.connect(
      new StdioClientTransport({ command: process.execPath, args: [join(SECOURS, "src/serveur.ts")], env: { ...process.env, SECOURS_PORT: String(secours), SECOURS_DOSSIER: dossier, SECOURS_BUGS: bugs } }),
    );
  });

  afterAll(async () => {
    await mcp.close();
    await jeu.arreter();
    vi.restoreAllMocks();
    for (const [cle, v] of [["BLINK_MINI_JEU", avant.jeu], ["BLINK_TOURS_MAX", avant.tours]] as const) {
      if (v === undefined) delete process.env[cle];
      else process.env[cle] = v;
    }
    rmSync(dossier, { recursive: true, force: true });
  });

  it("dépanne une partie et la mène au podium", { timeout: 180_000 }, async () => {
    const client = new Client(`ws://127.0.0.1:${port}`);
    expect(await outil("voir_partie", {}, "refus")).toContain("Aucune partie n’est ouverte");

    const tele = new Ecran(null);
    tele.brancher(await client.create("partie", { role: "tele" }));
    const code = tele.room.roomId;
    const tels = ["Lou", "Max", "Zoé"].map((p) => new Ecran(p));
    const lou = tels[0] as Ecran;
    const rejoindre = async () => {
      for (const [i, t] of tels.entries()) t.brancher(await client.joinById(code, { role: "joueur", appareilId: `appareil-${i}` }));
    };
    await rejoindre();
    await attendre(() => tele.etat?.joueurs.length === 3, "trois joueurs à bord");
    lou.room.send("bot:ajouter", {});
    lou.room.send("reglages", { introduction: false });
    lou.room.send("lancer", {});

    // Lou garde son dé en main : son premier tour attend.
    lou.joue = false;
    await attendre(() => lou.prive?.actionAttendue?.type === "de_ordre", "dé d’ordre");
    const partie = () => jeu.parties.get(code) as Partie;
    const pieces = (e: Ecran, pseudo = "Lou") => e.etat?.joueurs.find((j) => j.pseudo === pseudo)?.pieces as number;
    await attendre(() => {
      if (lou.prive?.actionAttendue?.type === "de_ordre") lou.jouer(); // et de nouveau après une égalité
      return lou.prive?.actionAttendue?.type === "mon_tour";
    }, "tour de Lou", 20_000);

    // 1. Pause : plus rien ne bouge, le téléphone est refusé avec une phrase.
    expect(await outil("mettre_en_pause", { message: "Petit souci de pièces." })).toContain("EN PAUSE");
    await attendre(() => [tele, ...tels].every((e) => e.etat?.pause?.message === "Petit souci de pièces."), "pause sur tous les écrans");
    const fige = JSON.stringify([tele.etat?.phase, tele.etat?.etape, tele.etat?.joueurActifId]);
    lou.jouer();
    await dormir(800); // vingt-quatre secondes de jeu
    expect(JSON.stringify([tele.etat?.phase, tele.etat?.etape, tele.etat?.joueurActifId])).toBe(fige);
    expect(lou.erreurs.at(-1)).toContain("en pause");

    // 2. Correction : montrée, faite, vue partout, annoncée.
    const depart = pieces(tele);
    const raison = "Lou a perdu 10 pièces à cause d’un bug";
    expect(await outil("corriger_joueur", { joueur: "Lou", pieces: 10, raison, montrer_sans_faire: true })).toContain("rien n’a changé");
    expect(pieces(tele)).toBe(depart);
    expect(await outil("corriger_joueur", { joueur: "Lou", pieces: 10, raison })).toContain("bug n° 1");
    await attendre(() => [tele, ...tels].every((e) => pieces(e) === depart + 10), "pièces rendues sur tous les écrans");
    expect(tele.etat?.annoncesSecours?.join()).toContain("Lou récupère 10 pièces");
    await outil("corriger_joueur", { joueur: "Lou", blinks: 4, pieces: -500, raison: "faute de frappe" }, "refus");
    expect(await outil("corriger_joueur", { joueur: "Lou", pieces: -199, raison: "faute de frappe" }, "refus")).toContain("n’a que");

    // 3. Reprise, puis blocage : Lou lance son dé et les minuteurs se perdent, comme le ferait un bug. (Attendre un joueur
    // n’est pas un blocage : le plateau n’a pas de délai.)
    await outil("reprendre");
    await attendre(() => tele.etat?.pause === null, "reprise à la télé");
    const p = partie();
    p.agir(lou.prive!.joueurId, { type: "lancer_de" });
    p.annulerMinuteurs();
    for (const m of p.minuteursBots) m.annuler();
    expect(await outil("voir_partie")).toContain("BLOQUÉE");
    await dormir(600);
    expect(tele.etat?.joueurActifId).toBe(lou.prive?.joueurId);
    expect(await outil("passer_etape", { raison: "La partie est figée au tour de Lou" })).toContain("On recommence");
    await attendre(() => lou.prive?.actionAttendue?.type === "mon_tour" && tele.etat?.etape === "choix", "Lou rejoue");
    expect(await outil("voir_partie")).toContain("La partie tourne");

    // 4. Lou joue, puis on revient avant son dé et on rejoue : même dé, tout le monde d’accord.
    const des = () => tele.evenements.flatMap((e) => (e.type === "de" && e.joueurId === lou.prive?.joueurId ? [e.total] : []));
    const dejaLances = des().length;
    const caseAvant = tele.etat?.joueurs.find((j) => j.pseudo === "Lou")?.position;
    lou.jouer();
    await attendre(() => des().length === dejaLances + 1, "dé de Lou");
    // Sa case peut lui poser une question (route, Blink, boutique, duel). Le plateau n’a pas de délai : Lou répond.
    await attendre(() => {
      if (lou.prive?.actionAttendue && lou.prive.actionAttendue.type !== "mon_tour") lou.jouer();
      return tele.etat?.joueurActifId !== lou.prive?.joueurId;
    }, "tour suivant", 20_000);
    await outil("mettre_en_pause");
    const ligne = (await outil("lister_sauvegardes")).split("\n").filter((l) => l.includes("tour de Lou")).at(-1) as string;
    const numero = Number(/n° (\d+)/.exec(ligne)?.[1]);
    expect(await outil("revenir_a_une_sauvegarde", { numero, raison: "Le dé de Lou a mal compté", montrer_sans_faire: true })).toContain("les mêmes que la première fois");
    await outil("revenir_a_une_sauvegarde", { numero, raison: "Le dé de Lou a mal compté" });
    await attendre(() => [tele, ...tels].every((e) => e.etat?.joueurs.find((j) => j.pseudo === "Lou")?.position === caseAvant && e.etat?.version === tele.etat?.version), "tous revenus au même état");
    expect(pieces(tele)).toBe(depart + 10); // la correction d’avant le tour est toujours là
    await outil("reprendre");
    await attendre(() => lou.prive?.actionAttendue?.type === "mon_tour" && tele.etat?.etape === "choix", "tour de Lou rejoué");
    lou.jouer();
    await attendre(() => des().length === dejaLances + 2, "dé rejoué");
    expect(des().at(-1)).toBe(des().at(-2));
    lou.joue = true;

    // 5. Un téléphone en panne : un bot joue, puis Max reprend la main.
    const max = tels[1] as Ecran;
    await outil("confier_a_un_bot", { joueur: "max" });
    await attendre(() => max.prive?.confie === true, "Max confié");
    max.room.send("action", { type: "lancer_de" });
    await attendre(() => max.erreurs.some((e) => e.includes("Un bot joue à ta place")), "refus clair pour Max");
    await outil("rendre_au_joueur", { joueur: "Max" });
    await attendre(() => max.prive?.confie === undefined, "Max a repris la main");

    // 6. Redémarrage du serveur pendant une pause : la partie revient, toujours en pause, et attend la reprise.
    await outil("mettre_en_pause");
    const moment = [tele.etat?.tour, pieces(tele)];
    await jeu.arreter();
    expect(await outil("voir_partie", {}, "refus")).toMatch(/n’est pas lancé/);
    expect(await outil("noter_bug", { titre: "Le serveur s’est arrêté", description: "Écran « Reconnexion… » à la télé." })).toContain("non joint");
    jeu = await lancer();
    tele.brancher(await client.joinById(code, { role: "tele", jetonTele: partie().s.jetonTele }));
    await rejoindre();
    expect(await outil("voir_partie")).toContain("EN PAUSE");
    await dormir(400);
    expect(tele.etat?.pause).not.toBeNull();
    expect([tele.etat?.tour, pieces(tele)]).toEqual(moment);
    await outil("reprendre");
    await attendre(() => tele.etat?.pause === null, "reprise après redémarrage");

    // 7. Jusqu’au podium, où plus rien ne se corrige.
    await attendre(() => tele.etat?.phase === "podium", "podium", 45_000);
    expect(tele.etat?.fin?.classement).toHaveLength(4);
    expect(await outil("corriger_joueur", { joueur: "Lou", pieces: 5, raison: "trop tard" }, "refus")).toContain("Blinks filants");
    expect(await outil("voir_journal", { mot: "secours", nombre: 50 })).toContain("[secours]");

    // 8. Les bugs sont notés, et la pièce jointe relance vraiment la partie dans le moteur.
    const liste = await outil("lister_bugs");
    expect(liste.split("\n").length).toBeGreaterThanOrEqual(2);
    const joint = JSON.parse(readFileSync(join(bugs, readdirSync(bugs).filter((f) => f.endsWith(".json")).sort()[0] as string), "utf8")) as { avant: { sauvegarde: EtatMoteur } };
    const { ecouteur } = enregistreur();
    const rejouee = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee(), ecouteur }, joint.avant.sauvegarde, { attendreRetourHumain: false });
    expect(rejouee.s.joueurs.map((j) => j.pseudo)).toContain("Lou");
    for (const e of [tele, ...tels]) void e.room.leave();
  });
});
