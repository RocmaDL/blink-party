// Port privé de l’outil de secours : accès, demandes absurdes, plusieurs parties, extinction sans jeton.
import { Client, type Room } from "@colyseus/sdk";
import type { EtatPrive, EtatPublic } from "@blink/shared";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PersistanceMemoire } from "../src/persistance/memoire.js";
import { creerJeton, jetonValide } from "../src/secours/acces.js";
import { lireOptionsSecours, ouvrirPortSecours } from "../src/secours/port.js";
import { demarrerServeur, type ServeurJeu } from "../src/serveur.js";
import { HorlogeAcceleree } from "./aides.js";

function portLibre(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });
}

/** Requête brute : `fetch` ne laisse pas choisir les en-têtes Host et Origin. */
function appeler(port: number, options: { jeton?: string; corps?: string; entetes?: Record<string, string>; methode?: string; chemin?: string } = {}): Promise<{ code: number; corps: Record<string, unknown>; texte: string }> {
  return new Promise((resolve, reject) => {
    const r = request(
      {
        host: "127.0.0.1",
        port,
        method: options.methode ?? "POST",
        path: options.chemin ?? "/secours",
        headers: { ...(options.jeton === undefined ? {} : { Authorization: `Bearer ${options.jeton}` }), ...options.entetes },
      },
      (res) => {
        let t = "";
        res.on("data", (m: Buffer) => (t += m.toString()));
        res.on("end", () => resolve({ code: res.statusCode ?? 0, corps: JSON.parse(t) as Record<string, unknown>, texte: t }));
      },
    );
    r.on("error", reject);
    if (options.methode && options.methode !== "POST") r.end();
    else r.end(options.corps ?? JSON.stringify({ commande: "parties" }));
  });
}

async function attendre(condition: () => boolean, message: string, maxMs = 8000): Promise<void> {
  const debut = Date.now();
  while (!condition()) {
    if (Date.now() - debut > maxMs) throw new Error(`Délai dépassé : ${message}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe("jeton", () => {
  it("n’accepte que le bon jeton, dans la bonne forme", () => {
    const attendu = "a".repeat(43);
    expect(jetonValide(`Bearer ${attendu}`, attendu)).toBe(true);
    for (const faux of [undefined, "", "Bearer", "Bearer ", `Bearer ${"a".repeat(42)}`, `Bearer ${attendu}a`, `bearer ${attendu}`, attendu, `Bearer ${attendu} `]) {
      expect(jetonValide(faux, attendu)).toBe(false);
    }
    expect(jetonValide("Bearer ", "")).toBe(false);
  });

  it("est écrit pour l’utilisateur seul, et change à chaque démarrage", () => {
    const dossier = join(mkdtempSync(join(tmpdir(), "secours-")), "neuf");
    const un = creerJeton(dossier);
    const deux = creerJeton(dossier);
    expect(un).not.toBe(deux);
    expect(un).toMatch(/^[\w-]{43}$/);
    expect(readFileSync(join(dossier, "jeton"), "utf8").trim()).toBe(deux);
    expect(statSync(join(dossier, "jeton")).mode & 0o777).toBe(0o600);
    expect(statSync(dossier).mode & 0o777).toBe(0o700);
    rmSync(dossier, { recursive: true });
  });

  it("dossier interdit en écriture : le port ne s’ouvre pas, et le jeu n’en souffre pas", async () => {
    const dossier = mkdtempSync(join(tmpdir(), "secours-"));
    chmodSync(dossier, 0o500);
    const alerte = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await ouvrirPortSecours({ port: 0, dossier }, new Map())).toBeNull();
    expect(alerte).toHaveBeenCalledWith(expect.stringContaining("outil de secours éteint"));
    alerte.mockRestore();
    chmodSync(dossier, 0o700);
    rmSync(dossier, { recursive: true });
  });

  it("reste éteint sans réglage, ou avec un port absurde", () => {
    const alerte = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(lireOptionsSecours({})).toBeNull();
    expect(lireOptionsSecours({ SECOURS_PORT: "2568" })).toBeNull();
    expect(lireOptionsSecours({ SECOURS_PORT: "abc", SECOURS_DOSSIER: "/x" })).toBeNull();
    expect(lireOptionsSecours({ SECOURS_PORT: "2568", SECOURS_DOSSIER: "/x" })).toEqual({ port: 2568, dossier: "/x" });
    alerte.mockRestore();
  });
});

describe("port de secours d’un vrai serveur", () => {
  let jeu: ServeurJeu;
  let port: number;
  let secours: number;
  let jeton: string;
  const dossier = mkdtempSync(join(tmpdir(), "secours-"));
  const journaux: string[] = [];
  const demander = (d: Record<string, unknown>) => appeler(secours, { jeton, corps: JSON.stringify(d) });

  beforeAll(async () => {
    vi.spyOn(console, "log").mockImplementation((...a) => void journaux.push(a.join(" ")));
    port = await portLibre();
    jeu = await demarrerServeur({
      port,
      hote: "127.0.0.1",
      persistance: new PersistanceMemoire(),
      arretPropre: false,
      horloge: new HorlogeAcceleree(25),
      optionsPartie: { botsActifs: false },
      secours: { port: 0, dossier },
    });
    secours = jeu.portSecours as number;
    jeton = readFileSync(join(dossier, "jeton"), "utf8").trim();
  });

  afterAll(async () => {
    await jeu.arreter();
    expect(existsSync(join(dossier, "jeton"))).toBe(false); // rien ne traîne après l’arrêt
    vi.restoreAllMocks();
    rmSync(dossier, { recursive: true });
  });

  it("refuse sans jeton, avec un mauvais jeton, depuis une page web ou sous un autre nom d’hôte, toujours de la même façon", async () => {
    const refus = [
      await appeler(secours),
      await appeler(secours, { jeton: "x".repeat(43) }),
      await appeler(secours, { jeton, entetes: { Origin: "http://localhost:3000" } }),
      await appeler(secours, { jeton, entetes: { Host: "attaquant.example:2568" } }),
      await appeler(secours, { methode: "OPTIONS" }),
      await appeler(secours, { methode: "GET", chemin: "/" }),
    ];
    for (const r of refus) expect(r).toMatchObject({ code: 401, corps: { erreur: "Accès refusé." } });
    expect((await demander({ commande: "parties" })).code).toBe(200);
  });

  it("le port public ne connaît pas l’outil de secours", async () => {
    const r = await fetch(`http://127.0.0.1:${port}/secours`, { method: "POST", headers: { Authorization: `Bearer ${jeton}` }, body: JSON.stringify({ commande: "parties" }) });
    expect(r.status).toBe(404);
  });

  it("répond proprement aux demandes absurdes", async () => {
    expect(await appeler(secours, { jeton, corps: "{pas du json" })).toMatchObject({ code: 400 });
    expect(await appeler(secours, { jeton, corps: "[1]" })).toMatchObject({ code: 400 });
    expect(await appeler(secours, { jeton, corps: "x".repeat(20_000) })).toMatchObject({ code: 413 });
    expect(await appeler(secours, { jeton, methode: "GET" })).toMatchObject({ code: 404 });
    for (const commande of ["", "supprimer", "__proto__", "constructor", "toString"]) {
      expect(await demander({ commande })).toMatchObject({ code: 422 });
    }
    expect((await demander({ commande: "voir" })).corps["erreur"]).toBe("Aucune partie n’est ouverte.");
  });

  it("dépanne une vraie partie, demande le code s’il y en a plusieurs, et ne laisse jamais voir de jeton", async () => {
    const client = new Client(`ws://127.0.0.1:${port}`);
    const vus = { etat: null as EtatPublic | null, prive: null as EtatPrive | null, erreurs: [] as string[] };
    const tele = await client.create("partie", { role: "tele" });
    let jetonTele = "";
    tele.onMessage("tele:jeton", (m: { jeton: string }) => (jetonTele = m.jeton));
    tele.onMessage("etat", (e: EtatPublic) => (vus.etat = e));
    tele.onMessage("evenements", (e: { id: string }[]) => tele.send("tele:fini", { ids: e.map((x) => x.id) }));
    tele.onMessage("miniJeu:vue", () => undefined);
    const code = tele.roomId;
    const joueurs: Room[] = [];
    const noms = ["Lou", "Louis", "Zoé"];
    for (const [i, pseudo] of noms.entries()) {
      const r = await client.joinById(code, { role: "joueur", appareilId: `appareil-secret-${i}` });
      joueurs.push(r);
      let envoye = false;
      r.onMessage("prive", (p: EtatPrive) => {
        if (i === 0) vus.prive = p;
        if (!envoye && p.profilPropose) {
          envoye = true;
          r.send("profil", { pseudo, astre: p.profilPropose.astre, couleur: p.profilPropose.couleur });
        }
        if (p.actionAttendue?.type === "de_ordre") r.send("action", { type: "lancer_de" });
      });
      r.onMessage("erreur", (e: { message: string }) => vus.erreurs.push(e.message));
      for (const t of ["etat", "evenements", "miniJeu:vue"]) r.onMessage(t, () => undefined);
      await attendre(() => (vus.etat?.joueurs.length ?? 0) === i + 1, `${pseudo} à bord`);
    }
    expect((await demander({ commande: "corriger", joueur: "Lou", pieces: 5 })).corps["erreur"]).toMatch(/n’a pas commencé/);
    joueurs[0]?.send("reglages", { introduction: false });
    joueurs[0]?.send("lancer", {});
    await attendre(() => vus.etat?.phase === "tour_joueur", "premier tour");

    // Pause : le téléphone est refusé avec une phrase claire, la télé reçoit l’état de pause.
    const pause = await demander({ commande: "pause", message: "Petite pause technique." });
    expect(pause).toMatchObject({ code: 200, corps: { resultat: { fait: true, code } } });
    await attendre(() => vus.etat?.pause?.message === "Petite pause technique.", "pause à la télé");
    joueurs[0]?.send("action", { type: "lancer_de" });
    await attendre(() => vus.erreurs.some((e) => e.includes("en pause")), "refus au téléphone");

    // « Lou » désigne Lou, pas Louis ; « Lo » désigne les deux.
    const avant = vus.etat?.joueurs[0]?.pieces as number;
    const essai = await demander({ commande: "corriger", joueur: "lou", pieces: 10, essai: true });
    expect(essai.corps["resultat"]).toMatchObject({ fait: false, avant: { pieces: avant }, apres: { pieces: avant + 10 } });
    expect(essai.corps["resultat"]).not.toHaveProperty("dossier");
    expect(vus.etat?.joueurs[0]?.pieces).toBe(avant);
    expect((await demander({ commande: "corriger", joueur: "Lo", pieces: 10 })).corps["erreur"]).toMatch(/Plusieurs joueurs/);
    expect((await demander({ commande: "corriger", joueur: "Bob", pieces: 10 })).corps["erreur"]).toMatch(/Aucun joueur/);
    for (const pieces of ["10", 1e30, 2.5, {}, [], true]) expect((await demander({ commande: "corriger", joueur: "Lou", pieces })).code).toBe(422);
    const fait = await demander({ commande: "corriger", joueur: "Lou", pieces: 10 });
    await attendre(() => vus.etat?.joueurs[0]?.pieces === avant + 10, "correction à la télé");

    // Le dossier joint aux bugs : de quoi rejouer, aucun secret d’accès, aucun identifiant d’appareil.
    expect(fait.corps["resultat"]).toHaveProperty("dossier.sauvegarde.phase");
    expect(jetonTele.length).toBeGreaterThan(10);
    for (const r of [pause, essai, fait, await demander({ commande: "voir" }), await demander({ commande: "journal", nombre: 150 }), await demander({ commande: "dossier" })]) {
      expect(r.code).toBe(200);
      for (const secret of [jeton, jetonTele, "appareil-secret"]) expect(r.texte).not.toContain(secret);
    }

    // Deux parties : la seule en cours est choisie d’elle-même ; deux en cours, il faut le code.
    const autre = await client.create("partie", { role: "tele" });
    for (const t of ["tele:jeton", "etat", "evenements"]) autre.onMessage(t, () => undefined);
    expect((await demander({ commande: "voir" })).corps["resultat"]).toMatchObject({ code });
    expect((await demander({ commande: "voir", partie: autre.roomId })).corps["resultat"]).toMatchObject({ code: autre.roomId, diagnostic: { situation: "lobby" } });
    expect((await demander({ commande: "voir", partie: "ZZZZ" })).corps["erreur"]).toMatch(/Aucune partie ne porte le code/);

    expect(await demander({ commande: "reprendre" })).toMatchObject({ code: 200 });
    await attendre(() => vus.etat?.pause === null, "reprise à la télé");
    const seul = jeu.parties.get(autre.roomId);
    if (seul) seul.s.phase = "tour_joueur";
    expect((await demander({ commande: "voir" })).corps["erreur"]).toMatch(/Plusieurs parties sont ouvertes/);
    // Reprise après un redémarrage et jamais rouverte : une vieille partie, elle ne gêne plus.
    if (seul) (seul as unknown as { repriseEnAttente: boolean }).repriseEnAttente = true;
    expect((await demander({ commande: "voir" })).corps["resultat"]).toMatchObject({ code });
    if (seul) (seul as unknown as { repriseEnAttente: boolean }).repriseEnAttente = false;
    if (seul) seul.s.phase = "lobby";
    expect(journaux.join("\n")).not.toContain(jeton);
    for (const r of [...joueurs, tele, autre]) await r.leave();
  });

  it("un autre serveur a pris la place : l’arrêt n’efface pas son jeton", async () => {
    const d = mkdtempSync(join(tmpdir(), "secours-"));
    const p = await ouvrirPortSecours({ port: 0, dossier: d }, new Map());
    writeFileSync(join(d, "jeton"), "celui-d-un-autre\n");
    await p?.arreter();
    expect(readFileSync(join(d, "jeton"), "utf8")).toBe("celui-d-un-autre\n");
    rmSync(d, { recursive: true });
  });
});
