# 01. Boucle de tour

Toutes les valeurs sont des choix de design à valider à la partie de test (voir `09-reglages-de-test.md`). Les appuis tirés des analyses sont cités avec leur chemin.

## Principe

Un tour = une phase plateau (tout le monde en même temps) + un mini-jeu. Chaque règle de simultanéité repose sur **un seul ordre de résolution**, l’ordre de priorité.

**Ordre de priorité.** Classement général inversé : le dernier du classement (Blinks, puis pièces) passe en premier, le premier en dernier. Égalité complète : tirage fait une fois par tour avec la graine de la partie. Cet ordre sert à départager tout ce qui arrive en même temps (objets, cases, stock de la boutique). Il avantage légèrement les derniers, ce qui prolonge le rattrapage sans mécanisme de plus. Il est annoncé dans la règle du jeu, pas caché.

## Budget de temps (cible : environ 5 min)

Durée nominale d’un tour : `plateau(N) + 188 s`, avec `plateau(N) = 58 + 7,5 × N` secondes (N = joueurs). Le mini-jeu compte 180 s nominales, plus 8 s pour afficher les récompenses.

| Étape | Qui agit | 4 joueurs | 8 joueurs |
| --- | --- | --- | --- |
| 1. Annonce du tour (navette ouverte, emplacement du Blink, classement) | Télé | 6 s | 8 s |
| 2. Phase objets et dé (fenêtre commune) | Tous, en même temps | 15 s max | 15 s max |
| 3. Révélation des objets utilisés, valeurs de dé finales | Télé | 4 s | 8 s |
| 4. Choix de la route (embranchements) | Tous, en même temps | 6 s | 6 s |
| 5. Déplacement des pions | Télé | 8 s | 10 s |
| 6. Confirmation d’achat du Blink | Concernés | 4 s | 4 s |
| 7. Résolution des cases et récap express | Télé | 20 s | 30 s |
| 8. Scènes de gros événements (0 à 3) | Télé | 12 s en moyenne | 20 s en moyenne |
| 9. Boutique (se chevauche avec 7 et 8) | Joueurs présents | 8 s en plus | 12 s en plus |
| 10. Transition vers le mini-jeu | Télé | 5 s | 5 s |
| **Sous-total plateau** | | **88 s** | **118 s** |
| 11. Mini-jeu (intro 15 s au plus, jeu, résultats 15 s au plus) | Tous | 180 s nominales | 180 s nominales |
| 12. Récompenses de rang et objet gratuit | Télé, gagnant | 8 s | 8 s |
| **Total d’un tour** | | **4 min 36 s** | **5 min 06 s** |

Un mini-jeu qui prend le plafond de 4 min porte le tour à environ 6 min. Le calcul du nombre de tours (`07-regles-generales.md`) utilise ces durées. À chronométrer le 27 ou le 28 décembre : étapes 7, 8 et 9, les plus élastiques.

## Le tour seconde par seconde

### 1. Annonce (T+0 s)
La télé affiche : numéro du tour, navette ouverte (`05-plateaux.md`), emplacement du Blink, classement, rappel des joueurs en rattrapage avec leur remise. Les téléphones passent à l’écran de tour.

### 2. Phase objets et dé (T+6 s, 15 s au plus)
Les deux actions partagent une seule fenêtre, comme le prévoit le PRD.

- **Dé.** Chaque joueur appuie sur « Lancer ». Le serveur tire la valeur au moment de l’appui et l’affiche **sur ce téléphone seulement**. Un joueur peut donc lancer tôt et utiliser un objet en connaissant son résultat.
- **Objets.** Fenêtre de 10 s, de T+6 s à T+16 s. À la fermeture, le serveur rejette toute utilisation tardive. Un joueur utilise au plus **2 objets** par tour (limite proposée, pour garder le récap lisible).
- **Prêt.** Un joueur qui a lancé et n’a plus d’objet à jouer appuie sur « Prêt ». Si tout le monde est prêt, la phase se ferme tout de suite (gain de 3 à 8 s en pratique). Sinon, elle se ferme à 15 s.
- **Joueur absent ou inactif.** À 15 s, le serveur lance le dé à sa place. C’est la règle du PRD pour les déconnectés ; je l’étends aux joueurs connectés mais inactifs, sinon un seul joueur bloquerait la table.

Pourquoi 15 s et pas 10 s : les objets ferment à 10 s, les 5 s restantes servent à lancer le dé et à regarder son résultat.

### 3. Révélation (après la fermeture)
Tous les objets utilisés sont révélés ensemble sur la télé, dans l’ordre de résolution ci-dessous, puis les valeurs de dé finales apparaissent au-dessus des pions. Les objets non utilisés restent privés.

**Ordre de résolution des objets**, en trois couches. Dans une couche : ordre de priorité.

1. **Protections** : Bouclier, Miroir, Assurance. Elles sont posées avant les attaques, même si le joueur les a jouées après dans la fenêtre. Les joueurs n’ont pas à jouer plus vite que les autres.
2. **Objets qui ciblent un joueur** : Main baladeuse, Ancre, Dé limité, Troc, Échangeur de places, Révélateur. Un objet bloqué par une protection est consommé.
3. **Objets qui modifient son propre déplacement** : Dé double, Dé choisi, Rallonge, Demi-tour, Clé de navette. Ils s’appliquent après les ciblages qui touchent le dé (Ancre, Dé limité), ce qui fait de l’Ancre un vrai contre-jeu à un Dé double.

Chaque objet de la couche 2 voit l’état laissé par le précédent : si deux joueurs volent le même joueur, le second vole ce qui reste (le vol est borné par ses pièces). Si deux Échangeurs visent le même joueur, le second échange avec la position obtenue après le premier.

### 4. Choix de la route (6 s)
La valeur finale du dé est connue. Chaque téléphone affiche la mini-carte des **routes possibles** : toutes les suites de cases de cette longueur, les navettes fermées exclues. Le joueur touche une route. Sans choix à 6 s, route par défaut : celle qui passe par le Blink si le joueur peut l’acheter, sinon celle qui finit au plus près du Blink, sinon la plus courte en cases de navette.

Pourquoi un choix groupé et non un choix à chaque embranchement : les pions bougent ensemble et aucun ne s’arrête en route, donc aucune attente. Sur le plateau du 31 il y a au plus 2 embranchements par déplacement et rarement plus de 3 routes différentes.

### 5. Déplacement (8 à 10 s)
Tous les pions avancent en même temps, une case toutes les 0,5 s environ (4 à 6 cases en moyenne, jusqu’à 12 avec un Dé double). Plusieurs pions sur une case sont autorisés, sans combat ni blocage ; la télé les décale (voir « Plusieurs pions »).

**Achat du Blink en passant.** Quand un pion passe sur la case Blink ou y finit, il est marqué « acheteur » **si le joueur avait au moins le prix du Blink au début du déplacement**. Un pion qui démarre son tour sur la case Blink est aussi acheteur. Un joueur n’achète qu’**un Blink par tour**. Il n’y a pas de stock : tous les joueurs qui passent peuvent acheter, ce qui règle les arrivées simultanées comme le demande le PRD.

### 6. Confirmation du Blink (4 s)
Pour chaque acheteur, le téléphone propose « Acheter (20) » avec un compte à rebours de 4 s ; sans réponse, l’achat se fait. Un bouton « Garder mes pièces » permet de refuser (cas d’un joueur qui veut garder des pièces pour la boutique). Un joueur déconnecté achète automatiquement. Les pièces sont débitées **avant** les effets de case de ce tour.

### 7. Résolution des cases et récap express (20 à 30 s)
Ordre fixe, pour que le résultat ne dépende pas de l’affichage :

1. Pièges posés (Peau de banane, Péage) qui touchent un pion arrêté dessus.
2. Effets de case, joueur par joueur dans l’ordre de priorité.
3. Fenêtre boutique pour les pions arrêtés sur une Boutique (voir plus bas).
4. Déplacements forcés demandés par un effet (Téléportation, Recul). Ils n’activent pas la case d’arrivée, pour éviter les chaînes.
5. Réapparition du Blink si au moins un joueur l’a acheté ou si un Chaos l’a envolé.

Les petits effets (gain de pièces, perte de pièces sans autre joueur) s’affichent **tous ensemble** au-dessus des pions pendant 4 s. Un effet est « gros » (scène propre) s’il touche un autre joueur ou change un Blink : vol, échange, Vol de Blink, Roulette à la tarte, Blink qui s’envole. Une scène dure 12 s au plus. Plafond de **3 scènes par tour** ; les suivantes sont condensées en bulles de 3 s, pour tenir le budget.

### 8. Boutique
Les joueurs arrêtés sur une Boutique voient 4 objets sur leur téléphone. Fenêtre de 15 s qui court pendant le récap (étapes 7 et 8). À la fermeture, le serveur traite les demandes dans l’ordre de priorité. Détails dans `04-objets-et-boutique.md`.

### 9. Mini-jeu puis récompenses
Transition de 5 s, puis le mini-jeu (`08-contrat-mini-jeu.md`). Le moteur applique ensuite les gains selon le classement rendu, puis l’objet gratuit du gagnant. Début du tour suivant.

## Conflits liés à la simultanéité

| Situation | Règle | Pourquoi |
| --- | --- | --- |
| Plusieurs pions sur une même case | Autorisé. Chacun subit l’effet. La télé décale les pions en éventail (jusqu’à 8). | Évite les blocages et les combats ; l’effet est individuel. |
| Case à effet unique visée par plusieurs pions (Cadeau, Vol de Blink) | Chaque pion applique l’effet à son tour, dans l’ordre de priorité. Un objet pioché est tiré indépendamment pour chacun. | Pas de « premier arrivé » dans un tour simultané. |
| Plusieurs joueurs au Blink | Tous peuvent acheter ; un Blink par joueur et par tour. | PRD. |
| Pièces insuffisantes au début du déplacement mais suffisantes après des gains du tour | Pas d’achat. Seules les pièces possédées au début du déplacement comptent. | Évite de recalculer pendant l’animation. Le joueur sait avant de choisir sa route. |
| Plusieurs joueurs à la boutique | Offre commune de 4 objets, **2 exemplaires de chaque**. Les demandes se règlent à la fermeture, dans l’ordre de priorité. Un refus ne coûte rien. | Pas de course au tap ; le plus en retard est servi en premier. |
| Objets qui se ciblent mutuellement (A vole B pendant que B vole A) | Ordre de résolution en trois couches, puis ordre de priorité. Les deux effets ont lieu, l’un après l’autre. | Pas de blocage ni d’annulation mutuelle. |
| Objet contre un joueur qui a un Bouclier | Le Bouclier annule le premier objet ciblant son porteur ce tour et est consommé. L’attaquant perd son objet. | Contre-jeu clair. |
| Bouclier et Miroir sur la même cible | Le Miroir passe d’abord ; l’objet renvoyé ne peut pas être renvoyé de nouveau. | Évite la boucle. |
| Objet utilisé contre un joueur déconnecté | **Autorisé** : il ne peut ni utiliser ni se protéger, mais n’a pas à être protégé non plus (sinon se déconnecter devient une immunité). Sa limite : après 2 tours consécutifs d’absence, il passe « en veille » et n’est plus ciblable. | Empêche l’exploit sans punir un joueur parti aux toilettes. |
| Joueur déconnecté pendant la fenêtre, après avoir utilisé un objet | L’objet reste utilisé. | L’action est enregistrée côté serveur. |
| Joueur qui revient au milieu d’un tour | Il reprend à l’étape en cours. Il ne rejoue pas les étapes passées. | PRD : il reprend la main au moment où il se reconnecte. |
| Échange de places pendant que d’autres lancent le dé | L’échange est résolu en couche 2, avant le déplacement : les routes se calculent depuis la nouvelle position. | Une seule position de départ par pion. |
| Embranchement : joueur sans choix | Route par défaut (voir étape 4). | Aucun joueur ne bloque la table. |
| Téléportation ou Recul sur une case Blink | L’achat n’est pas proposé : un déplacement forcé n’active pas la case d’arrivée. | Règle unique pour toutes les arrivées forcées. |
| Pion qui s’arrête sur la case Blink sans assez de pièces | Rien. Le pion reste sur la case ; au tour suivant il est « acheteur » au départ s’il a le prix. | Rend l’attente sur le Blink jouable. |
| Chaos « Blink qui s’envole » alors que des joueurs ont déjà acheté | Les achats déjà faits sont conservés. Le Blink repart à la fin du tour, comme après un achat. | Pas d’annulation rétroactive. |
| Égalité d’ordre de priorité | Tirage unique par tour (graine de la partie). | Reproductible pour les tests. |
| Départ de partie | Tous les pions partent de la case A0 sans effet, décalés en éventail. | Le tour 1 commence à égalité. |

## Appuis dans les analyses

- Tours simultanés pour supprimer le temps passif : `analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md` (É1).
- Récap et priorités : `analyses/super-mario-party-jamboree/03-boucle-de-jeu.md`.
