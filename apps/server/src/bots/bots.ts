// Bots du mode test : ils jouent seuls après un court délai aléatoire (dé, objets parfois, route, Blink, Station,
// mini-jeu). Ils passent par les mêmes méthodes publiques que les joueurs humains.
import type { IdObjet } from "@blink/shared";
import { ErreurJeu } from "../moteur/erreurs.js";
import { Alea, deriverGraine } from "../moteur/alea.js";
import { chronoMiniJeu, messageMiniJeu } from "../moteur/mini-jeu-moteur.js";
import { ciblesPossibles, objetsUtilisables } from "../moteur/objets-moteur.js";
import type { Partie } from "../moteur/partie.js";
import { routeParDefaut } from "../moteur/route-moteur.js";
import { fenetreStationOuverte, offresPourJoueur } from "../moteur/station-moteur.js";
import type { JoueurEtat } from "../moteur/types.js";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import { REGISTRE_OBJETS } from "../objets/index.js";

/** Nombre maximal de messages planifiés par bot et par mini-jeu. */
const MESSAGES_BOT_MAX = 50;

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
    if (p.s.phase !== "tour_joueur") return;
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
        p.planifierBot(this.delai(700, 1800), () => this.essayer(bot, () => p.agir(bot.id, { type: "acheter_blink", accepte: true })));
        break;
      case "station":
        if (fenetreStationOuverte(p, bot)) p.planifierBot(this.delai(1500, 5000), () => this.stationner(bot));
        break;
      default:
        break;
    }
  }

  /**
   * À appeler au début de la phase jeu du mini-jeu (ou quand un bot reprend une place). `strategieBot` (plusieurs
   * messages, délais depuis le début du jeu) est prioritaire sur `messageBot` (un seul message). Sans l’un ni l’autre,
   * le bot est « passif » : il ne joue pas (et `ctx.presents()` l’exclut). Une exception de `strategieBot` remonte
   * au moteur de mini-jeu, qui annule le tour.
   */
  planifierMiniJeu(seulement?: string): void {
    const p = this.p;
    if (!p.botsActifs) return;
    const mj = p.s.miniJeu;
    const module = mj ? REGISTRE_MINI_JEUX.get(mj.id) : undefined;
    if (!mj || !module || (!module.strategieBot && !module.messageBot)) return;
    const chrono = chronoMiniJeu(p);
    const dureeJeuMs = chrono?.dureeJeuMs ?? module.declaration.dureeJeuSecondes * 1000;
    const ecoule = chrono ? Math.max(0, dureeJeuMs - (chrono.finJeuA - p.horloge.maintenant())) : 0;
    const versJoueur = (j: JoueurEtat) => ({ id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: true });
    const fin = Math.max(2000, Math.min(module.declaration.dureeJeuSecondes * 600, 20_000));
    for (const bot of this.bots()) {
      if (!mj.participants.includes(bot.id)) continue;
      if (seulement !== undefined && bot.id !== seulement) continue;
      if (module.strategieBot) {
        const joueurs = p.joueursEnPriorite().filter((j) => mj.participants.includes(j.id)).map(versJoueur);
        const alea = new Alea(deriverGraine(mj.graine, 1000 + [...bot.id].reduce((somme, c) => (somme * 31 + c.charCodeAt(0)) | 0, 7)));
        const etapes = module.strategieBot({
          joueur: versJoueur(bot),
          joueurs,
          alea: { suivant: () => alea.suivant(), entier: (a, b) => alea.entier(a, b), choisir: (l) => alea.choisir(l) },
          dureeJeuMs,
          graine: mj.graine,
        });
        let i = 0;
        let lus = 0;
        for (const etape of etapes) {
          if (i >= MESSAGES_BOT_MAX || ++lus > 10 * MESSAGES_BOT_MAX) break;
          if (!etape || typeof etape.apresMs !== "number" || !Number.isFinite(etape.apresMs) || etape.apresMs > dureeJeuMs) continue;
          const delai = Math.max(Math.max(0, etape.apresMs) - ecoule, ecoule > 0 ? 1000 + i * 700 : 0);
          i++;
          p.planifierBot(delai, () => this.essayer(bot, () => messageMiniJeu(p, bot, etape.message)));
        }
        continue;
      }
      p.planifierBot(this.delai(1000, fin), () => {
        const message = module.messageBot?.(() => p.botRng.suivant(), versJoueur(bot));
        this.essayer(bot, () => messageMiniJeu(p, bot, message));
      });
    }
  }

  /**
   * Un humain vient de quitter la partie et un bot prend sa place : programme ce que ce bot doit faire dans l’étape
   * en cours, pour que la partie avance sans attendre le chrono du joueur parti.
   */
  reprendre(botId: string): void {
    this.planifierEtape(botId);
    if (this.p.s.phase === "mini_jeu" && this.p.s.miniJeu?.sousPhase === "jeu") this.planifierMiniJeu(botId);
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
    const utilisables = objetsUtilisables(p, bot);
    if (utilisables.length > 0 && p.botRng.suivant() < 0.35) {
      const objet = p.botRng.choisir(utilisables) as IdObjet;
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
    const direction = p.botRng.suivant() < 0.8 ? routeParDefaut(p, bot) : p.botRng.choisir(routes).suivante;
    this.essayer(bot, () => p.agir(bot.id, { type: "choisir_route", direction }));
  }

  /** Achète parfois un objet à la Station, en gardant de quoi payer un Blink, puis ferme. */
  private stationner(bot: JoueurEtat): void {
    const p = this.p;
    const reserve = Math.min(p.s.prixBlink, 10);
    const offres = offresPourJoueur(p, bot).filter((o) => o.achetable && bot.pieces - o.prix >= reserve);
    const choix = offres.length > 0 && p.botRng.suivant() < 0.6 ? p.botRng.choisir(offres) : null;
    if (choix) this.essayer(bot, () => p.agir(bot.id, { type: "station_acheter", objet: choix.objet }));
    this.essayer(bot, () => p.agir(bot.id, { type: "station_fermer" }));
  }
}
