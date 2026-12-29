// Les faux joueurs jouent aux mini-jeux avec le bot de chaque jeu (`module.bot`), écrit par son auteur : rien n’est réécrit
// ici. Un mini-jeu ajouté au registre du serveur, ou réécrit, est donc joué par le simulateur sans rien toucher.
//
// De l’autre côté du réseau, le simulateur ne connaît pas la bonne réponse (`reponse()` rend `undefined`) : le bot répond comme
// quelqu’un qui sèche. Dans une partie accélérée (partie-rapide.ts), elle lui est donnée, comme aux bots du serveur.
import type { JoueurMiniJeu } from "../../../../apps/server/src/mini-jeux/contrat.js";
import { MODULES_EXEMPLES, REGISTRE_MINI_JEUX } from "../../../../apps/server/src/mini-jeux/index.js";
import { PiloteBots } from "../../../../apps/server/src/mini-jeux/pilote-bots.js";

const MODULES = new Map([...MODULES_EXEMPLES.map((m) => [m.declaration.id, m] as const), ...REGISTRE_MINI_JEUX]);

/** Le téléphone simulé, tel que le pilote s’en sert. */
export interface TelephoneMiniJeu {
  joueur: JoueurMiniJeu;
  graine: number;
  /** Toute la table : un bot s’en sert pour ne pas répéter ce que joue un autre. */
  table(): JoueurMiniJeu[];
  /** Dernière vue reçue pour ce mini-jeu. */
  vue(): unknown;
  /** Fin de la phase jeu ou de l’entraînement (ms), `null` en dehors. */
  finJeuA(): number | null;
  maintenant(): number;
  apres(ms: number, rappel: () => void): { annuler(): void };
  envoyer(message: unknown): void;
  /** La bonne réponse, si on la connaît. */
  reponse?(): unknown;
  panne(erreur: unknown): void;
}

/** Un joueur pour une partie de mini-jeu, ou `null` si le jeu est inconnu. `regarder()` : sa vue ou la phase a changé. */
export function joueurDeMiniJeu(id: string, tel: TelephoneMiniJeu): { regarder(): void } | null {
  const module = MODULES.get(id);
  if (!module) return null;
  const pilote = new PiloteBots({
    bot: module.bot,
    graine: tel.graine,
    joueurs: () => {
      const table = tel.table();
      return table.some((j) => j.id === tel.joueur.id) ? table : [tel.joueur];
    },
    vue: () => tel.vue(),
    reponse: () => tel.reponse?.(),
    maintenant: () => tel.maintenant(),
    finJeuA: () => tel.finJeuA(),
    apres: (ms, rappel) => tel.apres(ms, rappel),
    envoyer: (_joueur, message) => tel.envoyer(message),
    panne: (_joueur, erreur) => tel.panne(erreur),
  });
  return { regarder: () => pilote.regarder(tel.joueur.id) };
}
