import { randomUUID } from "node:crypto";
import { setTimeout as attendre } from "node:timers/promises";
import { Client, type Room } from "@colyseus/sdk";
import {
  ALPHABET_CODE,
  ASTRES,
  COULEURS,
  DUREES_MINUTES,
  OBJETS,
  type ActionAttendue,
  type ActionJoueur,
  type Astre,
  type Couleur,
  type DureeMinutes,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
} from "@blink/shared";
import { joueurDeMiniJeu } from "./mini-jeux/registre.js";

interface Options {
  code: string | null;
  joueurs: number;
  /** Bots du serveur ajoutés par le Capitaine avant le lancement. */
  bots: number;
  /** Passe les règles et la visite du plateau. */
  sansIntro: boolean;
  serveur: string;
  delai: number;
  couper: number | null;
  creer: boolean;
  lancer: boolean;
  duree: DureeMinutes;
}

interface JoueurSimule {
  numero: number;
  appareilId: string;
  room: Room;
  prive: EtatPrive | null;
  public: EtatPublic | null;
  vueMiniJeu: { miniJeuId: string; vue: unknown } | null;
  profil: { pseudo: string; astre: Astre; couleur: Couleur } | null;
  objetEnCiblage: IdObjet | null;
  actionPlanifiee: string | null;
  minuterie: ReturnType<typeof setTimeout> | null;
  /** Le mini-jeu en cours, joué par le bot de ce jeu. */
  miniJeu: { numero: number; regarder(): void } | null;
  lancementPlanifie: boolean;
  /** Reprend la place après une coupure du serveur, comme un vrai téléphone. */
  surDepart: (() => void) | null;
}

const PSEUDOS = [
  "Zigzagueur",
  "Biscotte",
  "Patapouf",
  "Cosmonaute",
  "Cornichon",
  "Poulpito",
  "Chaussette",
  "Pistache",
];

function lireOptions(argumentsCLI: string[]): Options {
  const valeurs = new Map<string, string>();
  const drapeaux = new Set(["--creer", "--lancer", "--sans-intro"]);
  for (let index = 0; index < argumentsCLI.length; index += 1) {
    const nom = argumentsCLI[index];
    if (!nom?.startsWith("--")) {
      throw new Error(`Option inattendue : ${nom ?? "(vide)"}`);
    }
    if (nom === "--aide" || nom === "--help") {
      afficherAide();
      process.exit(0);
    }
    if (drapeaux.has(nom)) {
      valeurs.set(nom, "true");
      continue;
    }
    const valeur = argumentsCLI[index + 1];
    if (!valeur || valeur.startsWith("--")) {
      throw new Error(`Valeur manquante pour ${nom}`);
    }
    valeurs.set(nom, valeur);
    index += 1;
  }

  const code = valeurs.get("--code")?.toUpperCase();
  const joueurs = Number(valeurs.get("--joueurs") ?? "3");
  const bots = Number(valeurs.get("--bots") ?? "0");
  const delai = Number(valeurs.get("--delai") ?? "800");
  const couperValeur = valeurs.get("--couper");
  const couper = couperValeur === undefined ? null : Number(couperValeur);
  const serveur = valeurs.get("--serveur") ?? "ws://localhost:2567";
  const duree = Number(valeurs.get("--duree") ?? "60");
  const creer = valeurs.has("--creer");

  if (!creer && (!code || code.length !== 4 || [...code].some((lettre) => !ALPHABET_CODE.includes(lettre)))) {
    throw new Error("Le code doit contenir 4 caractères de l'alphabet des parties.");
  }
  if (creer && code !== undefined) throw new Error("--creer ne peut pas être utilisé avec --code.");
  if (!Number.isInteger(joueurs) || joueurs < 1 || joueurs > ASTRES.length) {
    throw new Error(`--joueurs doit être compris entre 1 et ${ASTRES.length}.`);
  }
  if (!Number.isInteger(bots) || bots < 0 || joueurs + bots > ASTRES.length) {
    throw new Error(`--bots : ${ASTRES.length} joueurs et bots au plus.`);
  }
  if (!Number.isFinite(delai) || delai < 0) {
    throw new Error("--delai doit être un nombre positif ou nul.");
  }
  if (couper !== null && (!Number.isInteger(couper) || couper < 1 || couper > joueurs)) {
    throw new Error("--couper doit désigner un joueur existant (numérotation à partir de 1).");
  }
  if (!(DUREES_MINUTES as readonly number[]).includes(duree)) {
    throw new Error(`--duree doit être ${DUREES_MINUTES.join(", ")} minutes.`);
  }
  try {
    const url = new URL(serveur);
    if (url.protocol !== "ws:" && url.protocol !== "wss:") throw new Error();
  } catch {
    throw new Error("--serveur doit être une URL ws:// ou wss:// valide.");
  }
  return {
    code: code ?? null,
    joueurs,
    bots,
    sansIntro: valeurs.has("--sans-intro"),
    serveur,
    delai,
    couper,
    creer,
    lancer: valeurs.has("--lancer"),
    duree: duree as DureeMinutes,
  };
}

function afficherAide(): void {
  console.log(
    "Usage : npx tsx outils/simulateur/src/index.ts (--code K7PX | --creer) [--joueurs 3] [--bots 0] [--sans-intro] " +
      "[--serveur ws://localhost:2567] [--delai 800] [--couper 1] [--lancer] [--duree 60]",
  );
}

function journal(joueur: JoueurSimule, message: string): void {
  const phase = joueur.public?.phase ?? "connexion";
  const tour = joueur.public?.tour ?? 0;
  console.log(`[J${joueur.numero} | ${phase} | tour ${tour}] ${message}`);
}

function choisirProfil(
  joueur: JoueurSimule,
  prive: EtatPrive,
  profilsReserves: Set<Astre>,
  couleursReservees: Set<Couleur>,
): void {
  if (joueur.profil) return;
  // Les réservations locales évitent les doublons avant que le serveur ne diffuse son nouvel état.
  const astre = ASTRES.find((candidat) => !prive.astresPris.includes(candidat) && !profilsReserves.has(candidat));
  const couleur = (Object.keys(COULEURS) as Couleur[]).find(
    (candidat) => !prive.couleursPrises.includes(candidat) && !couleursReservees.has(candidat),
  );
  if (!astre || !couleur) {
    journal(joueur, "aucun astre ou couleur libre à sélectionner");
    return;
  }
  const profil = { pseudo: PSEUDOS[(joueur.numero - 1) % PSEUDOS.length]!, astre, couleur };
  joueur.profil = profil;
  profilsReserves.add(astre);
  couleursReservees.add(couleur);
  joueur.room.send("profil", profil);
  journal(joueur, `profil envoyé : ${profil.pseudo} (${astre}, ${couleur})`);
}

function planifierLancement(joueur: JoueurSimule, options: Options, joueurs: JoueurSimule[]): void {
  if (
    !options.lancer ||
    joueur.lancementPlanifie ||
    !joueur.prive?.estCapitaine ||
    joueur.public?.phase !== "lobby" ||
    !joueur.public.joueurs.length ||
    !joueurs.every((simule) => simule.profil && joueur.public?.joueurs.some((p) => p.pseudo === simule.profil?.pseudo))
  ) {
    return;
  }
  joueur.lancementPlanifie = true;
  // Les bots montent à bord un par un, au rythme de `--delai`, et la partie part un peu après : on voit les arrivées à la télé.
  const auLobby = () => joueur.public?.phase === "lobby" && joueur.prive?.estCapitaine === true;
  for (let i = 0; i < options.bots; i += 1) setTimeout(() => auLobby() && joueur.room.send("bot:ajouter", {}), 500 + i * options.delai);
  setTimeout(() => {
    if (!auLobby()) return;
    joueur.room.send("reglages", { dureeMinutes: options.duree, introduction: !options.sansIntro });
    joueur.room.send("lancer", {});
    journal(joueur, `Capitaine : lancement demandé (${options.duree} minutes)`);
  }, 500 + (options.bots + 1) * options.delai);
}

function delaiAleatoire(delai: number): number {
  return Math.round(delai * (0.5 + Math.random()));
}

function tirer<T>(elements: readonly T[]): T | undefined {
  return elements[Math.floor(Math.random() * elements.length)];
}

function planifierAction(
  joueur: JoueurSimule,
  attendu: ActionAttendue,
  options: Options,
  profilsReserves: Set<Astre>,
  couleursReservees: Set<Couleur>,
): void {
  const phase = joueur.public?.phase ?? "inconnue";
  const tour = joueur.public?.tour ?? 0;
  const cle = `${phase}:${tour}:${JSON.stringify(attendu)}`;
  if (joueur.actionPlanifiee === cle) return;
  joueur.actionPlanifiee = cle;
  if (joueur.minuterie) clearTimeout(joueur.minuterie);
  joueur.minuterie = setTimeout(() => {
    joueur.minuterie = null;
    if (attendu.type === "profil") {
      choisirProfil(joueur, joueur.prive!, profilsReserves, couleursReservees);
      return;
    }
    if (attendu.type === "mini_jeu") {
      jouerAuMiniJeu(joueur);
      return;
    }
    const action = choisirAction(joueur, attendu);
    if (!action) return;
    joueur.room.send("action", action);
    journal(joueur, `action envoyée : ${JSON.stringify(action)}`);
  }, delaiAleatoire(options.delai));
}

function choisirAction(joueur: JoueurSimule, attendu: ActionAttendue): ActionJoueur | null {
  switch (attendu.type) {
    case "attente":
      return null;
    case "de_ordre":
      return { type: "lancer_de" };
    case "evenement": {
      const option = tirer(attendu.options);
      return option ? { type: "repondre_evenement", option: option.id } : null;
    }
    case "mon_tour": {
      if (!attendu.deJaLance && attendu.objetsUtilisables.length > 0 && Math.random() < 0.3) {
        const objet = tirer(attendu.objetsUtilisables);
        if (objet) {
          joueur.objetEnCiblage = objet;
          return { type: "utiliser_objet", objet };
        }
      }
      return attendu.deJaLance ? null : { type: "lancer_de" };
    }
    case "route": {
      const choix = tirer(attendu.choix);
      return choix ? { type: "choisir_route", direction: choix.direction } : null;
    }
    case "station": {
      const offre = attendu.offres.find((candidate) => candidate.achetable && OBJETS.includes(candidate.objet));
      if (offre && Math.random() < 0.5) return { type: "station_acheter", objet: offre.objet };
      return { type: "station_fermer" };
    }
    case "attraction": {
      // Souvent une réponse permise, parfois « passer » : la Cueillette repose sa question tant qu’on continue.
      const option = Math.random() < 0.8 ? tirer(attendu.attraction.options.filter((o) => o.disponible)) : null;
      return { type: "choisir_attraction", option: option?.id ?? "passer" };
    }
    case "duel":
      return attendu.deJaLance ? null : { type: "lancer_de" };
    case "cible": {
      const cible = tirer(attendu.ciblesPossibles);
      const objet = joueur.objetEnCiblage ?? attendu.objet;
      joueur.objetEnCiblage = null;
      return cible ? { type: "utiliser_objet", objet, cible } : null;
    }
    case "objet_gratuit": {
      const objet = tirer(attendu.propositions);
      return objet ? { type: "choisir_objet_gratuit", objet } : null;
    }
    case "profil":
    case "mini_jeu":
      return null;
  }
}

/** Fin de la phase jeu si ce joueur peut jouer maintenant, `null` sinon. */
function finDuMiniJeu(joueur: JoueurSimule, numero: number): number | null {
  const etat = joueur.public;
  const joue = etat?.phase === "mini_jeu" && etat.miniJeu?.sousPhase === "jeu" && etat.miniJeu.numero === numero;
  return joue && joueur.prive?.actionAttendue?.type === "mini_jeu" ? etat.phaseFinA : null;
}

/** La vue du téléphone ou la phase a changé : le bot du jeu regarde s’il y a une question. */
function jouerAuMiniJeu(joueur: JoueurSimule): void {
  const miniJeu = joueur.public?.miniJeu;
  const prive = joueur.prive;
  if (!miniJeu || !prive || finDuMiniJeu(joueur, miniJeu.numero) === null) return;
  const { id, numero } = miniJeu;
  if (joueur.miniJeu?.numero !== numero) {
    const soi = joueur.public?.joueurs.find((j) => j.id === prive.joueurId);
    const joue = joueurDeMiniJeu(id, {
      joueur: { id: prive.joueurId, pseudo: soi?.pseudo ?? "", avatar: soi?.astre ?? "", couleur: soi?.couleur ?? "", connecte: true },
      table: () => (joueur.public?.joueurs ?? []).map((j) => ({ id: j.id, pseudo: j.pseudo, avatar: j.astre ?? "", couleur: j.couleur ?? "", connecte: j.connecte })),
      vue: () => (joueur.vueMiniJeu?.miniJeuId === id ? joueur.vueMiniJeu.vue : null),
      finJeuA: () => finDuMiniJeu(joueur, numero),
      envoyer: (message) => {
        joueur.room.send("miniJeu", { message });
        journal(joueur, `réponse envoyée au mini-jeu ${id} : ${JSON.stringify(message)}`);
      },
      panne: (erreur) => journal(joueur, `le bot du mini-jeu ${id} a échoué : ${erreur instanceof Error ? erreur.message : String(erreur)}`),
    });
    if (!joue) journal(joueur, `mini-jeu ${id} inconnu du simulateur : pas de réponse`);
    joueur.miniJeu = { numero, regarder: joue?.regarder ?? (() => undefined) };
  }
  joueur.miniJeu.regarder();
}

function brancherMessages(
  joueur: JoueurSimule,
  options: Options,
  joueurs: JoueurSimule[],
  profilsReserves: Set<Astre>,
  couleursReservees: Set<Couleur>,
): void {
  joueur.room.onMessage("etat", (etat: EtatPublic) => {
    const anciennePhase = joueur.public?.phase;
    const ancienTour = joueur.public?.tour;
    joueur.public = etat;
    if (etat.phase === "introduction" && etat.introduction?.etape !== "visite" && !etat.introduction?.prets.includes(joueur.prive?.joueurId ?? "")) {
      joueur.room.send("intro:pret", {});
    }
    if (anciennePhase !== etat.phase || ancienTour !== etat.tour) {
      journal(joueur, `état reçu, phase ${etat.phase}`);
    }
    if (joueur.prive?.actionAttendue) {
      planifierAction(joueur, joueur.prive.actionAttendue, options, profilsReserves, couleursReservees);
    }
    planifierLancement(joueur, options, joueurs);
    jouerAuMiniJeu(joueur);
  });
  joueur.room.onMessage("prive", (prive: EtatPrive) => {
    joueur.prive = prive;
    if (prive.actionAttendue) {
      planifierAction(joueur, prive.actionAttendue, options, profilsReserves, couleursReservees);
    }
    planifierLancement(joueur, options, joueurs);
    jouerAuMiniJeu(joueur);
  });
  joueur.room.onMessage("erreur", (erreur: { code: string; message: string }) => {
    journal(joueur, `erreur ${erreur.code} : ${erreur.message}`);
  });
  joueur.room.onMessage("evenements", (_evenements: unknown[]) => {});
  joueur.room.onMessage("miniJeu:vue", (message: { miniJeuId: string; vue: unknown }) => {
    joueur.vueMiniJeu = message;
    jouerAuMiniJeu(joueur);
  });
  joueur.room.onLeave((code, raison) => {
    journal(joueur, `déconnecté (code ${code}${raison ? `, ${raison}` : ""})`);
    joueur.surDepart?.();
  });
}

async function connecter(
  client: Client,
  numero: number,
  appareilId: string,
  code: string,
): Promise<Room> {
  const room = await client.joinById(code, { role: "joueur", appareilId });
  console.log(`[J${numero} | connexion | tour 0] connecté à la partie ${code}`);
  return room;
}

async function creerPartie(client: Client): Promise<Room> {
  const room = await client.create("partie", { role: "tele" });
  room.onMessage("etat", (_etat: EtatPublic) => {});
  room.onMessage("evenements", (_evenements: unknown[]) => {});
  room.onMessage("miniJeu:vue", (_message: { miniJeuId: string; vue: unknown }) => {});
  console.log(`[Télé | connexion] partie créée : ${room.roomId}`);
  return room;
}

/** Le serveur a redémarré ou coupé : nouvel essai toutes les 2 s, pendant une minute. */
async function reprendre(joueur: JoueurSimule, client: Client, code: string, rebrancher: () => void): Promise<void> {
  joueur.actionPlanifiee = null;
  for (let essai = 0; essai < 30; essai += 1) {
    await attendre(2000);
    try {
      joueur.room = await connecter(client, joueur.numero, joueur.appareilId, code);
      rebrancher();
      return;
    } catch {
      // serveur pas encore revenu
    }
  }
  journal(joueur, "place non reprise après une minute");
}

async function couperEtReprendre(
  joueur: JoueurSimule,
  client: Client,
  code: string,
  options: Options,
  joueurs: JoueurSimule[],
  profilsReserves: Set<Astre>,
  couleursReservees: Set<Couleur>,
): Promise<void> {
  await attendre(Math.max(5000, options.delai * 5));
  journal(joueur, "coupure de la connexion pour tester la reprise de place");
  // Désactive la reconnexion automatique du SDK : on teste explicitement la reprise par appareilId.
  joueur.room.reconnection.enabled = false;
  await joueur.room.leave(false);
  await attendre(1000);
  try {
    joueur.room = await connecter(client, joueur.numero, joueur.appareilId, code);
    joueur.actionPlanifiee = null;
    brancherMessages(joueur, options, joueurs, profilsReserves, couleursReservees);
    journal(joueur, "reconnexion effectuée avec le même appareilId");
  } catch (erreur) {
    journal(joueur, `échec de reconnexion : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  }
}

async function main(): Promise<void> {
  let options: Options;
  try {
    options = lireOptions(process.argv.slice(2));
  } catch (erreur) {
    console.error(erreur instanceof Error ? erreur.message : String(erreur));
    afficherAide();
    process.exitCode = 1;
    return;
  }

  const client = new Client(options.serveur);
  let salleTele: Room | null = null;
  if (options.creer) {
    salleTele = await creerPartie(client);
    options.code = salleTele.roomId;
  }
  if (!options.code) throw new Error("Un code de partie est requis.");
  const profilsReserves = new Set<Astre>();
  const couleursReservees = new Set<Couleur>();
  const joueurs: JoueurSimule[] = [];

  for (let numero = 1; numero <= options.joueurs; numero += 1) {
    // L'identifiant stable est conservé pendant toute la vie du faux joueur.
    const appareilId = randomUUID();
    const room = await connecter(client, numero, appareilId, options.code);
    const joueur: JoueurSimule = {
      numero,
      appareilId,
      room,
      prive: null,
      public: null,
      vueMiniJeu: null,
      profil: null,
      objetEnCiblage: null,
      actionPlanifiee: null,
      minuterie: null,
      miniJeu: null,
      lancementPlanifie: false,
      surDepart: null,
    };
    const code = options.code;
    if (options.couper !== numero) joueur.surDepart = () => void reprendre(joueur, client, code, () => brancherMessages(joueur, options, joueurs, profilsReserves, couleursReservees));
    joueurs.push(joueur);
    brancherMessages(joueur, options, joueurs, profilsReserves, couleursReservees);
  }

  if (options.couper !== null) {
    const joueur = joueurs[options.couper - 1]!;
    void couperEtReprendre(joueur, client, options.code, options, joueurs, profilsReserves, couleursReservees);
  }

  const fermer = async (): Promise<void> => {
    for (const j of joueurs) j.surDepart = null;
    for (const joueur of joueurs) {
      if (joueur.minuterie) clearTimeout(joueur.minuterie);
      await joueur.room.leave();
    }
    if (salleTele) await salleTele.leave();
    process.exit(0);
  };
  process.once("SIGINT", () => void fermer());
  process.once("SIGTERM", () => void fermer());
}

void main().catch((erreur: unknown) => {
  console.error(`Erreur du simulateur : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  process.exitCode = 1;
});
