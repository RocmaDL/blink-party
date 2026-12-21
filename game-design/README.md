# Blink Party : game design hors mini-jeux

Dossier rédigé le 18 décembre 2026. La boucle de jeu est au tour par tour : un joueur joue à la fois, puis tous participent au mini-jeu de la manche. Le dossier couvre le Potager de Saturne, ses cases, l’économie, les objets, la boutique, les bonus de fin, le rattrapage et le contrat de mini-jeu. Le contenu de chaque mini-jeu n’y figure pas.

**Toute valeur chiffrée est un choix de départ à valider à la partie de test du 27 ou du 28 décembre.** Les noms sont des noms de travail ; la direction artistique les remplacera.

## Sommaire

| Fichier | Contenu |
| --- | --- |
| `01-boucle-de-tour.md` | Boucle au tour par tour, minutage, joueur absent, synchronisation télé et règles simultanées abandonnées |
| `02-economie.md` | Économie du Potager de Saturne : valeurs retenues, gains de mini-jeu, rattrapage, résultats de la simulation du 21 décembre 2026 |
| `03-cases.md` | Les cases (comptes sur 64 cases), les 14 événements Chaos, gabarit de module |
| `04-objets-et-boutique.md` | 18 objets dont 9 actifs, la Station, objet gratuit du gagnant |
| `05-plateaux.md` | Document historique : ancien plateau « Anneau et navettes » et pistes de plateaux suivants |
| `05b-plateau-potager-saturne.md` | Nouveau plateau Godot : 64 cases, quatre quartiers, navettes et économie simulée |
| `06-bonus-de-fin.md` | 12 catégories de Blinks bonus, tirage, mise en scène |
| `07-regles-generales.md` | Durées et nombre de tours, réglages du chef, égalités, déconnexion, arrivées en cours de partie |
| `08-contrat-mini-jeu.md` | Contrat pour les développeurs de mini-jeux, types TypeScript, exemple |
| `09-reglages-de-test.md` | Paramètres à observer à la partie de test, plan des soirs du 27 et du 28 décembre et pistes à évaluer plus tard |
| `plateaux/anneau-navettes.json` | Ancien graphe du plateau simultané (30 cases, 33 liens) |
| `../packages/shared/src/plateaux/potager-saturne.json` | Graphe du Potager de Saturne (64 cases), source partagée entre serveur et Godot |
| `simulation/` | `simuler.py`, `reglages.json` (toutes les valeurs), `generer_plateau.py`, `resultats.json`, `resultats.txt` |

## Résumé en une page

Une manche comprend l’annonce du tour, le tour de chaque joueur dans un ordre fixé au début de la partie, puis un mini-jeu nominal de 200 secondes. Sa durée de référence est `8 + N × 25 + 200` secondes. Les objets sont utilisés avant le dé du joueur actif ; le Blink s’achète en passant et est déplacé immédiatement. La télé joue les événements dans l’ordre et en acquitte les lots au serveur.

On gagne avec le plus de Blinks. Sur le Potager de Saturne, le Blink coûte 20 pièces, placé sur P11 au début de la partie ; chaque joueur commence avec 0 pièce, les cases bleues donnent 4 pièces et les rouges en font perdre 2. À quatre joueurs, les récompenses du mini-jeu vont de 15 à 4 pièces selon le rang. Le plateau compte 64 cases en quatre quartiers, avec trois navettes dont une seule est ouverte par manche. Voir `05b-plateau-potager-saturne.md` pour le tracé et les mesures de simulation.

## Règles à retenir

- L’ordre de passage est tiré au dé au début de la partie et reste fixe. Chaque manche enchaîne le tour de chaque joueur puis un mini-jeu.
- Les objets se jouent au début du tour, avant le dé. Le joueur choisit sa prochaine case à chaque embranchement.
- Le Blink coûte 20 pièces, commence sur P11, s’achète en passant, puis est déplacé immédiatement. Un silence vaut refus.
- La Station n’est ouverte qu’au joueur qui s’arrête sur sa case.
- Économie de référence : 0 pièce au départ, case bleue +4, case rouge −2 ; à quatre joueurs, les récompenses du mini-jeu vont de 15 à 4 pièces.
- Les règles précédentes de simultanéité sont abandonnées ; les détails des exceptions, du joueur absent et des acquittements sont dans `01-boucle-de-tour.md`.

Les résultats de simulation et les paramètres complets sont dans `05b-plateau-potager-saturne.md` et `simulation/`. Les valeurs restent à valider pendant la partie de test du 27 ou du 28 décembre.
