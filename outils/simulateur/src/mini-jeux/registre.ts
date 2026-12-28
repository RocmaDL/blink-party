// Les joueurs simulés jouent aux mini-jeux avec le bot de chaque jeu (`module.bot`), écrit par son auteur : rien n’est
// réécrit ici. Un mini-jeu ajouté au registre du serveur est donc joué par le simulateur sans rien toucher.
//
// Différence avec un bot du serveur : le simulateur est de l’autre côté du réseau, il ne connaît pas la bonne réponse
// (`reponse()` rend `undefined`). Le bot répond alors comme quelqu’un qui sèche.
import type { JoueurMiniJeu } from "../../../../apps/server/src/mini-jeux/contrat.js";
import { MODULES_EXEMPLES, REGISTRE_MINI_JEUX } from "../../../../apps/server/src/mini-jeux/index.js";
import { PiloteBots } from "../../../../apps/server/src/mini-jeux/pilote-bots.js";

const MODULES = new Map([...MODULES_EXEMPLES.map((m) => [m.declaration.id, m] as const), ...REGISTRE_MINI_JEUX]);

/** Le téléphone simulé, tel que le pilote s’en sert. */
export interface Telephone {
  joueur: JoueurMiniJeu;
  /** Toute la table : un bot s’en sert pour ne pas répéter ce que joue un autre. */
  table(): JoueurMiniJeu[];
  /** Dernière vue reçue pour ce mini-jeu. */
  vue(): unknown;
  /** Fin de la phase jeu (ms), `null` hors du jeu. */
  finJeuA(): number | null;
  envoyer(message: unknown): void;
  panne(erreur: unknown): void;
}

/** Un joueur pour une partie de mini-jeu, ou `null` si le jeu est inconnu. `regarder()` : sa vue ou la phase a changé. */
export function joueurDeMiniJeu(id: string, tel: Telephone): { regarder(): void } | null {
  const module = MODULES.get(id);
  if (!module) return null;
  const pilote = new PiloteBots({
    bot: module.bot,
    graine: Math.floor(Math.random() * 2 ** 31),
    joueurs: () => {
      const table = tel.table();
      return table.some((j) => j.id === tel.joueur.id) ? table : [tel.joueur];
    },
    vue: () => tel.vue(),
    reponse: () => undefined,
    maintenant: () => Date.now(),
    finJeuA: () => tel.finJeuA(),
    apres: (ms, rappel) => {
      const m = setTimeout(rappel, ms);
      return { annuler: () => clearTimeout(m) };
    },
    envoyer: (_joueur, message) => tel.envoyer(message),
    panne: (_joueur, erreur) => tel.panne(erreur),
  });
  return { regarder: () => pilote.regarder(tel.joueur.id) };
}

/**
 * Ancienne forme des réponses (`compte-juste.ts`, `blind-test.ts`, `balade-mystere.ts` de ce dossier). Plus rien ne la
 * lit : ces trois fichiers et ce type peuvent être supprimés.
 */
export interface ModuleReponseMiniJeu {
  id: string;
  creerMessage(vue: unknown): unknown | null;
  manche?(vue: unknown): number;
  attenteMs?(vue: unknown): number;
}
