// Intégration du socle serveur : jeton de la télé, sonde /sante avec la base, reprise des salles avant l’écoute du
// port après un redémarrage (identifiants d’événements nouveaux, partie suspendue jusqu’au retour d’un humain).
import { CODE_REFUS_JETON_TELE, type EtatPrive, type EtatPublic, type Evenement } from "@blink/shared";
import { Client, type Room } from "@colyseus/sdk";
import { createServer } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { PersistanceMemoire } from "../src/persistance/memoire.js";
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

async function attendre(condition: () => boolean, message: string, maxMs = 8000): Promise<void> {
  const debut = Date.now();
  while (!condition()) {
    if (Date.now() - debut > maxMs) throw new Error(`Délai dépassé : ${message}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function demarrer(persistance: PersistanceMemoire): Promise<{ jeu: ServeurJeu; port: number; client: Client }> {
  const port = await portLibre();
  const jeu = await demarrerServeur({
    port,
    hote: "127.0.0.1",
    persistance,
    arretPropre: false,
    horloge: new HorlogeAcceleree(25),
    optionsPartie: { botsActifs: true },
  });
  return { jeu, port, client: new Client(`ws://127.0.0.1:${port}`) };
}

interface Suivi {
  room: Room;
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  jeton: string | null;
  evenements: string[];
}

function suivre(room: Room): Suivi {
  const s: Suivi = { room, etat: null, prive: null, jeton: null, evenements: [] };
  room.onMessage("etat", (e: EtatPublic) => (s.etat = e));
  room.onMessage("prive", (p: EtatPrive) => (s.prive = p));
  room.onMessage("tele:jeton", (m: { jeton: string }) => (s.jeton = m.jeton));
  room.onMessage("evenements", (l: Evenement[]) => s.evenements.push(...l.map((e) => e.id)));
  room.onMessage("erreur", () => undefined);
  room.onMessage("miniJeu:vue", () => undefined);
  return s;
}

describe("socle serveur", () => {
  let actifs: ServeurJeu[] = [];
  afterEach(async () => {
    for (const j of actifs) await j.arreter().catch(() => undefined);
    actifs = [];
  });

  it("jeton de la télé : la créatrice le reçoit, une autre télé doit le présenter", async () => {
    const { jeu, client } = await demarrer(new PersistanceMemoire());
    actifs.push(jeu);
    const tele = suivre(await client.create("partie", { role: "tele" }));
    await attendre(() => tele.jeton !== null, "jeton reçu");
    const code = tele.room.roomId;
    await expect(client.joinById(code, { role: "tele" })).rejects.toMatchObject({ code: CODE_REFUS_JETON_TELE });
    await expect(client.joinById(code, { role: "tele", jetonTele: "faux-jeton" })).rejects.toMatchObject({ code: CODE_REFUS_JETON_TELE });
    const seconde = suivre(await client.joinById(code, { role: "tele", jetonTele: tele.jeton }));
    await attendre(() => seconde.etat !== null && seconde.jeton === tele.jeton, "seconde télé acceptée");
    // Le jeton n’apparaît jamais dans l’état public.
    expect(JSON.stringify(seconde.etat)).not.toContain(tele.jeton as string);
    await seconde.room.leave();
    await tele.room.leave();
  });

  it("/sante vérifie la base : 200 si elle répond, 503 et le détail sinon", async () => {
    const persistance = new PersistanceMemoire();
    const { jeu, port } = await demarrer(persistance);
    actifs.push(jeu);
    const ok = await fetch(`http://127.0.0.1:${port}/sante`);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ statut: "ok", base: "ok" });
    persistance.verifier = async () => {
      throw new Error("connexion refusée");
    };
    const ko = await fetch(`http://127.0.0.1:${port}/sante`);
    expect(ko.status).toBe(503);
    expect(await ko.json()).toMatchObject({ statut: "degrade", base: "ko", detail: "connexion refusée" });
  });

  it("après un redémarrage, la salle existe dès l’écoute du port, attend un humain et émet des identifiants neufs", async () => {
    const persistance = new PersistanceMemoire();
    const a = await demarrer(persistance);
    const tele = suivre(await a.client.create("partie", { role: "tele" }));
    const code = tele.room.roomId;
    const joueur = suivre(await a.client.joinById(code, { role: "joueur", appareilId: "appareil-reprise" }));
    await attendre(() => joueur.prive !== null, "joueur connecté");
    joueur.room.send("profil", { pseudo: "Reprise", astre: joueur.prive?.profilPropose?.astre, couleur: joueur.prive?.profilPropose?.couleur });
    await attendre(() => joueur.prive?.estCapitaine === true, "Capitaine");
    joueur.room.send("bot:ajouter", {});
    joueur.room.send("bot:ajouter", {});
    await attendre(() => tele.etat?.joueurs.length === 3, "deux bots");
    joueur.room.send("reglages", { introduction: false });
    joueur.room.send("lancer", {});
    await attendre(() => tele.etat?.phase === "ordre_passage", "partie lancée");
    // Le dé d’ordre n’a pas de délai : il se relance à chaque égalité.
    const relance = setInterval(() => {
      if (joueur.prive?.actionAttendue?.type === "de_ordre") joueur.room.send("action", { type: "lancer_de" });
    }, 50);
    await attendre(() => tele.evenements.length >= 2, "événements émis").finally(() => clearInterval(relance));
    const avant = new Set(tele.evenements);
    const jeton = tele.jeton;
    await a.jeu.arreter();

    // Redémarrage : la salle est recréée avant que le port n’accepte des connexions.
    const b = await demarrer(persistance);
    actifs.push(b.jeu);
    expect(b.jeu.reprises).toBe(1);
    const tele2 = suivre(await b.client.joinById(code, { role: "tele", jetonTele: jeton }));
    await attendre(() => tele2.etat !== null, "télé revenue");
    const version = tele2.etat?.version;
    await new Promise((r) => setTimeout(r, 300)); // 7,5 s de jeu à l’horloge accélérée : rien ne bouge sans humain
    expect(tele2.etat?.version).toBe(version);
    expect(tele2.evenements).toEqual([]);
    const retour = suivre(await b.client.joinById(code, { role: "joueur", appareilId: "appareil-reprise" }));
    // La partie attend peut-être justement son dé : il le lance dès qu’on le lui demande.
    const relance2 = setInterval(() => {
      const type = retour.prive?.actionAttendue?.type;
      if (type === "de_ordre" || type === "mon_tour") retour.room.send("action", { type: "lancer_de" });
    }, 50);
    await attendre(() => tele2.evenements.length > 0, "la partie repart au retour du joueur").finally(() => clearInterval(relance2));
    expect(tele2.evenements.filter((id) => avant.has(id))).toEqual([]);
    await retour.room.leave();
    await tele2.room.leave();
  });
});
