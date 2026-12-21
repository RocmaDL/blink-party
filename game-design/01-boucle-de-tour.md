# 01. Boucle de tour

Règles du plateau du Potager de Saturne et minutage de référence. Les durées d’animation proviennent de `packages/shared/src/rythme.json` ; le serveur fait autorité sur l’état, les choix par défaut et les délais.

## Principe

Une partie commence par le tirage au dé de l’ordre de passage. En cas d’égalité, les joueurs concernés relancent ; après 20 relances, l’ordre d’arrivée départage l’égalité. L’ordre obtenu reste le même pendant toute la partie.

Une manche comprend l’annonce du tour, le tour de chaque joueur dans cet ordre, puis un mini-jeu commun et ses récompenses. Un seul joueur agit sur le plateau à la fois. Les autres suivent son tour sur la télé et consultent leurs propres compteurs et objets sur leur téléphone.

La durée estimée d’une manche est :

`8 + N × 25 + 200 secondes`

`N` est le nombre de joueurs ; les 8 secondes couvrent l’annonce du tour, les 25 secondes par joueur sont une moyenne de référence et les 200 secondes correspondent au mini-jeu nominal. Cette estimation n’est pas une limite rigide : les choix et les scènes peuvent la faire varier. La cible à huit joueurs reste sous neuf minutes.

## Durées de référence

| Étape | Durée de `RYTHME` | Déroulement |
|---|---:|---|
| Annonce de manche | `debut_tour` : 8 s | Annonce « Tour X / Y », survol du plateau, présentation de la navette ouverte et du Blink, puis caméra vers le joueur actif. |
| Annonce du joueur | `annonce_joueur` : 1,5 s | Caméra sur le pion, carte du joueur mise en avant, téléphone averti que c’est son tour. |
| Choix | `choix_max` : 20 s | Le joueur peut utiliser ses objets, puis lancer le dé. Le dé est lancé automatiquement à l’échéance. |
| Révélation du dé | `de` : 1,5 s | Le résultat du dé est montré sur la télé et le téléphone. |
| Saut d’une case | `saut_case` : 0,45 s par case | Le pion avance case par case ; les événements `pas` du même déplacement sont joués dans l’ordre. |
| Embranchement | `route_max` : 8 s | Le joueur choisit la prochaine case depuis l’embranchement ; la route par défaut est prise à l’échéance. |
| Achat du Blink | `achat_max` : 8 s | À son passage sur le Blink, le joueur accepte ou refuse. Le silence vaut refus. |
| Station | `achat_max` : 8 s | Fenêtre d’achat réservée au joueur qui s’arrête sur une case Station. |
| Effet de la case d’arrivée | `effet_case` : 1,5 s | Résolution et affichage de l’effet ; une scène peut prendre jusqu’à `scene_max` : 8 s. |
| Fin du tour du joueur | `fin_joueur` : 0,5 s | Mise à jour de la carte, puis passage au joueur suivant. |
| Automatisation d’un absent | `auto_absent` : 1,5 s | Le serveur joue l’étape attendue avec ses choix par défaut, sans attendre davantage. |
| Marge de secours de la télé | `secours_marge` : 3 s | Ajoutée à la durée prévue si le serveur attend l’acquittement d’une animation. |

Les étapes sans action ou animation à montrer sont sautées. Les durées des choix sont des échéances maximales, pas des pauses obligatoires : le joueur peut agir ou fermer la Station plus tôt.

## Le tour d’un joueur

### 1. Annonce

La télé annonce le joueur actif, le met en évidence dans la rangée de cartes et cadre son pion. Son téléphone affiche « À toi de jouer ». Les autres téléphones indiquent le joueur actif et conservent les compteurs et l’inventaire privés de leur propriétaire.

### 2. Objets, puis dé

Au début de son tour, avant de lancer le dé, le joueur peut utiliser jusqu’à deux objets. Il n’existe plus de fenêtre commune : aucun autre joueur ne peut agir sur le plateau pendant ce temps. Une fois les objets résolus, le joueur lance son dé. À 20 secondes sans réponse, le serveur le lance automatiquement.

Les effets des objets s’appliquent immédiatement. Il n’y a plus de couches de résolution simultanée ni d’ordre de priorité entre les objets. Un objet qui demande une cible attend le choix de cible prévu par son action.

### 3. Dé et déplacement

Le résultat est révélé pendant 1,5 seconde. Le pion parcourt ensuite son chemin case par case, à 0,45 seconde par saut. La télé suit le joueur actif et montre le nombre de pas restants. Les événements de déplacement normal sont des `pas` successifs ; `deplacement` est réservé aux déplacements forcés.

Les pauses éventuelles sont traitées dans l’ordre du chemin :

- **Embranchement** : le pion s’arrête avant de choisir la prochaine case. Le téléphone présente les suites possibles ; `choisir_route.direction` désigne la prochaine case, et non la destination finale. Après 8 secondes, le serveur choisit la route par défaut ; pour un joueur absent, le choix est automatique après 1,5 seconde.
- **Blink** : le joueur peut acheter le Blink en le traversant ou en s’y arrêtant, si ses pièces le permettent et si l’achat ne lui a pas déjà été proposé pendant ce tour. Il peut aussi l’acheter avant de bouger s’il commence son tour sur sa case. L’achat accepté est débité et le Blink déplacé immédiatement. En l’absence de réponse, le joueur refuse ; un bot prend sa propre décision.
- **Station** : elle n’est proposée que si le joueur termine son déplacement sur cette case. L’offre commune a un stock partagé pendant la manche ; la fenêtre de ce joueur dure au plus 8 secondes. Un inventaire plein empêche l’achat, sauf si un objet est jeté au préalable.

Un déplacement forcé, comme une téléportation ou un recul, ne déclenche pas les effets des cases traversées ni un achat du Blink sur la case d’arrivée.

### 4. Case d’arrivée et fin

À l’arrivée, le serveur résout l’effet de la case et les effets applicables, puis la télé l’affiche. Les scènes durent au plus 8 secondes chacune ; il n’y a plus de plafond de trois scènes par tour. La carte du joueur est mise à jour et l’étape de fin dure 0,5 seconde avant le tour du joueur suivant.

Après le tour du dernier joueur, la page Next.js prend le relais : transition, mini-jeu, récompenses. Le mini-jeu est joué une fois par manche. À quatre joueurs, les récompenses de référence sont de 15, 11, 8 et 4 pièces selon le rang. Le gagnant du mini-jeu choisit en outre un objet gratuit parmi 3 propositions (`mini_jeu.objet_gratuit_gagnant`, actif dans le moteur et dans la simulation depuis le 21 décembre 2026).

## Joueur absent et reprise

Un joueur absent ne bloque pas la manche : le serveur lance son dé et choisit les options par défaut. Les étapes qui attendent ce joueur sont automatisées après 1,5 seconde. Les bots prennent leurs propres décisions, notamment pour l’achat du Blink ; un joueur absent qui ne répond pas à l’offre du Blink le refuse.

La déconnexion ou le retour du joueur entraîne le recalcul du délai de l’étape en cours. Si le serveur redémarre, le point de reprise est le début du tour du joueur actif : celui-ci rejoue son tour depuis son état d’avant-tour, sans faire rejouer les joueurs précédents de la manche.

## Synchronisation avec la télé

Le serveur envoie à la page Télé les événements à jouer et attend les identifiants acquittés par `tele:fini`. Next relaie à Godot les lots par `postMessage` ; Godot acquitte chaque lot en entier quand il a fini de le jouer. Pour une étape synchronisée, le délai de secours est sa durée prévue plus 3 secondes. Sans télé connectée, le serveur n’attend que la durée prévue. Les événements inconnus sont acquittés sans animation afin de ne pas bloquer le tour.

## Règles simultanées abandonnées

Les règles ci-dessous appartiennent à l’ancienne boucle et ne s’appliquent plus :

- lancer les dés et déplacer tous les pions en même temps ;
- fenêtre commune objets-dé, bouton « Prêt » et résolution en trois couches ;
- ordre de priorité par classement pour résoudre les conflits, les objets ou le stock de boutique ;
- choix groupé d’une route entière par mini-carte, puis déplacement simultané ;
- confirmation simultanée du Blink, achat collectif avant déplacement du Blink en fin de tour ;
- résolution joueur par joueur des effets de cases pour départager plusieurs arrivées au même endroit ;
- chevauchement de la fenêtre Station avec le récapitulatif des autres joueurs ;
- plafond de trois scènes par tour et condensation des scènes suivantes ;
- règles de conflit entre joueurs agissant simultanément (objets croisés, arrivées multiples, cases à effet unique).

L’ordre de priorité tiré au sort peut encore départager des classements ou des mini-jeux, mais il ne détermine plus l’ordre des tours.
