# 01. Boucle de tour

Règles du plateau du Potager de Saturne et minutage de référence. Les durées d’animation proviennent de `packages/shared/src/rythme.json` ; le serveur fait autorité sur l’état et les choix par défaut. Règles revues le 28 décembre 2026 : en cas de doute, `docs/superpowers/specs/2026-12-28-retours-soiree.md` l’emporte.

## Principe

Une partie commence par un film court, « Le but du jeu », puis par le tirage au dé de l’ordre de passage. En cas d’égalité, les joueurs concernés relancent ; après 20 relances, l’ordre d’arrivée départage l’égalité. L’ordre obtenu reste le même pendant toute la partie. La télé et les téléphones montrent les faces des dés, pas des chiffres.

Une manche comprend l’annonce du tour, le tour de chaque joueur dans cet ordre, puis un mini-jeu commun et ses récompenses. Une fois le Chaos ouvert, un tour sur deux, un événement du plateau s’ajoute à l’annonce (`02-economie.md`). Un seul joueur agit sur le plateau à la fois. Les autres suivent son tour sur la télé, parient sur les dés à venir, ou répondent à un duel ; ils gardent leurs compteurs et leurs objets sur leur téléphone.

**Aucune décision n’a de limite de temps.** C’est la table qui presse. Un joueur déconnecté joue seul après 1,5 s (`auto_absent`). Pour un joueur endormi, le Capitaine voit après 30 s un bouton qui joue à sa place le choix par défaut.

**Le plateau s’ouvre peu à peu** (`packages/shared/src/evolution.ts`). Au premier tour, il n’y a que des cases +4 et +2, le Blink et la Citerne. Arrivent ensuite, dans cet ordre : cases rouges, paris, navettes, boutique et objets, Chaos et événements du plateau, attractions et duels, puis le Crépuscule et la boutique au complet. Une case fermée donne 2 pièces. Ce qui n’est pas ouvert ne se voit nulle part.

La durée estimée d’une manche est :

`18 + N × 35 + 330 secondes`

`N` est le nombre de joueurs ; les 18 secondes couvrent l’annonce du tour, événements du plateau compris, les 35 secondes par joueur comptent le temps de réfléchir sans délai, et les 330 secondes un mini-jeu tout compris (`duree` dans `reglages.json`). Cette estimation n’est pas une limite : personne n’est pressé, et les mini-jeux n’ont pas tous la même longueur. À huit joueurs, une manche dure environ dix minutes et demie ; à dix, un peu moins de douze.

## Durées de référence

| Étape | Durée de `RYTHME` | Déroulement |
|---|---:|---|
| Annonce de manche | `debut_tour` : 10 s | Annonce « Tour X / Y », le Tournesol change de côté, le plateau entier avec les navettes ouvertes, puis une descente lente vers le Blink, sans jamais tourner (retour du 28 décembre 2026), puis caméra vers le joueur actif. Une nouveauté ouverte ce tour-ci est montrée en plus, puis expliquée en une phrase. Au premier tour du Crépuscule, 6 s de plus (`crepuscule`). |
| Événement du plateau | 7 à 8 s, un tour sur deux | Une phrase, la caméra sur les lieux, puis une marque posée sur le plateau tant que l’effet dure. Deux événements demandent une réponse au téléphone, sans limite de temps. |
| Annonce du joueur | `annonce_joueur` : 2,5 s | Caméra sur le pion, carte du joueur mise en avant, téléphone averti que c’est son tour. |
| Choix | Sans limite | Le joueur peut utiliser ses objets, puis lancer le dé. |
| Paris des autres | `paris_min` : 5 s | Une fois les paris ouverts sur le plateau. Fermés au lancer ; on peut aussi parier d’avance sur les dés suivants. Un dé frappé plus tôt attend la fin de ces 5 s, ou que tous aient parié ou passé. |
| Révélation du dé | `de` : 3 s | Le résultat du dé est montré sur la télé et le téléphone. |
| Saut d’une case | `saut_case` : 0,7 s par case | Le pion avance case par case ; les événements `pas` du même déplacement sont joués dans l’ordre. |
| Embranchement | Sans limite | Le joueur choisit la prochaine case depuis l’embranchement. Au Tournesol, une des deux routes a un prix ; payer fait tourner la fleur (`tournesol_tourne` : 2,4 s). |
| Attraction | Sans limite | Serre, Lunette, Pie ou Cueillette, en passant ou en s’arrêtant. Le téléphone demande d’abord « Entrer » ou « Passer ». Le pion ne s’arrête que s’il peut y faire quelque chose, et une fois par tour devant chacune. |
| Péage d’une Pousse | `pousse_peage` : 1,4 s | Payé en entrant sur la case, sans question. |
| Achat du Blink | `achat_blink` : 5,2 s, puis `blink_deplace` : 3 s | Le joueur qui passe sur le Blink avec assez de pièces choisit de l’acheter ou de le laisser, sans limite de temps. S’il l’achète, la télé joue la scène de l’achat, puis montre la nouvelle place du Blink. |
| Station | Sans limite | « Entrer » ou « Passer », puis la fenêtre d’achat du joueur qui passe devant une Station ou s’y arrête. Une par tour, et seulement s’il peut acheter quelque chose. |
| Effet de la case d’arrivée | `effet_case` : 3 s, `chaos` : 7 s | Résolution et affichage de l’effet ; une scène peut prendre jusqu’à `scene_max` : 8 s. |
| Duel de dés | `duel_annonce` : 2,4 s, `duel_des` : 4 s | Les deux joueurs lancent leur dé sur leur téléphone, dans l’ordre qu’ils veulent. |
| Fin du tour du joueur | `fin_joueur` : 1 s | Mise à jour de la carte, puis passage au joueur suivant. |
| Automatisation d’un absent | `auto_absent` : 1,5 s | Le serveur joue l’étape attendue avec ses choix par défaut, sans attendre davantage. |
| Marge de secours de la télé | `secours_marge` : 8 s | Ajoutée à la durée prévue si le serveur attend l’acquittement d’une animation. |

Les étapes sans action ou animation à montrer sont sautées.

## Le tour d’un joueur

### 1. Annonce

La télé annonce le joueur actif, le met en évidence dans la rangée de cartes et cadre son pion. Son téléphone affiche « À toi de jouer ». Les autres téléphones indiquent le joueur actif et conservent les compteurs et l’inventaire privés de leur propriétaire.

### 2. Objets, puis dé

Au début de son tour, avant de lancer le dé, le joueur peut utiliser jusqu’à deux objets. Il n’existe plus de fenêtre commune : aucun autre joueur ne peut agir sur le plateau pendant ce temps. Une fois les objets résolus, le joueur lance son dé.

Les effets des objets s’appliquent immédiatement. Il n’y a plus de couches de résolution simultanée ni d’ordre de priorité entre les objets. Un objet qui demande une cible attend le choix de cible prévu par son action.

### 3. Dé et déplacement

Le résultat est révélé pendant 3 secondes : le dé roule, ralentit, hésite, s’arrête. Les paris des autres joueurs se règlent à ce moment-là (`02-economie.md`), pendant que le pion part. Le pion parcourt ensuite son chemin case par case, à 0,7 seconde par saut. La télé suit le joueur actif et montre le nombre de pas restants. Les événements de déplacement normal sont des `pas` successifs ; `deplacement` est réservé aux déplacements forcés.

Le pion peut marquer cinq sortes de pause, dans l’ordre du chemin :

- **Embranchement** : le pion s’arrête avant de choisir la prochaine case. Le téléphone présente les suites possibles ; `choisir_route.direction` désigne la prochaine case, et non la destination finale. Le joueur prend son temps ; pour un joueur absent, la route par défaut est prise après 1,5 seconde.
- **Blink** : un joueur qui passe sur le Blink avec assez de pièces l’achète ou le laisse, puis finit ses pas. La règle est la même pour un arrêt sur la case et pour un joueur qui commence son tour dessus (la question vient avant le départ). Un bot achète, un absent n’achète pas. Un seul Blink par tour. Acheté, le Blink part aussitôt ailleurs, jamais sur la case d’un joueur ni à moins de 5 cases devant un joueur (`03-cases.md`). Sans assez de pièces, le pion continue ; s’il s’arrête là, la télé annonce qu’il n’a pas assez de pièces.
- **Station** : elle vend aussi à qui ne fait que passer. Le pion fait halte et le joueur choisit d’entrer ou de passer. S’il entre, il achète puis ferme la fenêtre, sans limite de temps, et le pion finit ses pas ; s’il passe, le pion repart aussitôt. Une seule halte par tour, car toutes les Stations d’une manche vendent la même offre, avec un stock commun. Pas de halte si le joueur ne peut rien acheter (pièces, inventaire plein, stock épuisé) ou s’il est absent.
- **Attraction** : même principe que la Station, « Entrer » ou « Passer », puis une question par halte (`03-cases.md`). La Cueillette repose la sienne après chaque pomme.
- **Pousse** : entrer sur la Pousse d’un autre lui verse un péage. Si le Blink est sur la même case, l’achat passe avant.

Un déplacement forcé, comme une téléportation ou un recul, ne déclenche ni les effets des cases traversées, ni un achat du Blink sur la case d’arrivée, ni péage, ni attraction, ni duel.

### 4. Case d’arrivée, duel et fin

À l’arrivée, le serveur résout l’effet de la case et les effets applicables, puis la télé l’affiche. Les scènes durent au plus 8 secondes chacune ; il n’y a plus de plafond de trois scènes par tour.

Une fois les attractions ouvertes, un pion qui finit son lancer sur une case occupée défie l’occupant, le plus riche s’ils sont plusieurs. Chacun lance un dé ; le plus petit verse la mise à l’autre, ou ce qu’il a. Égalité : rien ne change de main. Pas de duel sur la place de départ, contre un joueur en veille, ni entre deux joueurs sans pièces. Le dé d’un absent part après 1,5 seconde.

La carte du joueur est mise à jour et l’étape de fin dure 1 seconde avant le tour du joueur suivant.

Après le tour du dernier joueur, la page Next.js prend le relais : transition, mini-jeu, récompenses. Pendant la transition, une roue montre tous les mini-jeux jouables et s’arrête sur celui que le serveur a tiré (`roue_mini_jeu` 4,5 s, puis `roue_resultat` 3,5 s ; sans télé à l’entrée de la phase, ou avec un seul jeu possible, la transition garde ses 5 s). Le mini-jeu est joué une fois par manche. La première fois dans la partie, il est précédé de son film, puis d’un entraînement sans points ; les deux se passent si tous les humains connectés votent « Passer ». À quatre joueurs, les récompenses de référence sont de 15, 11, 8 et 4 pièces selon le rang. Une fois la boutique ouverte, le gagnant du mini-jeu choisit en outre un objet gratuit parmi 3 propositions (`mini_jeu.objet_gratuit_gagnant`, actif dans le moteur et dans la simulation depuis le 21 décembre 2026).

## Joueur absent et reprise

Un joueur absent ne bloque pas la manche : le serveur lance son dé et choisit les options par défaut. Les étapes qui attendent ce joueur sont automatisées après 1,5 seconde. Les bots prennent leurs propres décisions. Un absent n’achète pas le Blink, ne fait halte ni devant une Station ni devant une attraction, et ne paie jamais pour tourner le Tournesol. Un joueur connecté qui ne répond pas n’est pas un absent : la table l’attend, et le Capitaine peut jouer pour lui après 30 s (`apps/server/src/moteur/attente-moteur.ts`).

Un joueur qui revient avant que le serveur ait joué pour lui retrouve la question en cours. Si le serveur redémarre, le point de reprise est le début du tour du joueur actif : celui-ci rejoue son tour depuis son état d’avant-tour, sans faire rejouer les joueurs précédents de la manche.

Après un redémarrage, le premier téléphone revenu relance la partie, et les autres ont 15 secondes pour revenir avant que le serveur joue à leur place. Un mini-jeu, lui, recommence à son début et ne repart que lorsque toute la table est là, ou 15 secondes après le premier retour : la télé dit « On attend que tout le monde revienne. »

## Synchronisation avec la télé

Le serveur envoie à la page Télé les événements à jouer et attend les identifiants acquittés par `tele:fini`. Next relaie à Godot les lots par `postMessage` ; Godot acquitte chaque lot en entier quand il a fini de le jouer. Pour une étape synchronisée, le délai de secours est sa durée prévue plus 8 secondes. Sans télé connectée, le serveur n’attend que la durée prévue. Les événements inconnus sont acquittés sans animation afin de ne pas bloquer le tour.

## Règles simultanées abandonnées

Les règles ci-dessous appartiennent à l’ancienne boucle et ne s’appliquent plus :

- lancer les dés et déplacer tous les pions en même temps ;
- fenêtre commune objets-dé, bouton « Prêt » et résolution en trois couches ;
- ordre de priorité par classement pour résoudre les conflits, les objets ou le stock de boutique ;
- choix groupé d’une route entière par mini-carte, puis déplacement simultané ;
- confirmation simultanée du Blink, achat collectif avant déplacement du Blink en fin de tour ;
- résolution joueur par joueur des effets de cases pour départager plusieurs arrivées au même endroit ;
- chevauchement de la fenêtre Station avec le récapitulatif des autres joueurs ;
- plafond de trois scènes par tour et condensation des scènes suivantes ;
- règles de conflit entre joueurs agissant simultanément (objets croisés, arrivées multiples, cases à effet unique).

L’ordre de priorité tiré au sort peut encore départager des classements ou des mini-jeux, mais il ne détermine plus l’ordre des tours.
