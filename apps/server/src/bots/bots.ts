// Bots du mode test : ils jouent seuls après un court délai aléatoire (dé, objets parfois, route, Blink, Station,
// mini-jeu). Ils passent par les mêmes méthodes publiques que les joueurs humains.
import type { IdObjet } from "@blink/shared";
import { ErreurJeu } from "../moteur/erreurs.js";
import { messageMiniJeu } from "../moteur/mini-jeu-moteur.js";
import { ciblesPossibles, objetsUtilisables } from "../moteur/objets-moteur.js";
import type { Partie } from "../moteur/partie.js";
import { routeParDefaut } from "../moteur/route-moteur.js";
import { fenetreStationOuverte, offresPourJoueur } from "../moteur/station-moteur.js";
import type { JoueurEtat } from "../moteur/types.js";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import { REGISTRE_OBJETS } from "../objets/index.js";

export class GestionnaireBots {
  constructor(private readonly p: Partie) {}

  private delai(min = this.p.durees.botDelaiMinMs, max = this.p.durees.botDelaiMaxMs): number {
    return this.p.botRng.entier(min, max);
  }

  private bots(): JoueurEtat[] {
    return this.p.actifs().filter((j) => j.estBot);
  }

  /** À appeler à chaque entrée de phase : programme ce que chaque bot va faire dans cette phase. */
  planifierPhase(): void {
    const p = this.p;
    if (!p.botsActifs) return;
    for (const bot of this.bots()) {
      switch (p.s.phase) {
        case "objets_de":
          p.planifierBot(this.delai(), () => this.lancerDe(bot));
          break;
        case "route":
          if (bot.tour.routes.length > 1) p.planifierBot(this.delai(), () => this.choisirRoute(bot));
          break;
        case "resolution":
          if (fenetreStationOuverte(p, bot)) p.planifierBot(this.delai(1500, 5000), () => this.stationner(bot));
          break;
        default:
          break;
      }
    }
  }

  /** À appeler au début de la phase jeu du mini-jeu. */
  planifierMiniJeu(): void {
    const p = this.p;
    if (!p.botsActifs) return;
    const mj = p.s.miniJeu;
    const module = mj ? REGISTRE_MINI_JEUX.get(mj.id) : undefined;
    if (!mj || !module?.messageBot) return;
    const fin = Math.max(2000, Math.min(module.declaration.dureeJeuSecondes * 600, 20_000));
    for (const bot of this.bots()) {
      if (!mj.participants.includes(bot.id)) continue;
      p.planifierBot(this.delai(1000, fin), () => {
        const message = module.messageBot?.(() => p.botRng.suivant(), {
          id: bot.id,
          pseudo: bot.pseudo,
          avatar: bot.astre,
          couleur: bot.couleur,
          connecte: true,
        });
        this.essayer(bot, () => messageMiniJeu(p, bot, message));
      });
    }
  }

  private essayer(bot: JoueurEtat, fn: () => void): void {
    try {
      fn();
    } catch (e) {
      if (!(e instanceof ErreurJeu)) throw e;
      // Un refus (phase passée, objet impossible…) n’est pas grave pour un bot.
    }
  }

  private lancerDe(bot: JoueurEtat): void {
    const p = this.p;
    this.essayer(bot, () => p.agir(bot.id, { type: "lancer_de" }));
    p.planifierBot(this.delai(400, 1500), () => this.jouerObjet(bot));
  }

  /** Utilise parfois un objet (une chance sur trois), puis se déclare prêt. */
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
    p.planifierBot(this.delai(300, 800), () => this.essayer(bot, () => p.agir(bot.id, { type: "pret" })));
  }

  private choisirRoute(bot: JoueurEtat): void {
    const p = this.p;
    const routes = bot.tour.routes;
    const direction = p.botRng.suivant() < 0.8 ? routeParDefaut(p, bot) : (p.botRng.choisir(routes).arrivee);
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
