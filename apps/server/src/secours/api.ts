// Commandes de l’outil de secours : elles trouvent la partie et le joueur, vérifient la forme de la demande, puis la
// confient au moteur (moteur/secours.ts). Chaque commande qui modifie rend l’avant et l’après, et accepte `essai` :
// montrer sans faire.
import { ErreurJeu } from "../moteur/erreurs.js";
import type { Partie } from "../moteur/partie.js";
import {
  diagnostiquer,
  ficheJoueur,
  fichePlateau,
  plateauCorrigeable,
  lireInterventions,
  listerSauvegardes,
  mettreEnPause,
  nomJoueur,
  nommerMoment,
  preparerAnnulation,
  preparerBlink,
  preparerConfier,
  preparerCorrection,
  preparerMessage,
  preparerPassage,
  preparerPlateau,
  preparerRendre,
  preparerRetour,
  reprendre,
  simplifier,
  type FaconDePasser,
} from "../moteur/secours.js";
import type { EtatMoteur, JoueurEtat } from "../moteur/types.js";
import type { ErreurVue } from "./erreurs.js";
import { lireJournal } from "./journal.js";

export interface ContexteSecours {
  parties: ReadonlyMap<string, Partie>;
  erreurs: readonly ErreurVue[];
}

type Demande = Record<string, unknown>;

export class ErreurDemande extends Error {}

// ---------- Lecture de la demande ----------

function texte(d: Demande, cle: string, max = 500): string | undefined {
  const v = d[cle];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string" || v.length > max) throw new ErreurDemande(`« ${cle} » doit être un texte de ${max} caractères au plus.`);
  return v;
}

function texteExige(d: Demande, cle: string): string {
  const v = texte(d, cle)?.trim();
  if (!v) throw new ErreurDemande(`Il manque « ${cle} ».`);
  return v;
}

function nombre(d: Demande, cle: string): number | undefined {
  const v = d[cle];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isSafeInteger(v)) throw new ErreurDemande(`« ${cle} » doit être un nombre entier.`);
  return v;
}

function textes(d: Demande, cle: string): string[] | undefined {
  const v = d[cle];
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length > 10 || !v.every((x) => typeof x === "string" && x.length <= 60)) throw new ErreurDemande(`« ${cle} » doit être une liste de noms.`);
  return v as string[];
}

function vraiFaux(d: Demande, cle: string): boolean {
  const v = d[cle];
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") throw new ErreurDemande(`« ${cle} » vaut vrai ou faux.`);
  return v;
}

/** Une partie reprise après un redémarrage, que personne n’a encore rouverte, est peut-être abandonnée : elle ne compte pas. */
const enJeu = (p: Partie): boolean => ["en_cours", "en_pause", "bloquee"].includes(diagnostiquer(p).situation);

/** La partie visée : celle du code, sinon la seule ouverte, sinon la seule en cours. Dans le doute, on demande. */
function trouverPartie(c: ContexteSecours, d: Demande): Partie {
  const code = texte(d, "partie", 20)?.trim().toUpperCase();
  const toutes = [...c.parties.values()];
  if (code) {
    const p = c.parties.get(code);
    if (p) return p;
    throw new ErreurDemande(toutes.length === 0 ? "Aucune partie n’est ouverte." : `Aucune partie ne porte le code ${code}. Parties ouvertes : ${[...c.parties.keys()].join(", ")}.`);
  }
  if (toutes.length === 0) throw new ErreurDemande("Aucune partie n’est ouverte.");
  if (toutes.length === 1) return toutes[0] as Partie;
  const enCours = toutes.filter(enJeu);
  if (enCours.length === 1) return enCours[0] as Partie;
  throw new ErreurDemande(`Plusieurs parties sont ouvertes : ${toutes.map((p) => `${p.s.code} (${nommerMoment(p.s)})`).join(" ; ")}. Précise le code de la partie.`);
}

function trouverJoueur(p: Partie, d: Demande): JoueurEtat {
  const voulu = texteExige(d, "joueur");
  const cle = simplifier(voulu);
  const joueurs = p.s.joueurs;
  const exact = joueurs.filter((j) => j.id === voulu || simplifier(nomJoueur(j)) === cle);
  const proches = exact.length > 0 ? exact : joueurs.filter((j) => cle.length >= 2 && simplifier(nomJoueur(j)).startsWith(cle));
  if (proches.length === 1) return proches[0] as JoueurEtat;
  const noms = (proches.length > 1 ? proches : joueurs).map((j) => `${nomJoueur(j)} (${j.id})`).join(", ");
  throw new ErreurDemande(proches.length > 1 ? `Plusieurs joueurs s’appellent « ${voulu} » : ${noms}. Donne l’identifiant.` : `Aucun joueur ne s’appelle « ${voulu} ». Joueurs : ${noms}.`);
}

// ---------- Ce qu’on rend ----------

export function resumer(p: Partie) {
  const s = p.s;
  const rangs = new Map(p.classement().map((j, i) => [j.id, i + 1]));
  const actif = s.phase === "tour_joueur" ? s.joueurActifId : null;
  return {
    code: s.code,
    moment: nommerMoment(s),
    diagnostic: diagnostiquer(p),
    pause: s.pause ? { depuis: s.pause.depuis, message: s.pause.message, par: s.pause.par ?? "secours" } : null,
    joueurs: s.joueurs.map((j) => ({
      id: j.id,
      pseudo: nomJoueur(j),
      rang: s.fin?.classement.find((c) => c.joueurId === j.id)?.rang ?? rangs.get(j.id) ?? null,
      ...ficheJoueur(p, j),
      role: j.confie ? ("confie" as const) : j.estBot ? ("bot" as const) : ("humain" as const),
      telephone: j.confie ? j.confie.connecte : j.estBot ? null : j.connecte,
      aLaMain: actif === j.id,
      capitaine: s.capitaineId === j.id,
      retire: j.retire,
    })),
    blink: s.caseBlink,
    plateau: plateauCorrigeable(p) && s.phase !== "lobby" ? fichePlateau(p) : null,
    miniJeu: s.phase === "mini_jeu" && s.miniJeu ? { id: s.miniJeu.id, etape: s.miniJeu.sousPhase } : null,
    evenement: s.evenement ? s.evenement.nom : null,
    teles: p.nbTeles,
    interventions: lireInterventions(p).slice(-5).map(({ numero, heure, texte, annulee, inverse }) => ({ numero, heure, texte, annulee, annulable: inverse !== null && !annulee })),
    derniereSauvegarde: listerSauvegardes(p).at(-1) ?? null,
  };
}

/** État à joindre à un bug : tout pour rejouer, sans le jeton de la télé ni les identifiants d’appareils. */
function anonymiser(etat: EtatMoteur): EtatMoteur {
  const copie = JSON.parse(JSON.stringify(etat)) as EtatMoteur;
  delete copie.jetonTele;
  for (const j of copie.joueurs) if (j.appareilId) j.appareilId = `appareil-${j.id}`;
  return copie;
}

export function dossier(c: ContexteSecours, p: Partie) {
  const point = p.lirePointReprise();
  return {
    heure: p.horloge.reelle(),
    code: p.s.code,
    moment: nommerMoment(p.s),
    diagnostic: diagnostiquer(p),
    journal: lireJournal(p, 80),
    erreurs: c.erreurs.slice(-15),
    /** À donner à `Partie.restaurer` pour rejouer depuis le début du tour ou de la phase. */
    sauvegarde: point ? anonymiser(point) : null,
    /** L’état exact au moment de la note, au milieu du tour. */
    etat: anonymiser(p.s),
  };
}

// ---------- Commandes ----------

/** Une modification : ce qu’elle montre, et comment la faire. */
interface Modification {
  effet: string;
  avant?: unknown;
  apres?: unknown;
  /** Précisions propres à la commande. */
  plus?: Record<string, unknown>;
  faire(): void;
}

type Preparer = (p: Partie, d: Demande) => Modification;

const FACONS: readonly string[] = ["suite", "rejouer", "sauter"];

const MODIFICATIONS: Record<string, Preparer> = {
  pause: (p, d) => {
    const message = texte(d, "message")?.trim() || null;
    if (p.s.phase === "lobby" || p.s.phase === "podium") mettreEnPause(p, message); // lève le refus qui convient
    if (message) preparerMessage(p, message); // même contrôle que pour tout ce qui s’affiche à la télé
    return { effet: p.enPause ? "La partie est déjà en pause : la phrase affichée change." : "La partie se met en pause : tous les chronos s’arrêtent.", faire: () => mettreEnPause(p, message) };
  },
  reprendre: (p) => {
    if (!p.enPause) throw new ErreurJeu("secours", "La partie n’est pas en pause.");
    return { effet: "La partie reprend : les chronos repartent avec le temps qui leur restait.", faire: () => reprendre(p) };
  },
  corriger: (p, d) => {
    const j = trouverJoueur(p, d);
    const objetsAjoutes = textes(d, "objetsAjoutes");
    const objetsRetires = textes(d, "objetsRetires");
    const pieces = nombre(d, "pieces");
    const blinks = nombre(d, "blinks");
    const ou = texte(d, "case", 20);
    const prep = preparerCorrection(p, {
      joueurId: j.id,
      ...(pieces !== undefined ? { pieces } : {}),
      ...(blinks !== undefined ? { blinks } : {}),
      ...(objetsAjoutes ? { objetsAjoutes } : {}),
      ...(objetsRetires ? { objetsRetires } : {}),
      ...(ou !== undefined ? { case: ou } : {}),
    });
    return { effet: prep.annonce, avant: prep.avant, apres: prep.apres, plus: { joueur: nomJoueur(j) }, faire: () => void prep.appliquer() };
  },
  blink: (p, d) => {
    const prep = preparerBlink(p, texteExige(d, "case"));
    return { effet: prep.annonce, avant: prep.avant, apres: prep.apres, faire: () => void prep.appliquer() };
  },
  plateau: (p, d) => {
    const citerne = nombre(d, "citerne");
    const ou = texte(d, "pousse", 20);
    const retirer = vraiFaux(d, "retirer");
    if (citerne === undefined && ou === undefined) throw new ErreurDemande("Dis quoi corriger : « citerne » (son total) ou « pousse » (sa case).");
    const prep = preparerPlateau(p, {
      ...(citerne !== undefined ? { citerne } : {}),
      ...(ou !== undefined ? { pousse: { case: ou, joueurId: retirer ? null : trouverJoueur(p, d).id } } : {}),
    });
    return { effet: prep.annonce, avant: prep.avant, apres: prep.apres, faire: () => void prep.appliquer() };
  },
  annuler: (p, d) => {
    const prep = preparerAnnulation(p, nombre(d, "numero"));
    return { effet: `Annulation de : ${prep.intervention.texte}`, avant: prep.avant, apres: prep.apres, faire: () => void prep.appliquer() };
  },
  passer: (p, d) => {
    const facon = texte(d, "facon") ?? "suite";
    if (!FACONS.includes(facon)) throw new ErreurDemande("« facon » vaut « suite », « rejouer » ou « sauter ».");
    const prep = preparerPassage(p, facon as FaconDePasser);
    return { effet: prep.effet, faire: () => void prep.appliquer() };
  },
  confier: (p, d) => {
    const prep = preparerConfier(p, trouverJoueur(p, d).id);
    return { effet: prep.effet, faire: () => void prep.appliquer() };
  },
  rendre: (p, d) => {
    const prep = preparerRendre(p, trouverJoueur(p, d).id);
    return { effet: prep.effet, faire: () => void prep.appliquer() };
  },
  revenir: (p, d) => {
    const numero = nombre(d, "numero");
    if (numero === undefined) throw new ErreurDemande("Il manque « numero », le numéro de la sauvegarde.");
    const nouveauxTirages = vraiFaux(d, "nouveauxTirages");
    const prep = preparerRetour(p, numero, nouveauxTirages);
    return {
      effet: `Retour en arrière : ${prep.sauvegarde.texte}. La partie reste en pause jusqu’à la reprise.`,
      plus: { sauvegarde: prep.sauvegarde, ecarts: prep.ecarts, correctionsPerdues: prep.correctionsPerdues, nouveauxTirages },
      faire: () => void prep.appliquer(),
    };
  },
  message: (p, d) => {
    const prep = preparerMessage(p, texteExige(d, "texte"));
    return { effet: `La télé affiche : ${prep.texte}`, faire: () => void prep.appliquer() };
  },
};

const LECTURES: Record<string, (c: ContexteSecours, d: Demande) => unknown> = {
  parties: (c) => [...c.parties.values()].map((p) => ({ code: p.s.code, moment: nommerMoment(p.s), situation: diagnostiquer(p).situation, joueurs: p.s.joueurs.map(nomJoueur) })),
  voir: (c, d) => resumer(trouverPartie(c, d)),
  journal: (c, d) => {
    const p = trouverPartie(c, d);
    const n = nombre(d, "nombre") ?? 30;
    return { code: p.s.code, moment: nommerMoment(p.s), lignes: lireJournal(p, Math.min(150, Math.max(1, n)), texte(d, "mot", 60)), erreurs: c.erreurs.slice(-5) };
  },
  sauvegardes: (c, d) => {
    const p = trouverPartie(c, d);
    return { code: p.s.code, moment: nommerMoment(p.s), sauvegardes: listerSauvegardes(p) };
  },
  dossier: (c, d) => dossier(c, trouverPartie(c, d)),
};

export const COMMANDES: readonly string[] = [...Object.keys(LECTURES), ...Object.keys(MODIFICATIONS)];

/**
 * Exécute une commande. Le moteur tourne sur un seul fil et chaque commande est synchrone : elle passe entre deux actions
 * des joueurs, jamais au milieu d’une.
 */
export function executerCommande(c: ContexteSecours, d: Demande): unknown {
  const commande = texte(d, "commande", 40) ?? "";
  const lire = Object.hasOwn(LECTURES, commande) ? LECTURES[commande] : undefined;
  if (lire) return lire(c, d);
  const preparer = Object.hasOwn(MODIFICATIONS, commande) ? MODIFICATIONS[commande] : undefined;
  if (!preparer) throw new ErreurDemande(`Commande inconnue. Commandes : ${COMMANDES.join(", ")}.`);
  const p = trouverPartie(c, d);
  const essai = vraiFaux(d, "essai");
  const m = preparer(p, d);
  const avant = essai ? null : dossier(c, p);
  if (!essai) m.faire();
  return {
    code: p.s.code,
    fait: !essai,
    effet: m.effet,
    ...(m.avant !== undefined ? { avant: m.avant, apres: m.apres } : {}),
    ...m.plus,
    moment: nommerMoment(p.s),
    diagnostic: diagnostiquer(p),
    ...(avant ? { dossier: avant } : {}),
  };
}
