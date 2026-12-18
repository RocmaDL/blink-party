# Simulateur de joueurs

Lance plusieurs faux joueurs dans une partie Colyseus existante :

```sh
npx tsx outils/simulateur/src/index.ts --code K7PX --joueurs 3
npx tsx outils/simulateur/src/index.ts --code K7PX --joueurs 5 --serveur ws://localhost:2567 --delai 800 --couper 1
```

`--couper N` coupe puis reconnecte le joueur N (numérotation à partir de 1) après quelques secondes. Les réponses aux actions sont retardées aléatoirement autour de `--delai`. Les réponses aux mini-jeux ne sont envoyées que pour les mini-jeux déclarés dans `src/mini-jeux/`.

### Partie complète en une commande

Crée la salle avec le rôle Télé, rejoint avec trois joueurs, choisit la durée et lance automatiquement lorsque le Capitaine a reçu tous les profils :

```sh
npx tsx outils/simulateur/src/index.ts --creer --joueurs 3 --serveur ws://localhost:2568 --lancer --duree 30
```

Pour créer séparément une salle en mode Télé et afficher son code :

```sh
npx tsx outils/simulateur/src/creer-partie.ts ws://localhost:2568
```
