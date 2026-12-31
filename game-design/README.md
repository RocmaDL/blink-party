# Blink Party : game design hors mini-jeux

Dossier rédigé le 18 décembre 2026. La boucle de jeu est au tour par tour : un joueur joue à la fois, puis tous participent au mini-jeu de la manche. Le dossier couvre le Potager de Saturne, ses cases, l’économie, les objets, la boutique, les bonus de fin, le rattrapage et le contrat de mini-jeu. Le contenu de chaque mini-jeu n’y figure pas.

**Règles revues le 28 décembre 2026, après une vraie soirée.** `docs/superpowers/specs/2026-12-28-retours-soiree.md` fait foi : en cas de désaccord avec un document de ce dossier, c’est elle qui l’emporte. Les valeurs sont dans `apps/server/src/moteur/reglages.json`. Les noms sont des noms de travail ; la direction artistique les remplacera.

## Sommaire

| Fichier | Contenu |
| --- | --- |
| `01-boucle-de-tour.md` | Boucle au tour par tour, minutage, joueur absent, synchronisation télé et règles simultanées abandonnées |
| `02-economie.md` | Économie du Potager de Saturne : valeurs retenues, gains de mini-jeu, rattrapage, résultats de la simulation du 21 décembre 2026 |
| `03-cases.md` | Les cases (comptes sur 78 cases), les attractions, le duel de dés, les 18 événements Chaos, gabarit de module |
| `04-objets-et-boutique.md` | 18 objets dont 9 actifs, la Graine de la Serre, la Station, objet gratuit du gagnant |
| `05-plateaux.md` | Document historique : ancien plateau « Anneau et navettes » et pistes de plateaux suivants |
| `05b-plateau-potager-saturne.md` | Plateau Godot : 78 cases et la place de départ, quatre quartiers, la Clairière et son Tournesol, vaisseaux à quai |
| `05c-deux-plateaux.md` | Le Potager (29 cases) et Port-Brume (28 cases) : objectifs, mesures sur 3 000 parties, réglages essayés, commandes pour refaire |
| `06-bonus-de-fin.md` | 12 catégories de Blinks bonus, tirage, mise en scène |
| `07-regles-generales.md` | Durées et nombre de tours, réglages du chef, égalités, déconnexion, arrivées en cours de partie |
| `08-contrat-mini-jeu.md` | Contrat pour les développeurs de mini-jeux, types TypeScript, exemple |
| `09-reglages-de-test.md` | Paramètres à observer à la partie de test, plan des soirs du 27 et du 28 décembre et pistes à évaluer plus tard |
| `plateaux/anneau-navettes.json` | Ancien graphe du plateau simultané (30 cases, 33 liens) |
| `../packages/shared/src/plateaux/potager-saturne.json` | Graphe du Potager de Saturne (78 cases et la place de départ), source partagée entre serveur et Godot |
| `../outils/simulateur/` | Faux joueurs et fausse télé : parties complètes accélérées, contrôles, et mesure de l’équilibre (`src/equilibre.ts`) |
| `../apps/server/outils/equilibre.ts` | Mesure avec les seuls bots du jeu, pour essayer un réglage (`--regler`) ou une autre carte (`--plateau`) sans toucher aux fichiers |
| `simulation/` | `verifier_plateau.py` (contrôle de la carte), `simuler.py` (remplacé par ces deux outils), `reglages.json` (copie exacte des réglages du serveur, pour `simuler.py`), `generer_plateau.py`, `resultats.json`, `resultats.txt` |

## Résumé en une page

Une manche comprend l’annonce du tour, le tour de chaque joueur dans un ordre fixé au début de la partie, puis un mini-jeu. Sa durée de référence est `18 + N × 35 + 330` secondes. Aucune décision n’a de limite de temps sur le plateau. Les objets sont utilisés avant le dé du joueur actif ; le Blink se propose en passant et change de place dès qu’il est acheté. La télé joue les événements dans l’ordre et en acquitte les lots au serveur.

On gagne avec le plus de Blinks. Le premier Blink acheté dans la partie coûte 20 pièces, le deuxième 30, les suivants 40, quel que soit l’acheteur ; le Blink commence sur P21 au Potager, P12 à Port-Brume et P11 à Grand Saturne ; chaque joueur commence avec 0 pièce, les cases bleues donnent 4 pièces et les rouges en font perdre 2. À quatre joueurs, les récompenses du mini-jeu vont de 15 à 4 pièces selon le rang. Le plateau compte 78 cases, réparties entre quatre quartiers et une Clairière centrale, et une place de départ. Trois navettes le traversent, dont deux sont ouvertes à chaque manche (`navettes_ouvertes`). Tout ne s’ouvre pas d’un coup : au premier tour, il n’y a que des cases +4 et +2, le Blink et la Citerne (`01-boucle-de-tour.md`). Voir `05b-plateau-potager-saturne.md` pour le tracé et `02-economie.md` pour les mesures.

## Règles à retenir

- L’ordre de passage est tiré au dé au début de la partie et reste fixe. Chaque manche enchaîne le tour de chaque joueur puis un mini-jeu.
- Les objets se jouent au début du tour, avant le dé. Le joueur choisit sa prochaine case à chaque embranchement.
- Plus la table a acheté de Blinks, plus le suivant coûte cher : 20, 30, puis 40 pièces. Sa première case dépend du plateau. Un joueur qui passe dessus avec assez de pièces choisit de l’acheter ou non, un seul par tour ; acheté, le Blink part aussitôt ailleurs : jamais sur un joueur, ni à moins de 5 cases devant un joueur.
- La Station vend à qui passe devant ou s’y arrête, une fois par tour. Les attractions suivent la même règle : Serre, Lunette, Pie et Cueillette. On peut toujours passer sans entrer.
- Au centre, le Grand Tournesol n’ouvre qu’une route par tour ; on peut payer pour le tourner. Les pièces perdues coulent dans la Citerne : s’arrêter pile dessus donne tout.
- Finir son lancer sur une case occupée déclenche un duel de dés. Au Crépuscule, à la fin de la partie, cases bleues, cases rouges, péages et duels comptent double.
- Économie de référence : 0 pièce au départ, case bleue +4, case rouge −2 ; à quatre joueurs, les récompenses du mini-jeu vont de 15 à 4 pièces.
- Les règles précédentes de simultanéité sont abandonnées ; les détails des exceptions, du joueur absent et des acquittements sont dans `01-boucle-de-tour.md`.
- La partie finit par 3 Blinks filants, tirés au sort parmi 12 catégories (`06-bonus-de-fin.md`).

Les mesures sont dans `02-economie.md`, les valeurs dans `apps/server/src/moteur/reglages.json`.
