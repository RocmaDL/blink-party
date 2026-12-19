# Registre des mini-jeux

Un mini-jeu = un fichier qui exporte un `ModuleMiniJeu` (voir `contrat.ts`, repris de `game-design/08-contrat-mini-jeu.md`).

1. Copier `compte-juste.ts`, changer la déclaration (id, joueurs min/max, durées) et la logique.
2. Déclarer les types de vues et de messages dans `packages/shared/src/mini-jeux/` (le web en a besoin).
3. L’importer dans `index.ts` et l’ajouter à `MODULES`.

Règles : hasard dérivé de `ctx.graine` seulement, classement complet sans ex æquo, aucune écriture sur pièces, Blinks, objets ou plateau.
`messageBot(alea, joueur, vue)` (facultatif) fait jouer les bots du mode test : rappelé à chaque nouvelle vue téléphone du bot, `undefined` = rien à envoyer.
