// Vérification d’un module de mini-jeu (déclaration, bot, forme des messages), faite à l’enregistrement (démarrage du
// serveur) et par le banc de conformité. Un module incomplet est refusé avec un message qui dit quoi écrire : mieux
// vaut un échec au démarrage qu’un mini-jeu qui plante, ou des bots muets, au milieu d’une partie.
import { DUREES } from "../moteur/reglages.js";
import { VERSION_CONTRAT, type Besoin, type DeclarationMiniJeu, type ModuleMiniJeu, type Traductions } from "./contrat.js";

export const BESOINS_CONNUS: readonly Besoin[] = ["audioTele", "saisieTexte", "camera", "micro", "capteurs"];

/**
 * Capacités de l’hôte (le site web) : un mini-jeu n’est tirable que si tous ses `besoins` sont dans cette liste.
 * Aujourd’hui le web gère la saisie de texte et le son de la télé ; pas la caméra, le micro ni les capteurs.
 */
export const CAPACITES_HOTE: readonly Besoin[] = ["audioTele", "saisieTexte"];

/** Un mini-jeu dure au moins 5 minutes, explication et résultats non compris (règle de Rocma, 22/12/2026). */
export const DUREE_JEU_MIN_S = 300;
/** Plafond du mini-jeu tout compris. Le jeu prend ce qui reste une fois ôtés l’explication et les résultats : 390 s. */
export const DUREE_TOTALE_MAX_S = 420;
const DUREE_HORS_JEU_S = (DUREES.introMiniJeuMs + DUREES.resultatsMiniJeuMs) / 1000;
export const DUREE_JEU_MAX_S = DUREE_TOTALE_MAX_S - DUREE_HORS_JEU_S;

/**
 * Durée de la phase jeu (ms) : celle de la déclaration, dans le plafond commun. `introMs` et `resultatsMs` sont les
 * vraies durées de la partie. Même calcul pour le moteur et pour l’hôte local.
 */
export function dureeJeuMs(decl: DeclarationMiniJeu, introMs: number, resultatsMs: number): number {
  const plafond = Math.min(decl.dureeMaxSecondes, DUREE_TOTALE_MAX_S) * 1000;
  return Math.max(5000, Math.min(decl.dureeJeuSecondes * 1000, plafond - introMs - resultatsMs));
}

/** Durée (ms) avant laquelle le jeu ne se termine pas : 5 minutes, ou la même part d’une phase raccourcie par un essai. */
export function dureeMinimaleMs(decl: DeclarationMiniJeu, jeuMs: number): number {
  return Math.min(DUREE_JEU_MIN_S * 1000, Math.floor((jeuMs * DUREE_JEU_MIN_S) / decl.dureeJeuSecondes));
}

/**
 * Le jeu se termine maintenant : phrase à journaliser s’il est trop court, sinon `null`. Trois cas sont permis : plus
 * personne à attendre, mini-jeu passé ou annulé (il ne se termine pas par `jeuTermine`), phase raccourcie par un essai.
 */
export function finTropTot(decl: DeclarationMiniJeu, etat: { jeuMs: number; finAuPlusTotA: number | null; maintenant: number; presents: number }): string | null {
  if (etat.finAuPlusTotA === null || etat.presents === 0 || etat.jeuMs < decl.dureeJeuSecondes * 1000) return null;
  const manque = Math.ceil((etat.finAuPlusTotA - etat.maintenant) / 1000);
  return manque <= 0 ? null : `« ${decl.id} » s’est terminé ${manque} s avant les 5 minutes, avec des joueurs présents : il lui faut des manches de plus (ctx.finAuPlusTotA(), src/mini-jeux/manches.ts).`;
}

export const MESSAGE_MAX_OCTETS = 2048;
export const VUE_MAX_OCTETS = 16_384;
export const DEBIT_MAX_MESSAGES_PAR_SECONDE = 10;

export function besoinsCouverts(decl: DeclarationMiniJeu, capacites: readonly Besoin[] = CAPACITES_HOTE): boolean {
  return decl.besoins.every((b) => capacites.includes(b));
}

function entierDans(v: unknown, min: number, max: number): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function texteOk(t: Traductions | undefined): boolean {
  return !!t && typeof t.fr === "string" && t.fr.trim().length > 0;
}

/** Liste des problèmes de la déclaration (vide si elle est valide). */
export function verifierDeclaration(decl: DeclarationMiniJeu): string[] {
  const e: string[] = [];
  if (typeof decl.id !== "string" || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(decl.id) || decl.id.length > 40) {
    e.push("id : identifiant en kebab-case attendu (minuscules, chiffres, tirets, 40 caractères au plus)");
  }
  if (decl.contrat !== undefined && decl.contrat !== VERSION_CONTRAT) e.push(`contrat : seule la version ${VERSION_CONTRAT} existe`);
  if (decl.absent !== undefined && decl.absent !== "dernier" && decl.absent !== "valeur_par_defaut") {
    e.push('absent : "dernier" ou "valeur_par_defaut"');
  }
  for (const [nom, t] of [["nom", decl.nom], ["regleEnUnePhrase", decl.regleEnUnePhrase], ["rappelEnUnePhrase", decl.rappelEnUnePhrase], ["regleDepartage", decl.regleDepartage]] as const) {
    if (!texteOk(t)) e.push(`${nom} : texte français obligatoire`);
  }
  if (!entierDans(decl.joueursMin, 3, 8)) e.push("joueursMin : entier de 3 à 8");
  if (!entierDans(decl.joueursMax, 3, 8)) e.push("joueursMax : entier de 3 à 8");
  if (entierDans(decl.joueursMin, 3, 8) && entierDans(decl.joueursMax, 3, 8) && decl.joueursMin > decl.joueursMax) {
    e.push("joueursMin ne peut pas dépasser joueursMax");
  }
  const jeuS = decl.dureeJeuSecondes;
  const totalS = decl.dureeMaxSecondes;
  if (typeof jeuS !== "number" || !Number.isFinite(jeuS)) {
    e.push(`dureeJeuSecondes : nombre de ${DUREE_JEU_MIN_S} à ${DUREE_JEU_MAX_S}`);
  } else if (jeuS < DUREE_JEU_MIN_S) {
    e.push(
      `dureeJeuSecondes : ${jeuS} s, c’est trop court. Un mini-jeu dure au moins 5 minutes (${DUREE_JEU_MIN_S} s de jeu) : enchaîne ` +
        "des manches tant que ctx.finAuPlusTotA() n’est pas atteinte (src/mini-jeux/manches.ts), sans temps mort",
    );
  } else if (jeuS > DUREE_JEU_MAX_S) {
    e.push(`dureeJeuSecondes : ${jeuS} s, c’est trop long (${DUREE_JEU_MAX_S} s au plus)`);
  }
  if (typeof totalS !== "number" || !(totalS > 0) || totalS > DUREE_TOTALE_MAX_S) {
    e.push(`dureeMaxSecondes : ${DUREE_TOTALE_MAX_S} s au plus, explication et résultats compris`);
  } else if (typeof jeuS === "number" && totalS < DUREE_HORS_JEU_S + jeuS) {
    e.push(`dureeMaxSecondes : ${totalS} s est inférieur à intro + jeu + résultats (${DUREE_HORS_JEU_S + jeuS} s)`);
  }
  if (typeof decl.retourAutorise !== "boolean") e.push("retourAutorise : booléen obligatoire");
  if (!Array.isArray(decl.besoins) || decl.besoins.some((b) => !BESOINS_CONNUS.includes(b))) {
    e.push(`besoins : liste parmi ${BESOINS_CONNUS.join(", ")}`);
  }
  if (typeof decl.contenuRenouvelable !== "boolean") e.push("contenuRenouvelable : booléen obligatoire");
  return e;
}

/** Ce qu’il faut écrire quand le bot manque : le message d’erreur est le mode d’emploi. */
const AIDE_BOT = [
  "bot : obligatoire, écris comment un bot joue à ton mini-jeu (le serveur ne devine rien). Forme attendue :",
  "      bot: {",
  "        question: (vue) => (vue.etape === \"saisie\" ? `manche-${vue.manche}` : null),   // quand il y a quelque chose à faire",
  "        repondre: ({ vue, reponse, niveau, alea }) => [{ apresMs: alea.entier(3000, 9000), message: { … } }],",
  "      }",
  "    Le message est celui d’un vrai téléphone (même schéma `messages`). Voir docs/mini-jeux/normes.md, « Le bot ».",
].join("\n  ");

/** Liste des problèmes du module : déclaration, bot, forme des messages (vide s’il est enregistrable). */
export function verifierModule(m: ModuleMiniJeu): string[] {
  const e = verifierDeclaration(m.declaration);
  if (typeof m.creer !== "function") e.push("creer(ctx) : fonction obligatoire, elle rend l’instance du jeu");
  const bot = m.bot as Partial<ModuleMiniJeu["bot"]> | undefined;
  if (!bot || typeof bot !== "object") e.push(AIDE_BOT);
  else {
    if (typeof bot.question !== "function") e.push("bot.question(vue) : fonction obligatoire, elle rend un repère de question ou null");
    if (typeof bot.repondre !== "function") e.push("bot.repondre(ctx) : fonction obligatoire, elle rend les messages du bot [{ apresMs, message }]");
  }
  for (const ancien of ["strategieBot", "messageBot"]) {
    if (ancien in m) e.push(`${ancien} : n’existe plus, écris bot.question et bot.repondre à la place`);
  }
  if (!m.messages) e.push("messages : schéma obligatoire, la forme exacte du message d’un téléphone, par exemple S.objet({ valeur: S.entier(0, 999) })");
  return e;
}

/** Construit le registre : refuse un module incomplet (déclaration, bot, messages) ou un identifiant en double. */
export function creerRegistre(modules: readonly ModuleMiniJeu[]): ReadonlyMap<string, ModuleMiniJeu> {
  const registre = new Map<string, ModuleMiniJeu>();
  for (const m of modules) {
    const problemes = verifierModule(m);
    if (problemes.length > 0) {
      throw new Error(`Mini-jeu « ${String(m.declaration?.id)} » refusé à l’enregistrement :\n  - ${problemes.join("\n  - ")}`);
    }
    if (registre.has(m.declaration.id)) throw new Error(`Mini-jeu « ${m.declaration.id} » refusé : identifiant déjà enregistré.`);
    registre.set(m.declaration.id, m);
  }
  return registre;
}
