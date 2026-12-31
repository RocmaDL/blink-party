// Bots du mode test : ils jouent seuls après un court délai aléatoire (dé, objets parfois, route, Blink, Station,
// mini-jeu). Ils passent par les mêmes méthodes publiques que les joueurs humains.
import type { ActionJoueur, IdObjet } from "@blink/shared";
import { attractionAVisiter, attractionOuverte, choixBotAttraction, optionsAttraction } from "../moteur/attraction-moteur.js";
import { prixBlinkJoueur } from "../moteur/blink-moteur.js";
import { attendusDuel } from "../moteur/duel-moteur.js";
import { ErreurJeu } from "../moteur/erreurs.js";
import { choixBot, doitRepondre } from "../moteur/evenements-moteur.js";
import { chronoMiniJeu, messageMiniJeu, prevenirBotEnPanne, versJoueurMiniJeu } from "../moteur/mini-jeu-moteur.js";
import { ciblesPossibles, objetsUtilisables } from "../moteur/objets-moteur.js";
import type { Partie } from "../moteur/partie.js";
import { objetAChoisir } from "../moteur/recompenses.js";
import { vautLaPeineDePlanter } from "./graine-bot.js";
import { routeBot } from "./route-bot.js";
import { fenetreStationOuverte, offresPourJoueur } from "../moteur/station-moteur.js";
import type { JoueurEtat, MiniJeuEtat } from "../moteur/types.js";
import { PiloteBots } from "../mini-jeux/pilote-bots.js";
import { REGISTRE_OBJETS } from "../objets/index.js";

const joue = (mj: MiniJeuEtat): boolean => mj.sousPhase === "jeu" || mj.sousPhase === "entrainement";

export class GestionnaireBots {
  constructor(private readonly p: Partie) {}

  private delai(min = this.p.durees.botDelaiMinMs, max = this.p.durees.botDelaiMaxMs): number {
    return this.p.botRng.entier(min, max);
  }

  private bots(): JoueurEtat[] {
    return this.p.actifs().filter((j) => j.estBot);
  }

  /**
   * À appeler à chaque entrée d’une étape qui attend un joueur (et au dé d’ordre de passage) : programme ce que les
   * bots vont faire. Seul le bot dont c’est le tour agit pendant `tour_joueur`.
   */
  planifierEtape(seulement?: string): void {
    const p = this.p;
    if (!p.botsActifs) return;
    if (p.s.phase === "ordre_passage") {
      for (const bot of this.bots()) {
        if (seulement !== undefined && bot.id !== seulement) continue;
        if (p.s.ordreAttendus.includes(bot.id)) p.planifierBot(this.delai(), () => this.essayer(bot, () => p.agir(bot.id, { type: "lancer_de" })));
      }
      return;
    }
    if (p.s.phase === "annonce_tour") {
      // Événement à choix : chaque bot répond seul, à son rythme.
      for (const bot of this.bots()) {
        if (seulement !== undefined && bot.id !== seulement) continue;
        if (!doitRepondre(p, bot)) continue;
        p.planifierBot(this.delai(1500, 6000), () => {
          const option = choixBot(p, bot);
          if (option !== null) this.essayer(bot, () => p.agir(bot.id, { type: "repondre_evenement", option }));
        });
      }
      return;
    }
    if (p.s.phase === "recompenses") {
      // Un humain a gagné, puis laissé sa place à un bot avant de choisir son objet.
      const bot = this.bots().find((j) => j.id === objetAChoisir(p));
      const objet = p.s.recompenses?.propositions[0];
      if (bot && objet) p.planifierBot(this.delai(), () => this.essayer(bot, () => p.agir(bot.id, this.objetGratuit(bot, objet))));
      return;
    }
    if (p.s.phase !== "tour_joueur") return;
    if (p.s.etape === "duel") {
      // Le duel attend deux joueurs, dont l’un n’est pas le joueur actif.
      for (const bot of attendusDuel(p)) {
        if (!bot.estBot || (seulement !== undefined && bot.id !== seulement)) continue;
        p.planifierBot(this.delai(700, 2200), () => this.essayer(bot, () => p.agir(bot.id, { type: "lancer_de" })));
      }
      return;
    }
    const bot = this.bots().find((j) => j.id === p.s.joueurActifId);
    if (!bot || (seulement !== undefined && bot.id !== seulement)) return;
    switch (p.s.etape) {
      case "choix":
        p.planifierBot(this.delai(), () => this.jouerObjet(bot));
        break;
      case "route":
        p.planifierBot(this.delai(1000, 2500), () => this.choisirRoute(bot));
        break;
      case "blink":
        if (p.s.blinkPropose) p.planifierBot(this.delai(1000, 2500), () => this.essayer(bot, () => p.agir(bot.id, { type: "repondre_blink", acheter: true })));
        break;
      case "halte":
        if (p.s.halte) p.planifierBot(this.delai(800, 2000), () => this.essayer(bot, () => p.agir(bot.id, { type: "repondre_halte", entrer: this.veutEntrer(bot) })));
        break;
      case "station":
        if (fenetreStationOuverte(p, bot)) p.planifierBot(this.delai(1500, 5000), () => this.stationner(bot));
        break;
      case "attraction":
        if (attractionOuverte(p, bot)) p.planifierBot(this.delai(1500, 4000), () => this.essayer(bot, () => p.agir(bot.id, { type: "choisir_attraction", option: choixBotAttraction(p, bot) })));
        break;
      default:
        break;
    }
  }

  /** Pilote des bots du mini-jeu en cours, ou `null` hors de la phase jeu et de l’entraînement. */
  private pilote: PiloteBots | null = null;

  /** Une nouvelle instance du mini-jeu commence : ce que les bots faisaient (ou leurs pannes) dans la précédente est oublié. */
  oublierPilote(): void {
    this.pilote = null;
  }

  /**
   * À appeler au début de la phase jeu du mini-jeu, et de son entraînement. Ce que font les bots est écrit par l’auteur du
   * jeu (`module.bot`) ; ici, on leur montre leur téléphone et on envoie leurs messages par le même chemin que les humains.
   */
  planifierMiniJeu(): void {
    const p = this.p;
    const en = p.miniJeuEnCours;
    const mj = p.s.miniJeu;
    this.pilote = null;
    if (!p.botsActifs || !en || !mj) return;
    this.pilote = new PiloteBots({
      bot: en.module.bot,
      graine: chronoMiniJeu(p)?.graine ?? mj.graine,
      joueurs: () => p.joueursEnPriorite().filter((j) => mj.participants.includes(j.id)).map(versJoueurMiniJeu),
      vue: (id) => en.dernieresVues.get(id),
      reponse: () => en.instance.bonneReponse?.(),
      maintenant: () => p.horloge.maintenant(),
      finJeuA: () => (p.miniJeuEnCours === en && joue(mj) ? (chronoMiniJeu(p)?.finJeuA ?? null) : null),
      apres: (ms, rappel) => p.planifierBot(ms, rappel),
      envoyer: (id, message) => {
        const bot = p.trouver(id);
        if (bot?.estBot) this.essayer(bot, () => messageMiniJeu(p, bot, message));
      },
      panne: (id, e) => {
        console.error(`[mini-jeu] le bot de « ${mj.id} » a levé une exception (salle ${p.s.code}, ${id}) : il ne joue plus.`, e);
        // Le jeu n’attend plus ce bot : on le prévient comme d’un départ, pour qu’il ne reste pas bloqué sur lui.
        prevenirBotEnPanne(p, id);
      },
    });
    for (const bot of this.bots()) this.vueMiniJeu(bot.id);
  }

  /** Le téléphone d’un joueur vient de changer : si c’est un bot, il regarde. */
  vueMiniJeu(id: string): void {
    const mj = this.p.s.miniJeu;
    if (!this.pilote || !mj || !joue(mj) || !mj.participants.includes(id)) return;
    if (this.p.trouver(id)?.estBot) this.pilote.regarder(id);
  }

  /** Le code du bot de ce joueur a levé une exception pendant ce mini-jeu : on n’attend plus rien de lui. */
  enPanne(id: string): boolean {
    return this.pilote?.enPanne(id) ?? false;
  }

  /**
   * Un humain vient de quitter la partie et un bot prend sa place : programme ce que ce bot doit faire dans l’étape
   * en cours, pour que la partie avance sans attendre le chrono du joueur parti.
   */
  reprendre(botId: string): void {
    this.planifierEtape(botId);
    if (this.p.s.phase === "mini_jeu") this.vueMiniJeu(botId);
  }

  private essayer(bot: JoueurEtat, fn: () => void): void {
    try {
      fn();
    } catch (e) {
      if (!(e instanceof ErreurJeu)) throw e;
      // Un refus (phase passée, objet impossible…) n’est pas grave pour un bot.
    }
  }

  /** Utilise parfois un objet (une chance sur trois), puis lance le dé. */
  private jouerObjet(bot: JoueurEtat): void {
    const p = this.p;
    const utilisables = objetsUtilisables(p, bot).filter((o) => o !== "graine" || !bot.position || vautLaPeineDePlanter(p, bot.id, bot.position));
    // Une Graine plantable est presque toujours plantée : elle rapporte dès le tour suivant.
    const plante = utilisables.includes("graine") && p.botRng.suivant() < 0.8;
    if (plante || (utilisables.length > 0 && p.botRng.suivant() < 0.35)) {
      const objet: IdObjet = plante ? "graine" : p.botRng.choisir(utilisables);
      const module = REGISTRE_OBJETS.get(objet);
      this.essayer(bot, () => {
        if (module?.cible === "joueur") {
          const cibles = ciblesPossibles(p, bot);
          if (cibles.length === 0) return;
          p.agir(bot.id, { type: "utiliser_objet", objet, cible: p.botRng.choisir(cibles) });
        } else if (objet === "de_choisi") {
          p.agir(bot.id, { type: "utiliser_objet", objet, valeur: p.botRng.entier(3, 6) });
        } else {
          p.agir(bot.id, { type: "utiliser_objet", objet });
        }
      });
    }
    p.planifierBot(this.delai(300, 800), () => this.essayer(bot, () => p.agir(bot.id, { type: "lancer_de" })));
  }

  private choisirRoute(bot: JoueurEtat): void {
    const p = this.p;
    const routes = bot.tour.routes;
    if (routes.length === 0) return;
    const direction = p.botRng.suivant() < 0.85 ? routeBot(p, bot) : p.botRng.choisir(routes).suivante;
    this.essayer(bot, () => p.agir(bot.id, { type: "choisir_route", direction }));
  }

  private objetGratuit(bot: JoueurEtat, objet: IdObjet): ActionJoueur {
    const plein = bot.inventaire.length >= this.p.reglages.inventaire_max;
    return plein ? { type: "refuser_objet_gratuit" } : { type: "choisir_objet_gratuit", objet };
  }

  /** Ce qu’un bot garde en poche : le prix de son Blink dès qu’il peut le payer, dix pièces sinon. */
  private reserve(bot: JoueurEtat): number {
    const prix = prixBlinkJoueur(this.p, bot);
    return bot.pieces >= prix ? prix : 10;
  }

  /** Une halte : oui s’il a de quoi y faire quelque chose sans toucher à sa réserve, une fois sur deux sinon. */
  private veutEntrer(bot: JoueurEtat): boolean {
    const p = this.p;
    const attraction = attractionAVisiter(p, bot, bot.position ?? "");
    const prix = attraction
      ? optionsAttraction(p, bot, attraction).flatMap((o) => (o.disponible ? [o.prix ?? 0] : []))
      : offresPourJoueur(p, bot).flatMap((o) => (o.achetable ? [o.prix] : []));
    return prix.some((x) => x === 0 || bot.pieces - x >= this.reserve(bot)) || p.botRng.suivant() < 0.5;
  }

  /** Achète parfois un objet à la Station, puis ferme. */
  private stationner(bot: JoueurEtat): void {
    const p = this.p;
    const reserve = this.reserve(bot);
    const offres = offresPourJoueur(p, bot).filter((o) => o.achetable && bot.pieces - o.prix >= reserve);
    const choix = offres.length > 0 && p.botRng.suivant() < 0.6 ? p.botRng.choisir(offres) : null;
    if (choix) this.essayer(bot, () => p.agir(bot.id, { type: "station_acheter", objet: choix.objet }));
    this.essayer(bot, () => p.agir(bot.id, { type: "station_fermer" }));
  }
}
