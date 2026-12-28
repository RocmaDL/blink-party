# Simulateur de joueurs

Lance plusieurs faux joueurs dans une partie Colyseus existante :

```sh
npx tsx outils/simulateur/src/index.ts --code K7PX --joueurs 3
npx tsx outils/simulateur/src/index.ts --code K7PX --joueurs 5 --serveur ws://localhost:2567 --delai 800 --couper 1
```

`--couper N` coupe puis reconnecte le joueur N (numérotation à partir de 1) après quelques secondes. Les réponses aux actions sont retardées aléatoirement autour de `--delai`. Aux mini-jeux, chaque joueur simulé joue avec le bot du jeu (`module.bot`) : un mini-jeu du registre est joué sans rien ajouter ici. Comme il est de l’autre côté du réseau, il ne connaît pas la bonne réponse et se trompe plus qu’un bot du serveur.

### Partie complète en une commande

Crée la salle avec le rôle Télé, rejoint avec trois joueurs, choisit la durée et lance automatiquement lorsque le Capitaine a reçu tous les profils :

```sh
npx tsx outils/simulateur/src/index.ts --creer --joueurs 3 --serveur ws://localhost:2578 --lancer --duree 30
```

Pour créer séparément une salle en mode Télé et afficher son code :

```sh
npx tsx outils/simulateur/src/creer-partie.ts ws://localhost:2578
```
