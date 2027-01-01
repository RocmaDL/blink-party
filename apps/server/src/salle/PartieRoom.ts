// Salle Colyseus « partie » : adaptateur mince entre le réseau et le moteur (src/moteur). Aucune règle de jeu ici :
// la salle reçoit des messages, les valide en surface, les confie au moteur et diffuse ce que le moteur émet.
import {
  ALPHABET_CODE,
  CODE_FERMETURE_AUTRE_ONGLET,
  CODE_FERMETURE_JOUEUR_PARTI,
  CODE_FERMETURE_JOUEUR_RETIRE,
  CODE_REFUS_JETON_TELE,
  LONGUEUR_CODE,
  type MessagesClient,
  type MessagesServeur,
} from "@blink/shared";
import { timingSafeEqual } from "node:crypto";
import { Room, ServerError, matchMaker, type Client } from "colyseus";
import type { Horloge } from "../moteur/horloge.js";
import { ErreurJeu } from "../moteur/erreurs.js";
import { parserAction } from "../moteur/actions.js";
import { vueMiniJeuCourante } from "../moteur/mini-jeu-moteur.js";
import { PLATEAU_PAR_DEFAUT, Partie, type EcouteurPartie, type OptionsPartie } from "../moteur/partie.js";
import { graphePourPlateauId } from "../moteur/plateau.js";
import { basculerPause } from "../moteur/secours.js";
import { oublierSouvenirs } from "../moteur/souvenirs-moteur.js";
import type { EtatMoteur } from "../moteur/types.js";
import type { Persistance } from "../persistance/interface.js";
import { enregistrerAvecReprises } from "../souvenirs/enregistrer.js";
import type { ImagesFond } from "../souvenirs/images.js";
import { tailleJson } from "../mini-jeux/schema.js";
import { MESSAGE_MAX_OCTETS } from "../mini-jeux/verification.js";

export interface DependancesSalle {
  persistance: Persistance;
  horloge: Horloge;
  /** Options du moteur (réglages, durées…) : surtout utile aux tests. */
  optionsPartie?: Partial<OptionsPartie>;
  /** Parties à reprendre au démarrage, par clé tirée au hasard (serveur.ts). */
  aReprendre?: Map<string, EtatMoteur>;
  /** Messages par seconde et par client au-delà desquels Colyseus coupe le client (défaut : 30). */
  maxMessagesParSeconde?: number;
  /** Parties ouvertes, par code : la salle s’y inscrit et s’en retire. Lu par l’outil de secours (src/secours). */
  parties?: Map<string, Partie>;
  /** Images de fond des mèmes, à garder dès qu’un souvenir en cite une. */
  images?: ImagesFond;
}

interface DonneesClient {
  role: "tele" | "joueur" | "spectateur";
  joueurId?: string;
  /** Télé qui a dit ne plus avoir son plateau 3D (`tele:plateau`). */
  sansPlateau?: boolean;
}

const INACTIVITE_LOBBY_MS = 60 * 60 * 1000;
const INACTIVITE_PARTIE_MS = 6 * 60 * 60 * 1000;
/**
 * Lobby ou podium sans aucune activité (message, arrivée, départ) depuis ce délai : la salle ferme même si une télé
 * reste branchée (une télé allumée toute la nuit ne garde pas une salle ouverte indéfiniment).
 */
export const INACTIVITE_MAX_AVEC_TELE_MS = 30 * 60 * 1000;
/**
 * Partie reprise après un redémarrage : elle reste suspendue (rien n’avance) tant qu’aucun humain n’est revenu. Si
 * personne ne revient dans ce délai, la salle ferme et la partie est marquée abandonnée.
 */
export const REPRISE_SANS_RETOUR_MS = 30 * 60 * 1000;
/** Débit maximal de messages d’un client (Colyseus `maxMessagesPerSecond`) : au-delà, le client est coupé. */
export const MESSAGES_PAR_SECONDE_MAX = 30;

/** Pourquoi une connexion s’est fermée, en clair pour le journal : un départ voulu, une page quittée ou une liaison perdue. */
function causeFermeture(code: number | undefined): string {
  if (code === 4000) return "départ demandé";
  if (code === 1001) return "page fermée ou rechargée";
  if (code === 1005) return "fermé par la page du jeu";
  if (code === 1006) return "liaison perdue\u00A0: écran éteint, autre application ou Wi-Fi";
  return `code ${code ?? "inconnu"}`;
}

function genererCode(): string {
  let code = "";
  for (let i = 0; i < LONGUEUR_CODE; i++) code += ALPHABET_CODE[Math.floor(Math.random() * ALPHABET_CODE.length)];
  return code;
}

async function codeLibre(): Promise<string> {
  for (let essai = 0; essai < 200; essai++) {
    const code = genererCode();
    if (!(await matchMaker.getRoomById(code))) return code;
  }
  throw new ServerError(503, "Impossible de trouver un code de partie libre.");
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Identifiant d’appareil : du texte simple. Un caractère nul ferait refuser toute la partie par PostgreSQL. */
const APPAREIL = /^[\x21-\x7e]{4,100}$/;

/** Comparaison à temps constant de deux jetons. */
function memesJetons(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Fabrique la classe de salle liée à ses dépendances (persistance, horloge). */
export function creerClasseSalle(deps: DependancesSalle): new () => Room {
  class SallePartie extends Room {
    maxClients = 40; // 10 joueurs, plusieurs Télés et des spectateurs
    autoDispose = false; // la partie vit même si tout le monde est déconnecté
    maxMessagesPerSecond = deps.maxMessagesParSeconde ?? MESSAGES_PAR_SECONDE_MAX;
    partie!: Partie;
    private clientsParJoueur = new Map<string, Client>();
    private enArret = false;
    private derniereActivite = Date.now();
    /** Dernier moment où la partie n’attendait pas le retour d’un humain après un redémarrage. */
    private vuePartieA = Date.now();
    private veille?: ReturnType<typeof setInterval>;
    private fileEvenementsDb = Promise.resolve();
    /** Vrai entre la création (par une télé) et l’entrée de cette télé créatrice : elle seule entre sans jeton. */
    private teleCreatriceAttendue = false;

    async onCreate(options: { reprise?: unknown; role?: string }): Promise<void> {
      // `options` vient du réseau : un état à reprendre n’y passe jamais, seulement la clé que le serveur vient de tirer.
      const cle = typeof options?.reprise === "string" ? options.reprise : "";
      const restaurer = deps.aReprendre?.get(cle);
      deps.aReprendre?.delete(cle);
      const ecouteur = this.creerEcouteur(restaurer?.partieId);
      if (restaurer) {
        this.roomId = restaurer.code;
        // La partie reprise reste suspendue tant qu’aucun humain n’est revenu (REPRISE_SANS_RETOUR_MS).
        this.partie = Partie.restaurer({ code: restaurer.code, horloge: deps.horloge, ecouteur, ...deps.optionsPartie }, restaurer, {
          attendreRetourHumain: true,
        });
        if (!this.partie.s.jetonTele) {
          console.warn(`[salle] partie ${this.roomId} reprise d’une version sans jeton de télé : toute télé sera acceptée.`);
        }
        this.chargerSauvegardes();
      } else {
        this.teleCreatriceAttendue = options?.role === "tele";
        const code = await codeLibre();
        this.roomId = code;
        this.partie = new Partie({ code, horloge: deps.horloge, ecouteur, plateau: graphePourPlateauId(PLATEAU_PAR_DEFAUT) ?? undefined, ...deps.optionsPartie });
        this.partie.transaction(() => this.partie.snapshot());
      }
      deps.parties?.set(this.roomId, this.partie);
      this.brancherMessages();
      this.veille = setInterval(() => this.surveillerInactivite(), 60_000);
      this.veille.unref?.();
    }

    /** Sauvegardes d’avant le redémarrage : l’outil de secours peut encore y revenir. */
    private chargerSauvegardes(): void {
      deps.persistance
        .sauvegardes?.(this.partie.s.partieId)
        .then((l) => this.partie.chargerSauvegardes(l))
        .catch((e) => console.error("[persistance] sauvegardes :", e));
    }

    /** Ligne du journal de la partie (outil de secours). */
    private journaliser(genre: "action" | "refus" | "connexion", joueurId: string | null, texte: string): void {
      const j = joueurId ? this.partie.trouver(joueurId) : undefined;
      const qui = joueurId ? j?.pseudo || joueurId : "Télé";
      this.partie.journaliser({ a: Date.now(), genre, texte: `${qui} : ${texte}` });
    }

    // ---------- Sorties du moteur vers le réseau ----------

    private creerEcouteur(partieIdAvantInitialisation?: string): EcouteurPartie {
      return {
        etat: (e) => this.broadcast("etat", e),
        prive: (id, e) => this.clientsParJoueur.get(id)?.send("prive", e),
        miroir: (e) => {
          for (const c of this.clients) if ((c.userData as DonneesClient | undefined)?.role === "tele") c.send("tele:telephone", e);
        },
        evenements: (evts) => {
          this.broadcast("evenements", evts);
          const partieId = this.partie?.s.partieId ?? partieIdAvantInitialisation;
          if (!partieId) throw new Error("Événement émis avant l’initialisation de la partie.");
          this.fileEvenementsDb = this.fileEvenementsDb
            .then(() => deps.persistance.enregistrerEvenements(partieId, evts))
            .catch((e) => console.error("[persistance] événements :", e));
        },
        vueMiniJeu: (cible, miniJeuId, vue) => {
          const message = { miniJeuId, vue };
          if ("tele" in cible) {
            for (const c of this.clients) if ((c.userData as DonneesClient | undefined)?.role === "tele") c.send("miniJeu:vue", message);
          } else {
            this.clientsParJoueur.get(cible.joueurId)?.send("miniJeu:vue", message);
          }
        },
        erreur: (id, e) => this.clientsParJoueur.get(id)?.send("erreur", e),
        instantane: (etat) => {
          deps.persistance.enregistrerInstantane(etat).catch((e) => console.error("[persistance] instantané :", e));
        },
        profil: (appareilId, profil) => {
          deps.persistance.enregistrerProfil(appareilId, profil).catch((e) => console.error("[persistance] profil :", e));
        },
        souvenirs: (ajout) => {
          enregistrerAvecReprises(deps.persistance, ajout)
            .then((garde) => {
              if (!garde) this.partie.transaction(() => oublierSouvenirs(this.partie, ajout));
            })
            .catch((e) => console.error("[souvenirs] album :", e));
          deps.images?.prechauffer(ajout.souvenirs).catch((e) => console.error("[souvenirs] images :", e));
        },
      };
    }

    // ---------- Entrées du réseau vers le moteur ----------

    private brancherMessages(): void {
      const quand = <K extends keyof MessagesClient>(type: K, traiter: (client: Client, joueurId: string, message: unknown) => void): void => {
        this.onMessage(type, (client: Client, message: unknown) => this.securise(client, () => {
          const donnees = client.userData as DonneesClient | undefined;
          if (donnees?.role !== "joueur" || !donnees.joueurId) {
            throw new ErreurJeu("pas_joueur", donnees?.role === "spectateur" ? "Tu regardes la partie : tu ne peux pas jouer." : "Seul un joueur peut faire ça.");
          }
          this.traiterJoueur(type, donnees.joueurId, message, () => traiter(client, donnees.joueurId as string, message));
        }));
      };
      quand("profil", (_c, id, m) => {
        if (!estObjet(m)) throw new ErreurJeu("message_invalide", "Message de profil invalide.");
        this.partie.definirProfil(id, m as { pseudo: unknown; astre: unknown; couleur: unknown });
      });
      quand("reglages", (_c, id, m) => {
        if (!estObjet(m)) throw new ErreurJeu("message_invalide", "Message de réglages invalide.");
        if (["dureeMinutes", "preset", "sonTele", "introduction", "plateau"].every((cle) => m[cle] === undefined)) throw new ErreurJeu("message_invalide", "Message de réglages invalide.");
        if (m["dureeMinutes"] !== undefined) this.partie.definirDuree(id, m["dureeMinutes"]);
        if (m["preset"] !== undefined) this.partie.definirPreset(id, m["preset"]);
        if (m["sonTele"] !== undefined) this.partie.definirSonTele(id, m["sonTele"]);
        if (m["introduction"] !== undefined) this.partie.definirIntroduction(id, m["introduction"]);
        if (m["plateau"] !== undefined) this.partie.definirPlateau(id, m["plateau"]);
      });
      quand("bot:ajouter", (_c, id) => this.partie.ajouterBot(id));
      quand("bot:retirer", (_c, id) => this.partie.retirerBot(id));
      quand("joueur:retirer", (_c, id, m) => {
        if (!estObjet(m) || typeof m["joueurId"] !== "string") {
          throw new ErreurJeu("message_invalide", "Message de retrait invalide.");
        }
        const joueurId = m["joueurId"];
        this.partie.retirerJoueur(id, joueurId);
        const retire = this.clientsParJoueur.get(joueurId);
        if (retire) {
          this.clientsParJoueur.delete(joueurId);
          retire.leave(CODE_FERMETURE_JOUEUR_RETIRE, "Le Capitaine t’a retiré de la partie.");
        }
      });
      quand("pause", (_c, id, m) => basculerPause(this.partie, id, estObjet(m) ? m["active"] : undefined));
      quand("capitaine:donner", (_c, id, m) => {
        if (!estObjet(m) || typeof m["joueurId"] !== "string") throw new ErreurJeu("message_invalide", "Message de rang invalide.");
        this.partie.donnerCapitaine(id, m["joueurId"]);
      });
      quand("quitter", (client, id) => {
        this.partie.quitter(id);
        // Départ volontaire : la connexion est fermée avec un code dédié, le téléphone ne se reconnecte pas.
        this.clientsParJoueur.delete(id);
        client.leave(CODE_FERMETURE_JOUEUR_PARTI, "Tu as quitté la partie.");
      });
      // L’étape « Tous prêts ? » n’existe plus : un téléphone resté sur l’ancienne page l’envoie encore, sans effet.
      quand("intro:pret", () => undefined);
      quand("intro:passer", (_c, id) => this.partie.introPasser(id));
      quand("capitaine:passer", (_c, id) => this.partie.passerAttente(id));
      quand("passer", (_c, id, m) => {
        if (!estObjet(m) || typeof m["cle"] !== "string" || m["cle"].length > 80) throw new ErreurJeu("message_invalide", "Message « passer » invalide.");
        this.partie.passer(id, m["cle"]);
      });
      quand("lancer", (_c, id) => this.partie.lancer(id));
      quand("rejouer", (_c, id) => this.partie.rejouer(id));
      quand("retour_lobby", (_c, id) => this.partie.retourLobby(id));
      quand("action", (_c, id, m) => this.partie.agir(id, parserAction(m)));
      quand("miniJeu", (_c, id, m) => {
        if (!estObjet(m) || !("message" in m)) throw new ErreurJeu("message_invalide", "Message de mini-jeu invalide.");
        // Rejet au plus tôt d’un message trop gros (le détail — schéma, débit — est vérifié par le moteur).
        const taille = tailleJson(m["message"]);
        if (taille === null || taille > MESSAGE_MAX_OCTETS) throw new ErreurJeu("message_invalide", "Message de mini-jeu trop gros ou invalide.");
        this.partie.envoyerMiniJeu(id, m["message"]);
      });
      // La télé (et elle seule) annonce qu’elle a fini de jouer des événements : le serveur passe à l’étape suivante.
      this.onMessage("tele:fini", (client: Client, message: unknown) =>
        this.securise(client, () => {
          if ((client.userData as DonneesClient | undefined)?.role !== "tele") {
            throw new ErreurJeu("pas_tele", "Seule la télé peut envoyer ce message.");
          }
          if (!estObjet(message) || !Array.isArray(message["ids"]) || message["ids"].length > 500 || !message["ids"].every((id) => typeof id === "string" && id.length <= 64)) {
            throw new ErreurJeu("message_invalide", "Message de télé invalide.");
          }
          this.partie.teleFini(message["ids"] as string[]);
        }),
      );
      this.onMessage("tele:presentation", (client: Client, message: unknown) =>
        this.securise(client, () => {
          if ((client.userData as DonneesClient | undefined)?.role !== "tele") throw new ErreurJeu("pas_tele", "Seule la télé peut envoyer ce message.");
          if (!estObjet(message) || typeof message["id"] !== "string" || message["id"].length > 64 || (message["etat"] !== "finie" && message["etat"] !== "absente")) {
            throw new ErreurJeu("message_invalide", "Message de télé invalide.");
          }
          if (message["etat"] === "absente") this.journaliser("connexion", null, `film « ${message["id"]} » illisible, la télé montre son résumé`);
          this.partie.telePresentation(message["id"], message["etat"]);
        }),
      );
      this.onMessage("tele:telephone", (client: Client, message: unknown) =>
        this.securise(client, () => {
          if ((client.userData as DonneesClient | undefined)?.role !== "tele") throw new ErreurJeu("pas_tele", "Seule la télé peut envoyer ce message.");
          if (!estObjet(message) || typeof message["affiche"] !== "boolean") throw new ErreurJeu("message_invalide", "Message de télé invalide.");
          this.partie.montrerTelephone(message["affiche"]);
        }),
      );
      this.onMessage("tele:plateau", (client: Client, message: unknown) =>
        this.securise(client, () => {
          const donnees = client.userData as DonneesClient | undefined;
          if (donnees?.role !== "tele") throw new ErreurJeu("pas_tele", "Seule la télé peut envoyer ce message.");
          if (!estObjet(message) || typeof message["present"] !== "boolean") throw new ErreurJeu("message_invalide", "Message de télé invalide.");
          const sansPlateau = !message["present"];
          if (sansPlateau === Boolean(donnees.sansPlateau)) return;
          donnees.sansPlateau = sansPlateau;
          this.journaliser("connexion", null, sansPlateau ? "plateau 3D perdu, la partie continue sans lui" : "plateau 3D revenu");
          this.partie.telePlateau(!sansPlateau);
        }),
      );
      this.onMessage("*", (client, type) => {
        const connus = ["profil", "reglages", "bot:ajouter", "bot:retirer", "joueur:retirer", "pause", "capitaine:donner", "capitaine:passer", "lancer", "rejouer", "retour_lobby", "action", "miniJeu", "tele:fini", "tele:telephone", "tele:plateau", "tele:presentation", "intro:pret", "intro:passer", "passer"];
        if (!connus.includes(String(type))) this.erreur(client, new ErreurJeu("message_inconnu", "Message non reconnu."));
      });
    }

    /** Message d’un joueur : exécuté, et noté au journal avec le refus éventuel (sauf le flot des mini-jeux, noté si refusé). */
    private traiterJoueur(type: string, joueurId: string, message: unknown, fn: () => void): void {
      const quoi = `${type} ${(JSON.stringify(message) ?? "").slice(0, 120)}`;
      const j = this.partie.trouver(joueurId);
      try {
        // Un bot joue à sa place (outil de secours) : le téléphone regarde, mais peut encore quitter la partie.
        if (j?.confie && ["action", "miniJeu", "passer"].includes(type)) {
          throw new ErreurJeu("confie", "Un bot joue à ta place pour l’instant. Tu vas reprendre la main.");
        }
        fn();
        if (type !== "miniJeu") this.journaliser("action", joueurId, quoi);
      } catch (e) {
        this.journaliser("refus", joueurId, `${quoi} refusé (${e instanceof Error ? e.message : String(e)})`);
        throw e;
      }
    }

    /** Exécute un traitement ; toute erreur de jeu devient un message `erreur` en français pour ce client. */
    private securise(client: Client, fn: () => void): void {
      this.derniereActivite = Date.now();
      try {
        fn();
      } catch (e) {
        if (e instanceof ErreurJeu) this.erreur(client, e);
        else {
          console.error("[salle] erreur inattendue :", e);
          this.erreur(client, new ErreurJeu("erreur_interne", "Une erreur est survenue, réessaie."));
        }
      }
    }

    private erreur(client: Client, e: ErreurJeu): void {
      client.send("erreur", { code: e.code, message: e.message } satisfies MessagesServeur["erreur"]);
    }

    // ---------- Arrivées et départs ----------

    onAuth(_client: Client, options: unknown): boolean {
      const o = estObjet(options) ? options : {};
      if (o["role"] === "tele") {
        this.verifierJetonTele(o["jetonTele"]);
        return true;
      }
      if (o["role"] === "joueur") {
        const id = o["appareilId"];
        if (typeof id !== "string" || !APPAREIL.test(id)) {
          throw new ServerError(400, "Identifiant d’appareil invalide.");
        }
        return true;
      }
      throw new ServerError(400, "Rôle inconnu : choisis « tele » ou « joueur ».");
    }

    /**
     * Rôle télé : la télé créatrice entre sans jeton (une seule fois, juste après la création) ; toute autre entrée
     * présente le jeton reçu par `tele:jeton`. Une partie reprise d’une version sans jeton accepte toute télé.
     */
    private verifierJetonTele(jeton: unknown): void {
      if (this.teleCreatriceAttendue) {
        this.teleCreatriceAttendue = false;
        return;
      }
      const attendu = this.partie.s.jetonTele;
      if (!attendu) {
        console.warn(`[salle] partie ${this.roomId} sans jeton de télé (ancienne version) : télé acceptée sans contrôle.`);
        return;
      }
      if (typeof jeton !== "string" || !memesJetons(jeton, attendu)) {
        throw new ServerError(CODE_REFUS_JETON_TELE, "Seule la télé qui a créé la partie peut l’afficher.");
      }
    }

    async onJoin(client: Client, options: { role: "tele" | "joueur"; appareilId?: string }): Promise<void> {
      this.derniereActivite = Date.now();
      if (options.role === "tele") {
        client.userData = { role: "tele" } satisfies DonneesClient;
        this.journaliser("connexion", null, "connectée");
        // Le jeton (à garder par la télé) : envoyé à chaque entrée acceptée, avant l’état.
        const jeton = this.partie.s.jetonTele;
        if (jeton) client.send("tele:jeton", { jeton } satisfies MessagesServeur["tele:jeton"]);
        this.partie.teleArrivee();
        // Une télé qui arrive ou revient reprend à l’étape en cours (état public : joueur actif, étape, pas restants).
        client.send("etat", this.partie.etatPublic());
        const vue = vueMiniJeuCourante(this.partie, { tele: true });
        if (vue) client.send("miniJeu:vue", vue);
        return;
      }
      const appareilId = options.appareilId as string;
      let profil = null;
      try {
        profil = await deps.persistance.profilAppareil(appareilId);
      } catch (e) {
        console.error("[persistance] profil de l’appareil :", e);
      }
      let entree;
      try {
        entree = this.partie.rejoindre(appareilId, profil);
      } catch (e) {
        if (e instanceof ErreurJeu) throw new ServerError(409, e.message);
        throw e;
      }
      if (entree.joueurId === null || entree.spectateur) {
        client.userData = { role: "spectateur" } satisfies DonneesClient;
        client.send("etat", this.partie.etatPublic());
        client.send("erreur", { code: "spectateur", message: "La partie est déjà bien avancée : tu la regardes, sans jouer." });
        return;
      }
      const id = entree.joueurId;
      // L’appareil reprend sa place : l’ancienne connexion, si elle existe encore, est fermée.
      const ancien = this.clientsParJoueur.get(id);
      this.clientsParJoueur.set(id, client);
      client.userData = { role: "joueur", joueurId: id } satisfies DonneesClient;
      this.journaliser("connexion", id, "téléphone connecté");
      if (ancien && ancien !== client) ancien.leave(CODE_FERMETURE_AUTRE_ONGLET, "Reconnecté depuis un autre onglet.");
      client.send("etat", this.partie.etatPublic());
      const prive = this.partie.etatPrive(id);
      if (prive) client.send("prive", prive);
      const vue = vueMiniJeuCourante(this.partie, { joueurId: id });
      if (vue) client.send("miniJeu:vue", vue);
    }

    onLeave(client: Client, code?: number): void {
      this.derniereActivite = Date.now();
      const donnees = client.userData as DonneesClient | undefined;
      if (donnees?.role === "tele") {
        this.journaliser("connexion", null, `déconnectée (${causeFermeture(code)})`);
        this.partie.teleDepart(!donnees.sansPlateau);
        return;
      }
      if (donnees?.role !== "joueur" || !donnees.joueurId) return;
      // Si l’appareil est déjà revenu sur une autre connexion, il n’y a rien à faire.
      if (this.clientsParJoueur.get(donnees.joueurId) !== client) return;
      this.clientsParJoueur.delete(donnees.joueurId);
      const volontaire = code === 4000; // CloseCode.CONSENTED
      this.journaliser("connexion", donnees.joueurId, `téléphone déconnecté (${causeFermeture(code)})`);
      this.partie.deconnecter(donnees.joueurId, volontaire);
    }

    private surveillerInactivite(): void {
      const maintenant = Date.now();
      const vide = this.clients.length === 0;
      const inactif = maintenant - this.derniereActivite;
      const phase = this.partie.s.phase;
      const limite = phase === "lobby" ? INACTIVITE_LOBBY_MS : INACTIVITE_PARTIE_MS;
      // Une partie en pause attend l’outil de secours, pas un joueur : le délai de retour ne court pas.
      if (!this.partie.repriseEnAttente || this.partie.enPause) this.vuePartieA = maintenant;
      if (vide && inactif > limite) void this.disconnect();
      // Lobby ou podium oubliés devant une télé allumée : la salle ferme quand même.
      else if ((phase === "lobby" || phase === "podium") && inactif > INACTIVITE_MAX_AVEC_TELE_MS) void this.disconnect();
      // Partie reprise où aucun humain n’est revenu : abandonnée (onDispose la marque « abandonnée »).
      else if (this.partie.repriseEnAttente && maintenant - this.vuePartieA > REPRISE_SANS_RETOUR_MS) {
        console.warn(`[salle] partie ${this.roomId} reprise sans retour d’aucun humain : abandonnée.`);
        void this.disconnect();
      }
    }

    onBeforeShutdown(): void {
      // Arrêt du serveur : les parties restent « en cours » en base pour être reprises au redémarrage.
      this.enArret = true;
      this.partie.transaction(() => this.partie.snapshotArret());
      super.onBeforeShutdown();
    }

    async onDispose(): Promise<void> {
      if (this.veille) clearInterval(this.veille);
      if (deps.parties?.get(this.roomId) === this.partie) deps.parties.delete(this.roomId);
      this.partie.arreter();
      if (!this.enArret && this.partie.s.phase !== "podium") {
        await deps.persistance.marquerAbandonnee(this.partie.s.partieId).catch((e) => console.error("[persistance] abandon :", e));
      }
      // Toutes les écritures de la partie (événements, instantanés, dont celui de l’arrêt) avant de rendre la main :
      // à l’arrêt du serveur, la persistance n’est fermée qu’ensuite (server.onShutdown).
      await this.fileEvenementsDb;
      await deps.persistance.attendre(this.partie.s.partieId).catch((e) => console.error("[persistance] attente des écritures :", e));
    }
  }
  return SallePartie;
}
