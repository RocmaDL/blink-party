// Intégration : vrai serveur Colyseus sur un port libre, une Télé et trois joueurs connectés avec @colyseus/sdk.
import { ALPHABET_CODE, type EtatPrive, type EtatPublic, type IdJoueur } from "@blink/shared";
import { Client, type Room } from "@colyseus/sdk";
import { createServer } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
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

interface Suivi {
  room: Room;
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  nbEtats: number;
  versions: number[];
  erreurs: { code: string; message: string }[];
  vues: { miniJeuId: string; vue: unknown }[];
  /** Identifiants des événements reçus (la télé en rend compte avec `tele:fini`). */
  evenements: string[];
  /** Joueurs actifs et étapes vus dans les états reçus (tous, pas seulement le dernier). */
  actifs: Set<string>;
  etapes: Set<string>;
  /** Écrans que ce joueur a voté pour passer : films et entraînement. */
  passes: Set<string>;
}

/**
 * `fini` : la télé répond `tele:fini` pour chaque lot d’événements (sinon elle reste muette).
 * `joue` : le joueur joue son tour tout seul (dé, route par défaut, Blink, Station) à chaque état privé reçu, et passe les
 * films et l’entraînement.
 */
function suivre(room: Room, options: { fini?: boolean; joue?: boolean } = {}): Suivi {
  const suivi: Suivi = { room, etat: null, prive: null, nbEtats: 0, versions: [], erreurs: [], vues: [], evenements: [], actifs: new Set(), etapes: new Set(), passes: new Set() };
  room.onMessage("etat", (e: EtatPublic) => {
    suivi.etat = e;
    if (e.joueurActifId) suivi.actifs.add(e.joueurActifId);
    if (e.etape) suivi.etapes.add(e.etape);
    suivi.nbEtats += 1;
    suivi.versions.push(e.version);
    const vote = e.presentation ?? e.miniJeu?.entrainement;
    if (!options.joue || !vote || suivi.passes.has(vote.cle)) return;
    suivi.passes.add(vote.cle);
    room.send("passer", { cle: vote.cle });
  });
  room.onMessage("prive", (p: EtatPrive) => {
    suivi.prive = p;
    if (options.joue) repondre(room, p);
  });
  room.onMessage("erreur", (e: { code: string; message: string }) => suivi.erreurs.push(e));
  room.onMessage("miniJeu:vue", (v: { miniJeuId: string; vue: unknown }) => suivi.vues.push(v));
  room.onMessage("evenements", (evts: { id: string }[]) => {
    suivi.evenements.push(...evts.map((e) => e.id));
    if (options.fini) room.send("tele:fini", { ids: evts.map((e) => e.id) });
  });
  return suivi;
}

/** Ce que ferait un joueur qui joue vite : dé d’ordre, dé du tour, route par défaut, ni Blink, ni halte. Le plateau l’attend sans délai. */
function repondre(room: Room, prive: EtatPrive): void {
  const a = prive.actionAttendue;
  if (!a) return;
  if (a.type === "de_ordre" || (a.type === "mon_tour" && !a.deJaLance)) room.send("action", { type: "lancer_de" });
  else if (a.type === "route") room.send("action", { type: "choisir_route", direction: a.parDefaut });
  else if (a.type === "blink") room.send("action", { type: "repondre_blink", acheter: false });
  else if (a.type === "halte") room.send("action", { type: "repondre_halte", entrer: false });
  else if (a.type === "station") room.send("action", { type: "station_fermer" });
}

async function attendre(condition: () => boolean, message: string, maxMs = 8000): Promise<void> {
  const debut = Date.now();
  while (!condition()) {
    if (Date.now() - debut > maxMs) throw new Error(`Délai dépassé : ${message}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe("serveur Colyseus : une Télé et trois joueurs", () => {
  let jeu: ServeurJeu;
  let port: number;
  let client: Client;
  const persistance = new PersistanceMemoire();
  // Le scénario répond comme dans « Compte juste » : on l’impose, le registre comptant d’autres jeux à 3 joueurs.
  const miniJeuAvant = process.env["BLINK_MINI_JEU"];

  beforeAll(async () => {
    process.env["BLINK_MINI_JEU"] = "compte-juste";
    port = await portLibre();
    jeu = await demarrerServeur({
      port,
      hote: "127.0.0.1",
      persistance,
      arretPropre: false,
      // Horloge 25 fois plus rapide : la table de rythme (8 s de début de tour, 3 s de secours…) reste celle du jeu.
      horloge: new HorlogeAcceleree(25),
      optionsPartie: { botsActifs: false },
    });
    client = new Client(`ws://127.0.0.1:${port}`);
  });

  afterAll(async () => {
    await jeu.arreter();
    if (miniJeuAvant === undefined) delete process.env["BLINK_MINI_JEU"];
    else process.env["BLINK_MINI_JEU"] = miniJeuAvant;
  });

  it("répond sur /sante", async () => {
    const rep = await fetch(`http://127.0.0.1:${port}/sante`);
    expect(rep.status).toBe(200);
    expect(rep.headers.get("access-control-allow-origin")).toBe("*");
    expect((await rep.json()).statut).toBe("ok");
  });

  it("retire un humain avec le code de fermeture dédié et retire un bot sans socket", async () => {
    const roomTele = await client.create("partie", { role: "tele" });
    const tele = suivre(roomTele);
    const code = roomTele.roomId;
    const rooms: Room[] = [];
    const suivis: Suivi[] = [];
    for (let i = 1; i <= 3; i++) {
      const room = await client.joinById(code, { role: "joueur", appareilId: `appareil-retrait-${i}` });
      rooms.push(room);
      suivis.push(suivre(room));
    }
    const [capitaine, retire, troisieme] = suivis as [Suivi, Suivi, Suivi];
    await attendre(() => [capitaine, retire, troisieme].every((x) => x.prive !== null), "trois joueurs connectés");
    // Un joueur n’est « à bord » qu’après avoir embarqué (profil validé).
    expect(tele.etat?.joueurs.length ?? 0).toBe(0);
    [capitaine, retire, troisieme].forEach((x, i) => x.room.send("profil", { pseudo: `Retrait ${i}`, astre: x.prive?.profilPropose?.astre, couleur: x.prive?.profilPropose?.couleur }));
    await attendre(() => tele.etat?.joueurs.length === 3, "trois joueurs au lobby");
    const idHumain = retire.prive!.joueurId;
    const botRoom = capitaine.room;
    botRoom.send("bot:ajouter", {});
    await attendre(() => tele.etat?.joueurs.length === 4, "bot ajouté");
    const idBot = tele.etat!.joueurs.find((j) => j.estBot)!.id;

    let codeFermeture: number | null = null;
    retire.room.onLeave((codeRecu) => { codeFermeture = codeRecu; });
    capitaine.room.send("joueur:retirer", { joueurId: idBot });
    await attendre(() => tele.etat?.joueurs.length === 3, "bot retiré");
    expect(tele.etat?.joueurs.some((j) => j.id === idBot)).toBe(false);

    capitaine.room.send("joueur:retirer", { joueurId: idHumain });
    await attendre(() => codeFermeture !== null && !tele.etat?.joueurs.some((j) => j.id === idHumain), "joueur retiré et socket fermée");
    expect(codeFermeture).toBe(4002);

    // Départ volontaire : code dédié, le troisième joueur disparaît de la télé.
    let codeParti: number | null = null;
    troisieme.room.onLeave((codeRecu) => { codeParti = codeRecu; });
    troisieme.room.send("quitter", {});
    await attendre(() => codeParti !== null && tele.etat?.joueurs.length === 1, "joueur parti et socket fermée");
    expect(codeParti).toBe(4003);

    await roomTele.leave();
    await Promise.all(rooms.map((room) => room.leave().catch(() => undefined)));
  });

  it("joue un tour, puis coupe et reconnecte un joueur", async () => {
    const partiesAvant = persistance.parties.size;
    // --- Télé : crée la partie, le code de la salle est le code de partie à 4 caractères.
    const roomTele = await client.create("partie", { role: "tele" });
    const tele = suivre(roomTele, { fini: true });
    const code = roomTele.roomId;
    expect(code).toHaveLength(4);
    expect([...code].every((c) => ALPHABET_CODE.includes(c))).toBe(true);
    await attendre(() => tele.etat !== null, "premier état de la Télé");
    expect(tele.etat?.phase).toBe("lobby");
    expect(tele.etat?.code).toBe(code);

    // --- Trois joueurs rejoignent avec leur appareilId.
    const joueurs: Suivi[] = [];
    for (let i = 1; i <= 3; i++) {
      const room = await client.joinById(code, { role: "joueur", appareilId: `appareil-test-${i}` });
      const s = suivre(room, { joue: true });
      joueurs.push(s);
      await attendre(() => s.prive !== null, `état privé du joueur ${i}`);
      expect(s.prive?.actionAttendue?.type).toBe("profil");
      room.send("profil", { pseudo: `Joueur ${i}`, astre: s.prive?.profilPropose?.astre, couleur: s.prive?.profilPropose?.couleur });
      await attendre(() => s.prive?.actionAttendue?.type === "attente", `profil validé du joueur ${i}`);
    }
    const [j1, j2, j3] = joueurs as [Suivi, Suivi, Suivi];
    await attendre(() => tele.etat?.joueurs.length === 3 && tele.etat.joueurs.every((j) => j.pseudo !== ""), "trois joueurs visibles sur la Télé");
    expect(j1.prive?.estCapitaine).toBe(true);
    expect(j2.prive?.estCapitaine).toBe(false);
    expect(tele.etat?.capitaineId).toBe(j1.prive?.joueurId);

    // --- Un non-Capitaine ne peut pas lancer : message d’erreur en français.
    j2.room.send("lancer", {});
    await attendre(() => j2.erreurs.length > 0, "erreur pour le non-Capitaine");
    expect(j2.erreurs[0]?.code).toBe("pas_capitaine");
    expect(j2.erreurs[0]?.message).toContain("Capitaine");

    // --- Un message invalide est refusé avec une erreur.
    j2.room.send("action", { type: "n_importe_quoi" });
    await attendre(() => j2.erreurs.length > 1, "erreur pour l’action invalide");
    expect(j2.erreurs[1]?.code).toBe("message_invalide");

    // --- Le Capitaine lance : dé d’ordre de passage (chaque téléphone reçoit « de_ordre »), puis les tours un par un.
    j1.room.send("lancer", {});
    await attendre(() => tele.etat?.phase !== "lobby", "la partie démarre");
    const versionDebut = tele.etat?.version ?? 0;
    // La télé ne reçoit un « fini » valable que d’elle-même : un joueur qui en envoie un est refusé.
    j2.room.send("tele:fini", { ids: ["e1"] });
    await attendre(() => j2.erreurs.some((e) => e.code === "pas_tele"), "tele:fini refusé à un joueur");
    j2.erreurs.length = 0;
    await attendre(() => (tele.etat?.ordre.length ?? 0) === 3, "ordre de passage fixé");
    expect(new Set(tele.etat?.ordre).size).toBe(3);

    // --- Un joueur à la fois : la télé voit le joueur actif et l’étape.
    await attendre(() => tele.etat?.phase === "mini_jeu" && tele.etat.sousPhase === "jeu", "mini-jeu en phase de jeu", 20000).catch((e: Error) => {
      throw new Error(`${e.message} (phase ${tele.etat?.phase}, étape ${tele.etat?.etape}, tour ${tele.etat?.tour}, erreurs ${JSON.stringify(joueurs.map((s) => s.erreurs))}, actions ${JSON.stringify(joueurs.map((s) => s.prive?.actionAttendue))})`);
    });
    expect(tele.actifs.size).toBe(3); // les trois joueurs ont eu leur tour
    for (const etape of ["annonce", "choix", "de", "deplacement", "fin"]) expect(tele.etapes.has(etape)).toBe(true);
    expect(tele.etat?.version ?? 0).toBeGreaterThan(versionDebut);
    expect(tele.etat?.miniJeu?.id).toBe("compte-juste");
    // Les versions de l’état sont croissantes.
    for (let i = 1; i < tele.versions.length; i++) expect(tele.versions[i] as number).toBeGreaterThan(tele.versions[i - 1] as number);

    // Le film de la partie, celui du mini-jeu et l’entraînement sont passés, d’un vote de chacun.
    for (const j of joueurs) expect([...j.passes]).toEqual(["presentation:intro", "presentation:compte-juste", "entrainement:1"]);

    // --- Mini-jeu : la Télé et les téléphones ont reçu leurs vues.
    await attendre(() => j1.vues.length > 0 && tele.vues.length > 0, "vues du mini-jeu");
    expect(["montre", "saisie"]).toContain((tele.vues.at(-1)?.vue as { etape: string }).etape);

    // --- Coupure d’un joueur (sans quitter volontairement), puis retour avec le même appareilId.
    const avant = j3.prive as EtatPrive;
    const idJ3: IdJoueur = avant.joueurId;
    await j3.room.leave(false);
    await attendre(() => tele.etat?.joueurs.find((j) => j.id === idJ3)?.connecte === false, "joueur 3 déconnecté sur la Télé");
    // Le journal dit pourquoi : l’outil de secours distingue un départ voulu d’une liaison perdue.
    const connexions = (jeu.parties.get(code)?.journal ?? []).flatMap((e) => ("texte" in e && e.genre === "connexion" ? [e.texte] : []));
    expect(connexions.at(-1)).toBe("Joueur 3\u00A0: téléphone déconnecté (fermé par la page du jeu)");

    const retour = suivre(await client.joinById(code, { role: "joueur", appareilId: "appareil-test-3" }));
    await attendre(() => retour.prive !== null && retour.etat !== null, "état à la reconnexion");
    expect(retour.prive?.joueurId).toBe(idJ3);
    expect(retour.prive?.actionAttendue?.type).toBe("mini_jeu");
    await attendre(() => tele.etat?.joueurs.find((j) => j.id === idJ3)?.connecte === true, "joueur 3 reconnecté sur la Télé");
    // Il retrouve la vue du mini-jeu et ses données.
    await attendre(() => retour.vues.length > 0, "vue du mini-jeu à la reconnexion");
    expect(retour.etat?.joueurs.find((j) => j.id === idJ3)?.pieces).toBe(tele.etat?.joueurs.find((j) => j.id === idJ3)?.pieces);

    // --- Tout le monde répond à chaque pot : le mini-jeu s’arrête après son dernier pot, puis le tour 2 commence.
    const repondus = new Set<unknown>();
    const repondreAuPot = (s: Suivi, valeur: number): void => {
      const vue = s.vues.at(-1)?.vue as { etape: string; valeurEnvoyee?: number | null } | undefined;
      if (vue?.etape !== "saisie" || vue.valeurEnvoyee !== null || repondus.has(vue)) return;
      repondus.add(vue);
      s.room.send("miniJeu", { message: { valeur } });
    };
    await attendre(() => {
      repondreAuPot(j1, 100);
      repondreAuPot(j2, 120);
      repondreAuPot(retour, 90);
      return tele.etat?.phase === "recompenses";
    }, "récompenses", 25_000);
    expect(repondus.size).toBe(3 * compteJuste.declaration.manches!); // trois joueurs, une réponse par pot
    await attendre(() => tele.etat?.tour === 2 && tele.etat.phase !== "recompenses", "tour 2", 8000);
    const total = tele.etat?.joueurs.reduce((s, j) => s + j.pieces, 0) ?? 0;
    expect(total).toBeGreaterThan(24);

    // --- La partie a été enregistrée.
    expect(persistance.parties.size).toBe(partiesAvant + 1);
    expect(persistance.nbInstantanes).toBeGreaterThan(5);
    await roomTele.leave();
    for (const s of [j1, j2, retour]) await s.room.leave();
  }, 60_000);

  it("télé muette : aucune réponse `tele:fini`, la partie avance au délai de secours (durée prévue + 8 s)", async () => {
    const roomTele = await client.create("partie", { role: "tele" });
    const tele = suivre(roomTele); // muette
    const code = roomTele.roomId;
    const joueurs: Suivi[] = [];
    for (let i = 1; i <= 3; i++) {
      const room = await client.joinById(code, { role: "joueur", appareilId: `appareil-muette-${i}` });
      const s = suivre(room, { joue: true });
      joueurs.push(s);
      await attendre(() => s.prive !== null, `état privé du joueur ${i}`);
      room.send("profil", { pseudo: `Muet ${i}`, astre: s.prive?.profilPropose?.astre, couleur: s.prive?.profilPropose?.couleur });
      await attendre(() => s.prive?.actionAttendue?.type === "attente", `profil validé du joueur ${i}`);
    }
    const [cap] = joueurs as [Suivi, Suivi, Suivi];
    cap.room.send("lancer", {});
    await attendre(() => tele.etat?.phase === "mini_jeu", "mini-jeu atteint sans aucun fini de la télé", 40000);
    expect(tele.evenements.length).toBeGreaterThan(10); // la télé a bien reçu les événements, sans y répondre

    // La télé dit qu’elle n’a plus son plateau 3D (redit sans effet), puis qu’il est revenu ; un joueur ne peut pas le dire.
    const partie = jeu.parties.get(code);
    for (const present of [false, false]) roomTele.send("tele:plateau", { present });
    await attendre(() => partie?.teleRepond === false, "le serveur n’attend plus cette télé");
    cap.erreurs.length = 0;
    cap.room.send("tele:plateau", { present: true });
    await attendre(() => cap.erreurs.some((e) => e.code === "pas_tele"), "tele:plateau refusé à un joueur");
    expect(partie?.teleRepond).toBe(false);
    roomTele.send("tele:plateau", { present: "oui" });
    await attendre(() => tele.erreurs.some((e) => e.code === "message_invalide"), "tele:plateau mal formé refusé");
    roomTele.send("tele:plateau", { present: true });
    await attendre(() => partie?.teleRepond === true, "le serveur attend de nouveau la télé");
    const plateau = (partie?.journal ?? []).flatMap((e) => ("texte" in e && e.texte.includes("plateau 3D") ? [e.texte] : []));
    expect(plateau).toHaveLength(2);
    expect(new Set(tele.etat?.ordre).size).toBe(3);
    await roomTele.leave();
    for (const s of joueurs) await s.room.leave();
  });

  it("réglages : préréglage Compétition via le réseau, jeter_objet et retour_lobby refusés hors contexte", async () => {
    const roomTele = await client.create("partie", { role: "tele" });
    const tele = suivre(roomTele);
    const code = roomTele.roomId;
    const joueurs: Suivi[] = [];
    for (let i = 1; i <= 2; i++) {
      const room = await client.joinById(code, { role: "joueur", appareilId: `appareil-reglages-${i}` });
      const s = suivre(room);
      joueurs.push(s);
      await attendre(() => s.prive !== null, `état privé du joueur ${i}`);
    }
    const [cap, autre] = joueurs as [Suivi, Suivi];
    joueurs.forEach((x, i) => x.room.send("profil", { pseudo: `Reglage ${i}`, astre: x.prive?.profilPropose?.astre, couleur: x.prive?.profilPropose?.couleur }));
    await attendre(() => tele.etat?.joueurs.length === 2, "deux joueurs embarqués");
    await attendre(() => tele.etat?.reglages.preset === "fete", "préréglage Fête par défaut");

    autre.room.send("reglages", { preset: "competition" });
    await attendre(() => autre.erreurs.length > 0, "refus pour le non-Capitaine");
    expect(autre.erreurs[0]?.code).toBe("pas_capitaine");

    cap.room.send("reglages", { preset: "competition" });
    await attendre(() => tele.etat?.reglages.preset === "competition", "préréglage Compétition diffusé");
    cap.room.send("reglages", { dureeMinutes: 60, preset: "fete" });
    await attendre(() => tele.etat?.reglages.dureeMinutes === 60 && tele.etat.reglages.preset === "fete", "durée et préréglage");

    // Le plateau : une salle s’ouvre sur le Potager, et le Capitaine en change. Au hasard, la télé sait aussitôt lequel est tiré.
    expect(tele.etat).toMatchObject({ plateau: { id: "potager" }, reglages: { plateau: "potager" } });
    cap.room.send("reglages", { plateau: "port-brume" });
    await attendre(() => tele.etat?.plateau.id === "port-brume" && tele.etat.reglages.plateau === "port-brume", "Port-Brume diffusé");
    cap.room.send("reglages", { plateau: "hasard" });
    await attendre(() => tele.etat?.reglages.plateau === "hasard", "plateau au hasard");
    expect(["potager", "port-brume", "potager-saturne"]).toContain(tele.etat?.plateau.id);
    cap.room.send("reglages", { plateau: "potager-saturne" });
    await attendre(() => tele.etat?.plateau.id === "potager-saturne" && tele.etat.reglages.plateau === "potager-saturne", "Grand Saturne diffusé");
    cap.room.send("reglages", { plateau: "anneau-navettes" });
    await attendre(() => cap.erreurs.some((e) => e.code === "plateau_invalide"), "plateau d’essai refusé");

    cap.room.send("reglages", { preset: "tournoi" });
    await attendre(() => cap.erreurs.some((e) => e.code === "preset_invalide"), "préréglage invalide");
    cap.room.send("reglages", {});
    await attendre(() => cap.erreurs.some((e) => e.code === "message_invalide"), "réglages vides");

    cap.room.send("retour_lobby", {});
    await attendre(() => cap.erreurs.some((e) => e.code === "hors_phase"), "retour_lobby refusé hors podium");
    cap.room.send("action", { type: "jeter_objet", objet: "bouclier" });
    await attendre(() => cap.erreurs.filter((e) => e.code === "hors_phase").length >= 2, "jeter_objet refusé au lobby");

    await roomTele.leave();
    for (const s of joueurs) await s.room.leave();
  });

  it("refuse un identifiant d’appareil invalide et un rôle inconnu", async () => {
    const roomTele = await client.create("partie", { role: "tele" });
    await expect(client.joinById(roomTele.roomId, { role: "joueur", appareilId: "x" })).rejects.toThrow();
    await expect(client.joinById(roomTele.roomId, { role: "pirate" })).rejects.toThrow();
    await roomTele.leave();
  });
});
