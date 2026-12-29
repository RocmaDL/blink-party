// Attendre une décision sur le plateau (docs/superpowers/specs/2026-12-28-retours-soiree.md, §1). Aucun délai : c’est la table
// qui presse. Un joueur dont le téléphone est parti joue seul après `auto_absent` ; un endormi, c’est le Capitaine qui passe pour
// lui, au bout de `PASSER_APRES_MS` ; et si c’est le Capitaine qui dort, un autre joueur, au bout de `PASSER_CAPITAINE_APRES_MS`. Ce fichier est le seul à dire qui l’on attend, et ce que vaut une absence de réponse.
//
// Une étape qui pose une question appelle `attendreDecision`, puis n’a plus rien à programmer.
import { delaiPourPasser, dureeMs, type IdJoueur } from "@blink/shared";
import { repondreAttraction } from "./attraction-moteur.js";
import { attendusDuel, lancerDeDuel } from "./duel-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { doitRepondre, fermerChoix } from "./evenements-moteur.js";
import { repondreBlink, repondreHalte } from "./halte-moteur.js";
import type { Minuteur } from "./horloge.js";
import { lancerDeOrdre } from "./ordre-passage.js";
import type { Partie } from "./partie.js";
import { objetAChoisir, objetParDefaut } from "./recompenses.js";
import { choisirRoute, routeParDefaut } from "./route-moteur.js";
import { fenetreStationOuverte, fermerStationJoueur } from "./station-moteur.js";
import { lancerDeTour } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

/** Joueur humain déconnecté : il ne répond plus (les bots sont pilotés par le gestionnaire de bots). */
export function estAbsent(j: JoueurEtat): boolean {
  return !j.estBot && !j.connecte;
}

/** Joueurs dont on attend une décision sur le plateau, maintenant. Vide pendant que la télé joue une scène. */
export function joueursAttendus(p: Partie): JoueurEtat[] {
  if (p.attenteTele) return [];
  const { phase } = p.s;
  if (phase === "ordre_passage") return p.s.ordreAttendus.map((id) => p.joueur(id));
  if (phase === "annonce_tour") return p.actifs().filter((j) => !estAbsent(j) && doitRepondre(p, j));
  if (phase === "recompenses") {
    const id = objetAChoisir(p);
    return id ? [p.joueur(id)] : [];
  }
  if (phase !== "tour_joueur" || !p.s.joueurActifId) return [];
  if (p.s.etape === "duel") return attendusDuel(p);
  const j = p.joueur(p.s.joueurActifId);
  return doitDecider(p, j) ? [j] : [];
}

function doitDecider(p: Partie, j: JoueurEtat): boolean {
  switch (p.s.etape) {
    case "choix":
      return j.tour.de === null && !j.tour.lancerDemande; // un dé frappé n’attend plus que les paris
    case "route":
      return j.tour.routes.length > 0;
    case "blink":
      return !!p.s.blinkPropose;
    case "halte":
      return !!p.s.halte;
    case "station":
      return fenetreStationOuverte(p, j);
    case "attraction":
      return !!p.s.attraction?.ouverte;
    default:
      return false;
  }
}

/** Une question vient de s’ouvrir : note l’heure, fait jouer les absents et les bots. */
export function attendreDecision(p: Partie): void {
  p.s.attenteDepuis = p.horloge.maintenant();
  p.s.phaseFinA = null;
  planifierAbsents(p);
  p.bots.planifierEtape();
  p.signaler();
}

/** Un bot répond en moins de 6 s. Passé ce temps, il est en panne : la table n’attend pas que le Capitaine s’en aperçoive. */
const BOT_MUET_MS = 20_000;

/** (Re)programme le coup des absents. À rappeler quand un joueur attendu part ou revient ; l’attente, elle, garde son heure. */
export function planifierAbsents(p: Partie): void {
  for (const m of p.minuteursAttente) m.annuler();
  const attendus = joueursAttendus(p);
  const jouerSeul = (ms: number, qui: (j: JoueurEtat) => boolean): Minuteur[] =>
    attendus.some(qui) ? [p.planifier(ms, () => jouerDefaut(p, qui))] : [];
  // Après un redémarrage du serveur, les téléphones reviennent un par un : le premier ne fait pas jouer les autres d’office.
  const absent = Math.max(dureeMs("auto_absent"), p.graceJusquA - p.horloge.maintenant());
  p.minuteursAttente = [...jouerSeul(absent, estAbsent), ...(p.botsActifs ? jouerSeul(BOT_MUET_MS, (j) => j.estBot) : [])];
}

/** Joue le choix par défaut des joueurs attendus (`garder` : une partie d’entre eux). Renvoie faux si l’on n’attendait personne. */
export function jouerDefaut(p: Partie, garder: (j: JoueurEtat) => boolean = () => true): boolean {
  const tous = joueursAttendus(p);
  const attendus = tous.filter(garder);
  if (attendus.length === 0) return false;
  if (p.s.phase === "annonce_tour") {
    // Un vote se ferme d’un coup : les autres réponses comptent, celles qui manquent valent le choix par défaut. Tant que
    // quelqu’un d’autre réfléchit, on ne lui coupe donc pas la parole : le bot muet est relancé.
    if (attendus.length === tous.length) fermerChoix(p);
    else {
      p.bots.planifierEtape();
      planifierAbsents(p);
    }
  } else for (const j of attendus) deciderPour(p, j);
  return true;
}

function deciderPour(p: Partie, j: JoueurEtat): void {
  if (p.s.phase === "ordre_passage") return lancerDeOrdre(p, j);
  if (p.s.phase === "recompenses") return objetParDefaut(p);
  switch (p.s.etape) {
    case "choix":
      return lancerDeTour(p, j);
    case "route":
      return choisirRoute(p, j, routeParDefaut(p, j));
    case "blink":
      return repondreBlink(p, j, false);
    case "halte":
      return repondreHalte(p, j, false);
    case "station":
      return fermerStationJoueur(p, j);
    case "attraction":
      return repondreAttraction(p, j, "passer");
    case "duel":
      return lancerDeDuel(p, j);
    default:
      return;
  }
}

/** Attente montrée à tous : le téléphone du Capitaine en déduit quand proposer de passer. */
export function attentePublique(p: Partie): { joueurs: string[]; depuis: number } | null {
  const joueurs = joueursAttendus(p).map((j) => j.id);
  return joueurs.length > 0 ? { joueurs, depuis: p.s.attenteDepuis ?? p.horloge.maintenant() } : null;
}

/** Le Capitaine joue à la place de ceux que l’on attend ; un autre joueur, si c’est le Capitaine qui dort (message `capitaine:passer`). */
export function passerAttente(p: Partie, joueurId: IdJoueur): void {
  const attente = attentePublique(p);
  const delai = delaiPourPasser(joueurId, p.s.capitaineId, attente?.joueurs ?? []);
  if (delai === null) throw new ErreurJeu("pas_capitaine", "Seul le Capitaine peut faire ça.");
  if (!attente) throw new ErreurJeu("hors_phase", "On n’attend personne en ce moment.");
  const reste = Math.ceil((attente.depuis + delai - p.horloge.maintenant()) / 1000);
  if (reste > 0) throw new ErreurJeu("trop_tot", `Laisse-lui encore ${reste} seconde${reste > 1 ? "s" : ""}.`);
  jouerDefaut(p);
}
