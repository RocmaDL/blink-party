# Blink Party : game design hors mini-jeux

Dossier rédigé le 18 décembre 2026. Il couvre les plateaux, cases, économie, objets, boutique, bonus de fin, rattrapage, règles générales et le contrat de mini-jeu. Le contenu de chaque mini-jeu n’y figure pas.

**Toute valeur chiffrée est un choix de départ à valider à la partie de test du 27 ou du 28 décembre.** Les noms sont des noms de travail ; la direction artistique les remplacera.

## Sommaire

| Fichier | Contenu |
| --- | --- |
| `01-boucle-de-tour.md` | Le tour étape par étape, budget de temps, conflits dus à la simultanéité |
| `02-economie.md` | Pièces, prix du Blink, gains de mini-jeu, rattrapage, résultats de simulation |
| `03-cases.md` | Les cases, les 14 événements Chaos, gabarit de module |
| `04-objets-et-boutique.md` | 18 objets, sélection du 31, boutique, objet gratuit |
| `05-plateaux.md` | Plateau du 31 (« Anneau et navettes »), deux plateaux suivants |
| `06-bonus-de-fin.md` | 12 catégories de Blinks bonus, tirage, mise en scène |
| `07-regles-generales.md` | Durées et tours, réglages du chef, égalités, déconnexion, arrivées tardives |
| `08-contrat-mini-jeu.md` | Contrat pour les développeurs de mini-jeux, types TypeScript, exemple |
| `09-reglages-de-test.md` | 35 paramètres à ajuster le 27 ou le 28 décembre |
| `plateaux/anneau-navettes.json` | Graphe du plateau (30 cases, 33 liens) |
| `simulation/` | `simuler.py`, `reglages.json` (toutes les valeurs), `generer_plateau.py`, `resultats.json`, `resultats.txt` |

## Résumé en une page

Une partie suit des tours de 4 min 30 à 5 min 10 : une phase plateau où tout le monde agit en même temps (objets et dé dans une fenêtre commune de 15 s, route choisie en une fois, pions en mouvement ensemble, récap), puis un mini-jeu de 3 min nominales. Tout ce qui arrive en même temps est départagé par un seul **ordre de priorité** : le dernier du classement passe le premier. Il sert pour les objets, les cases et le stock de la boutique.

On gagne avec le plus de Blinks. Un Blink coûte 20 pièces pour la partie de 60 min (10 à 30 selon le nombre de tours), s’achète en passant sur la case, et change de place à la fin du tour où il a été acheté, vers l’emplacement le plus proche des joueurs qui n’ont pas acheté. Les pièces viennent des cases (Bleue +3, Rouge −3, Chaos) et des mini-jeux (8 à 2 selon le rang). Les 9 objets du 31 (prix de 6 à 12) servent à courir, à gêner ou à se protéger, dans un inventaire privé de 3. Le rattrapage est plafonné et affiché : remise de 30 % à la boutique, prime de 2 pièces au mini-jeu, Chaos plus clément, priorité en cas de conflit. En fin de partie, 2 catégories de bonus sur 12 rapportent chacune 1 Blink, annoncées dès le début.

Plateau du 31 : un anneau de 24 cases traversé par 3 navettes (raccourcis de 2 cases), dont une seule est ouverte par tour, 30 cases en tout, 6 emplacements possibles du Blink.

## Décisions prises

1. **Phase objets et dé en une fenêtre de 15 s** (objets jusqu’à 10 s). Le dé est tiré au moment de l’appui et visible seulement par son joueur ; les objets modifient ensuite les valeurs. Ainsi un joueur peut jouer un objet en connaissant son dé.
2. **Choix de la route en une fois**, après le dé, sur une mini-carte, avec une route par défaut. Aucun pion ne s’arrête en cours de route.
3. **Achat du Blink** : pièces comptées au début du déplacement, pas de stock, un Blink par joueur et par tour, 4 s pour confirmer.
4. **Boutique** : 4 objets en 2 exemplaires, conflits réglés à la fermeture de la fenêtre dans l’ordre de priorité.
5. **Objets contre un joueur déconnecté** : autorisés, avec une mise « en veille » (non ciblable) après 2 tours d’absence.
6. **Prix du Blink selon le nombre de tours** : 10, 15, 20, 25 ou 30.
7. **Bonus de fin** : 2 catégories sur 12, 1 Blink chacune, ex æquo départagés par le moins bien classé.
8. **Arrivées en cours de partie** : permises jusqu’au tour 3, avec la médiane des pièces et le minimum des Blinks.
9. **Plateau du 31** : « Anneau et navettes », une mécanique centrale (voir `05-plateaux.md`).
10. **Mini-jeu annulé** (joueurs sous le minimum, erreur) : pièces du rang médian pour tous, pas d’objet.

## Décisions du PRD que je remets en question

| Décision du PRD | Problème | Proposition |
| --- | --- | --- |
| Blink à 20 pièces, valeur unique | Trop rare avec 5 tours (0,55 Blink par joueur) et trop fréquent avec 17 (3,4) | Prix du Blink selon le nombre de tours (`02-economie.md`) ; 20 reste la valeur de la partie de 60 min à 3 ou 4 joueurs |
| « Une douzaine de tours d’environ 5 min » | Un tour de 8 joueurs prend environ 5 min 06 s avec un mini-jeu de 3 min ; 60 min donnent 10 tours à 8 joueurs et 12 à 3 ou 4 | Nombre de tours calculé (`07-regles-generales.md`) ; le mini-jeu doit tenir 3 min nominales, 4 min au maximum |
| Dé automatique après 15 s pour un joueur déconnecté | Un joueur connecté qui ne joue plus bloque autant la table | Étendre le dé automatique à tout joueur inactif |
| Bonus de fin qui « peut tout renverser » | La simulation donne un vainqueur modifié dans 25 % (3 joueurs) à 52 % (8 joueurs) des parties avec 2 catégories. Le nombre de catégories change peu cette fréquence ; la cause est l’écart serré (environ 1 Blink) entre les premiers | Garder 2 catégories et regarder en test. Réduire le nombre de catégories n’y changerait presque rien ; si c’est trop, réduire la valeur du bonus à une demi-mesure (par exemple un départage seulement) reste à étudier |
| Blink en passant, sans précision | Il faut dire quelles pièces comptent et si le stock est limité | Pièces au début du déplacement, pas de stock |
| Utilisation d’objets « dans une fenêtre de 10 s » | Un dé qui change après l’objet crée un ordre à fixer | Fenêtre de 10 s pour les objets dans une phase de 15 s pour le dé ; résolution en trois couches |
| Boutique réservée à l’arrêt (déduit du PRD) | Seulement 11 à 13 % des pièces vont en objets dans la simulation, sous ma cible de 15 à 25 % | À régler en test : plus de cases Boutique, ou achat au passage |

Rien n’est changé en silence : ces points restent à valider.

## Résultats clés de la simulation

12 tours, 3000 parties par taille, plateau du 31, prix du Blink à 20.

| Joueurs | Blinks par joueur avant bonus | Écart 1er-dernier avant / après bonus | Changements de leader | Pièces en objets |
| --- | --- | --- | --- | --- |
| 3 | 2,25 | 1,3 / 2,6 | 2,8 | 11 % |
| 4 | 2,19 | 1,6 / 2,8 | 3,3 | 12 % |
| 6 | 2,11 | 2,0 / 3,0 | 4,0 | 12 % |
| 8 | 2,03 | 2,3 / 3,1 | 4,5 | 13 % |

Limites : joueurs simulés par heuristiques, pas de vrais humains ; environ 28 pièces restent non dépensées en fin de partie, ce qui indique que l’accès au Blink, pas le revenu, limite le jeu. Détail et limites dans `02-economie.md`.

## Points à valider par le client

1. Prix du Blink variable selon la durée de partie.
2. Nombre de tours calculé par une formule ; acceptation d’un tour de 5 min 06 s à 8 joueurs.
3. Phase objets et dé : dé privé, objets en fenêtre de 10 s dans une phase de 15 s, résolution en trois couches.
4. Rattrapage : valeurs (−30 %, +2 pièces, ×1,4 / ×0,6, plafond 6) et existence du préréglage « Compétition ».
5. Case Vol de Blink : la garder ou la retirer ?
6. Catalogue du 31 : 9 objets, minimale de 3, objets gratuits.
7. Bonus de fin : 2 catégories sur 12, valeur de 1 Blink, départage par le dernier classé.
8. Arrivées en cours de partie : jusqu’au tour 3, avec médiane des pièces.
9. Plateau « Anneau et navettes » : mécanique et schéma ; plateaux suivants.
10. Contrat de mini-jeu : durées (intro 15 s, résultats 15 s, plafond 240 s), mini-jeu annulé, déconnecté classé dernier.
11. Condition de retrait d’un joueur absent (4 tours).
