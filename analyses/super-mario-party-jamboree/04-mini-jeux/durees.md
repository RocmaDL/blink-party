# Durées des mini-jeux : tableau complet, statistiques et méthode

[Retour à l’index des mini-jeux](README.md)

## Ce qu’il faut retenir

- **Mini-jeu de fin de tour** (chacun pour soi, 1 contre 3, 2 contre 2 : 53 mini-jeux) : durée de jeu estimée moyenne **43 s**, médiane **38 s** (fourchette moyenne 33–52 s).
- En ajoutant le temps hors jeu (sélection, écran d’explication, compte à rebours, résultats), estimé à 35–80 s, un mini-jeu de fin de tour occupe **environ 68 à 132 s**, soit **environ 1 à 2 minutes** (point médian ≈ 100 s, un peu plus d’une minute et demie).
- **Ensemble des 78 mini-jeux jouables en mode Mario Party** (y compris duels, objets, face-à-face et boss) : moyenne **62 s**, médiane **39 s**. La moyenne est tirée vers le haut par les face-à-face et les boss (2 à 5 minutes chacun).
- La limite de temps affichée n’est pas la durée réelle : sur les mini-jeux de fin de tour, la plupart des limites longues (3 ou 5 minutes) sont des filets de sécurité contre l’égalité, pas la durée normale.
- Toutes les valeurs « estimées » sont des estimations de l’analyste, construites selon la méthode ci-dessous. Aucune mesure chronométrée systématique n’a été trouvée dans les sources publiques.

## Statistiques par catégorie

Durée de jeu estimée, point médian de la fourchette de chaque mini-jeu, hors temps hors jeu. « Estimés » : nombre de mini-jeux pour lesquels une fourchette a pu être construite.

| Catégorie | Mini-jeux | Estimés | Moyenne | Médiane | Min–max |
|---|---|---|---|---|---|
| Chacun pour soi (4 joueurs) | 29 | 29 | 41 s | 38 s | 12–75 s |
| 1 contre 3 | 12 | 12 | 33 s | 34 s | 25–38 s |
| 2 contre 2 | 12 | 12 | 56 s | 55 s | 9–90 s |
| Duels | 5 | 5 | 30 s | 30 s | 10–45 s |
| Mini-jeux d’objet (solo) | 5 | 5 | 11 s | 10 s | 6–20 s |
| Face-à-face (Showdown, recrutement des camarades) | 10 | 10 | 154 s | 150 s | 105–240 s |
| Boss | 5 | 5 | 168 s | 150 s | 150–240 s |
| Koopathlon (pièces et Survivathlon) | 14 | 4 | 28 s | 25 s | 25–38 s |
| Brigade anti-Bowser (Bowser Kaboom Squad, coop à 8) | 10 | 1 | 60 s | 60 s | 60–60 s |
| Rythme (Cuisine en cadence) | 10 | 0 | non trouvé | non trouvé | – |
| Jamboree TV : mini-jeux souris (édition Nintendo Switch 2) | 14 | 10 | 67 s | 64 s | 30–90 s |
| Jamboree TV : Bowser Show, caméra et micro (édition Nintendo Switch 2) | 6 | 3 | 28 s | 30 s | 15–40 s |
| **Fin de tour (FFA + 1c3 + 2c2)** | 53 | 53 | 43 s | 38 s | 9–90 s |
| **Mode Mario Party (78)** | 78 | 78 | 62 s | 39 s | 6–240 s |
| **Jeu de base (112)** | 112 | 83 | 61 s | 38 s | 6–240 s |
| **Total avec Jamboree TV (132)** | 132 | 96 | 60 s | 42 s | 6–240 s |

## Niveau de preuve

Sur les 53 mini-jeux de fin de tour : 7 ont une durée fixe documentée, 6 une limite documentée avec fin anticipée possible, 9 une structure en manches documentée sans durée, 31 reposent sur une estimation de l’analyste (course ou survie sans durée normale documentée).

## Méthode

1. **Limite documentée.** Relevée dans la page Super Mario Wiki de chaque mini-jeu (texte des règles, conditions de fin, seuils de succès). Quand le jeu affiche une limite sans que la source la chiffre, la mention est « limite présente, non chiffrée ».
2. **Durée fixe (F).** Le chronomètre va toujours au bout (jeux à pièces de 30 s, Twist and Sort à 45 s, flipper de Waluigi à 180 s). Durée réelle = limite.
3. **Limite avec fin anticipée (L).** Survie ou objectif à atteindre. Fourchette entre environ 60–70 % de la limite et la limite entière, ajustée au cas par cas (un mini-jeu de survie à 60 s finit souvent avant, un 1 contre 3 de 30 s rarement).
4. **Course avec repli à 3 ou 5 minutes (E).** Le repli n’est pas retenu. Quand un succès fixe un temps d’expert (Night Lights sous 15 s, Hammer It Home sous 24 s, Tiny Triathlon sous 25 s, Pickax Dash sous 10 s), la fourchette va de ce temps à environ 1,6 fois ce temps. Sinon, estimation par analogie avec les mini-jeux de structure proche.
5. **Structure en manches (S).** Nombre de manches × durée plausible d’une manche (animation comprise). Exemple : Prime Cut, 3 manches de 10 s plus la découpe et le calcul, soit 45–60 s.
6. **Non trouvé.** Quand aucune limite ni structure exploitable n’est documentée (jeux à pièces du Koopathlon, rythme, une partie des jeux coopératifs à huit et de Jamboree TV), aucune valeur n’est inventée ; ces mini-jeux sont exclus des moyennes.
7. **Temps hors jeu (estimation non mesurée).** Hypothèses de l’analyste pour un mini-jeu de fin de tour en règles classiques : annonce et roulette de sélection 5–10 s ; écran d’explication des règles 15–45 s (attesté par une note de mise à jour ; dans Super Mario Party, l’entraînement se faisait sur cet écran, ce qui n’a pas été confirmé pour Jamboree ; la durée dépend des joueurs, qui valident quand ils sont prêts) ; introduction et compte à rebours 5–10 s ; fin, annonce du vainqueur et versement des pièces 10–15 s. Total 35–80 s. À vérifier en test chronométré avant tout usage chiffré.
8. **Contrôle de cohérence.** Le jeu annonce environ 90 minutes pour 10 tours (Shacknews, Nintendo Wire, Tom’s Guide), soit environ 9 minutes par tour. Avec un mini-jeu de fin de tour d’environ 1 min 40 tout compris, il reste un peu plus de 7 minutes pour les quatre déplacements, les événements de plateau, les duels, les face-à-face et les boss occasionnels. L’ordre de grandeur est cohérent.

## Tableau complet des 132 mini-jeux

Codes de preuve : F fixe, L limite avec fin anticipée, S structure, E estimation, – non trouvé. Contexte : « fin de tour » (tirage de fin de tour), « plateau » (autres déclencheurs du mode Mario Party), « autre mode », « Switch 2 » (Jamboree TV).

| Catégorie | Nom français | Nom anglais | Contexte | Limite documentée | Durée de jeu estimée | Preuve |
|---|---|---|---|---|---|---|
| Chacun pour soi | Pont en déconstruction | Lumber Tumble | fin de tour | non documentée (le parcours a une fin) | 30–50 s | E |
| Chacun pour soi | Jeux du cirque | Big-Top Quiz | fin de tour | non documentée | 45–75 s | S |
| Chacun pour soi | Reproduction photo | Camera-Ready | fin de tour | non documentée | 45–75 s | S |
| Chacun pour soi | Manège survolté | Scare-ousel | fin de tour | limite présente, durée non chiffrée par la source | 30–60 s | E |
| Chacun pour soi | Conquête spatiale | Snag the Flags | fin de tour | repli à 3 min ; fin normale quand les 60 drapeaux sont pris | 45–75 s | E |
| Chacun pour soi | Pluie de sandwichs | Sandwiched | fin de tour | 60 s | 40–60 s | L |
| Chacun pour soi | Chemin brûlant | Hot Cross Blocks | fin de tour | repli à 5 min | 45–90 s | E |
| Chacun pour soi | Mauvaises ondes | Light-Wave Battle | fin de tour | limite présente, durée non chiffrée | 40–60 s | E |
| Chacun pour soi | Intrus cachés | Thwomp the Difference | fin de tour | limite par manche, non chiffrée | 50–80 s | S |
| Chacun pour soi | Souffle glacial | Cold Front | fin de tour | non chiffrée pour le mode normal | 25–45 s | E |
| Chacun pour soi | Panique magmatique | Hot-Hot Hop | fin de tour | 45 s | 30–45 s | L |
| Chacun pour soi | Domino Whomp | Domination | fin de tour | 10 s de martelage | 15–25 s | F |
| Chacun pour soi | Lancer franc | Three Throw | fin de tour | 30 s | 30 s | F |
| Chacun pour soi | Pierre qui roule | Granite Getaway | fin de tour | non documentée (parcours fixe) | 30–45 s | E |
| Chacun pour soi | Penchant pour le golf | Tilt-a-Golf | fin de tour | limite par parcours, non chiffrée | 60–90 s | S |
| Chacun pour soi | Illumination de château | Night Lights | fin de tour | repli à 3 min | 15–30 s | E |
| Chacun pour soi | Coups sur clous | Hammer It Home | fin de tour | repli à 3 min | 25–40 s | E |
| Chacun pour soi | Tri marin | Twist and Sort | fin de tour | 45 s | 45 s | F |
| Chacun pour soi | Atmosphère électrique | Shuttle Scuttle | fin de tour | non documentée | 20–40 s | E |
| Chacun pour soi | Mini-triathlon | Tiny Triathlon | fin de tour | non documentée | 25–40 s | E |
| Chacun pour soi | Pioche au trésor | Pickax Dash | fin de tour | repli à 3 min | 10–20 s | E |
| Chacun pour soi | Clés en mains | Gate Key-pers | fin de tour | 3 min au maximum | 45–90 s | E |
| Chacun pour soi | Pinglisses sur la banquise | Sled to the Edge | fin de tour | non documentée (un seul lâcher) | 10–15 s | E |
| Chacun pour soi | Patin sur pièces | Rinks to Riches | fin de tour | 30 s | 30 s | F |
| Chacun pour soi | Monnaie à bascule | Treetop Treasure | fin de tour | 30 s | 30 s | F |
| Chacun pour soi | Trésors maritimes | Treasure Divers | fin de tour | limite présente, non chiffrée | 30–40 s | E |
| Chacun pour soi | Plateformes péril | Platform Peril | fin de tour | non documentée | 30–45 s | E |
| Chacun pour soi | Auto-tamponneuse ! | Stamp Out! | fin de tour | limite présente, non chiffrée | 30–40 s | E |
| Chacun pour soi | Fourmilis dans les jambes | Trample-line | fin de tour | limite présente, non chiffrée | 30–45 s | E |
| 1 contre 3 | Canon au crépuscule | Sunset Standoff | fin de tour | non documentée | 30–45 s | S |
| 1 contre 3 | Frénésie à l’emporte-pièce | Cookie Cutters | fin de tour | 30 s | 30 s | F |
| 1 contre 3 | Largage de pointes | Unfriendly Flying Object | fin de tour | limite présente, non chiffrée | 30–45 s | E |
| 1 contre 3 | Partie de cache-frappe | Lost and Pound | fin de tour | non documentée | 30–45 s | S |
| 1 contre 3 | Archerie sur rail | Arch Rivals | fin de tour | 30 s (fin dès 100 points) | 25–30 s | L |
| 1 contre 3 | Roule-Mabroules | On-Again, Off-Again | fin de tour | limite présente, non chiffrée | 30–45 s | E |
| 1 contre 3 | Match de booxe | Broozer Bash | fin de tour | 30 s | 20–30 s | L |
| 1 contre 3 | Pêche à la cage | Cage Catch | fin de tour | limite présente, non chiffrée | 20–40 s | E |
| 1 contre 3 | La riche rivière de Plessie | Income Stream | fin de tour | non documentée (parcours fixe) | 30–45 s | E |
| 1 contre 3 | Boules surprises | Blame It on the Crane | fin de tour | limite présente, non chiffrée | 30–45 s | E |
| 1 contre 3 | Bataille de neige | Snow Brawl | fin de tour | non chiffrée | 20–40 s | E |
| 1 contre 3 | Panique boursière | Squeaky Shakedown | fin de tour | 30 s | 25–30 s | L |
| 2 contre 2 | Rappel sur le fil | Rocky Rope Race | fin de tour | repli à 3 min | 30–60 s | E |
| 2 contre 2 | Fruits sélectifs | Pickin’ Produce | fin de tour | 30 s | 30 s | F |
| 2 contre 2 | À parts égales | Prime Cut | fin de tour | 3 manches de 10 s | 45–60 s | S |
| 2 contre 2 | Dorrie-pédalo | Dorrie Pedal-Paddle | fin de tour | repli à 3 min | 40–70 s | E |
| 2 contre 2 | Bras de fer mécanique | Robo Arm Wrestle | fin de tour | 10 s (« bataille de 10 secondes » selon le texte du jeu) | 8–10 s | L |
| 2 contre 2 | Ombres superposées | Shadow Play | fin de tour | limite par manche, non chiffrée | 45–90 s | S |
| 2 contre 2 | Mémoire partagée | Match Makers | fin de tour | repli à 3 min | 45–90 s | E |
| 2 contre 2 | Les mèches panique | Defuse or Lose | fin de tour | 2 min 30 + 30 s au maximum | 60–120 s | E |
| 2 contre 2 | Saute-canon | Jump the Gun | fin de tour | repli à 3 min | 40–70 s | E |
| 2 contre 2 | Co-pilotage | Two-Axis Taxi | fin de tour | repli à 3 min | 45–75 s | E |
| 2 contre 2 | Rouage de la fortune | Tricky Turntable | fin de tour | 7 manches de 10 s | 80–100 s | S |
| 2 contre 2 | Trésor au lasso | Coin Corral | fin de tour | non chiffrée (inversion du tapis à 30 s) | 45–60 s | E |
| Duels | Pêche à la minute | Fast Fishing | plateau | fenêtre de 3 s après la touche | 5–15 s | E |
| Duels | Distribaffe | Slappy-Go-Round | plateau | 60 s | 30–60 s | L |
| Duels | Bowling à l’ancienne | Stone-Eye Bowling | plateau | 10 s de visée | 15–20 s | S |
| Duels | Fuzzys à la perche | Fuzzy Heights | plateau | 30 s | 30 s | F |
| Duels | Billes en tête | All the Marbles | plateau | repli à 3 min | 30–60 s | E |
| Objet | Bille roulante | Roll with It | plateau | 15 s | 8–15 s | L |
| Objet | Trajectoire sur roue | Prize Line | plateau | 30 s au maximum | 5–15 s | L |
| Objet | Poussée de pierre | A Stone’s Throw | plateau | 10 s au maximum | 3–10 s | L |
| Objet | Paire payante | Flip ’n Find | plateau | 30 s au maximum | 10–30 s | L |
| Objet | Belle bagatelle | Prize Drop | plateau | 15 s au maximum | 3–15 s | L |
| Face-à-face | Mix de Mario | Mario’s Three-peat | plateau | 30 s pour l’épreuve 1 ; épreuves 2 et 3 à élimination | 120–180 s | S |
| Face-à-face | Énigmes au manoir de Luigi | Luigi Rescue Operation | plateau | 5 min (hors mode Mario Party) | 180–300 s | E |
| Face-à-face | Le répit de Peach | Peach’s Day Off | plateau | 45 s pour l’épreuve 3 ; autres non chiffrées | 150–210 s | S |
| Face-à-face | Parcours sportif de Daisy | Daisy’s Field Day | plateau | non documentée | 120–180 s | E |
| Face-à-face | Quiz télévisé de Wario | Wario’s Buzzer Beater | plateau | non documentée | 120–180 s | S |
| Face-à-face | Flipper avec Waluigi | Waluigi’s Pinball Arcade | plateau | 180 s | 180 s | F |
| Face-à-face | Course à dos de Yoshi | Yoshi’s Mountain Race | plateau | 5 min (hors mode Mario Party) | 120–180 s | E |
| Face-à-face | Snowboard avec Harmonie | Rosalina’s Radical Race | plateau | non documentée | 90–150 s | E |
| Face-à-face | Bongo rythmique de DK | DK’s Konga Line | plateau | non documentée (morceau fixe de 75 notes) | 90–120 s | E |
| Face-à-face | Sur le ring de Bowser Jr. | Jr.’s Jauntlet | plateau | manches d’environ 5 s ; total non documenté | 90–150 s | S |
| Boss | Face à Dranguille | Dragoneel Slayers | plateau | 3 min | 120–180 s | L |
| Boss | Face à Méga Butitine | Mega Stingby Stompers | plateau | 3 min | 120–180 s | L |
| Boss | Face à Méga Torti Taupe | Mega Rocky Wrench Wreckers | plateau | 3 min | 120–180 s | L |
| Boss | Face à Boss Frère Sumo | Boss Sumo Bro Blitzers | plateau | manches de 45 s ; 3 min au total | 120–180 s | L |
| Boss | Face au faux Bowser | Bowser Crashers | plateau | 5 min | 180–300 s | L |
| Koopathlon | Tape taupe mécanique | Noggin Knock | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Casse-brikoopa | Brick Breaker | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Cuisson parfaite | Gold ’n Brown | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Sables piquants | Spike’s Gambit | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Chute des prix | Down the Hatch | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Cybercircuit | Lane Change | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Panneau d’alignement | Coin Conveyor | autre mode | non trouvée | non trouvé | – |
| Koopathlon | En plus grand nombre | Which Door Has More? | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Canonnade de haut vol | Sky-High Cannons | autre mode | non trouvée | non trouvé | – |
| Koopathlon | Tout feu, tout flamme | Burning Bridges | autre mode | limite présente, non chiffrée | non trouvé | – |
| Koopathlon | Fuite en fer | Castle Hassle | autre mode | 30 s | 20–30 s | L |
| Koopathlon | Chance au trésor | Sleight of Shell | autre mode | non documentée (3 manches) | 30–45 s | S |
| Koopathlon | Montée périlleuse | Fire Away | autre mode | 30 s | 20–30 s | L |
| Koopathlon | Casse-pipe de tuiles | The Floor Is Falling | autre mode | 30 s | 20–30 s | L |
| Brigade anti-Bowser | Jus de pomme artisanal | Juiceworks | autre mode | limite présente, non chiffrée | non trouvé | – |
| Brigade anti-Bowser | À la volée | Ball Volley | autre mode | non documentée (3 manches) | non trouvé | – |
| Brigade anti-Bowser | Bingo-canon | Ballistic Bingo | autre mode | non documentée (3 manches) | non trouvé | – |
| Brigade anti-Bowser | Grand Bob-ombardement | Bath Bob-ombs | autre mode | non documentée (fin après 150 Bob-omb) | non trouvé | – |
| Brigade anti-Bowser | Arrose-Chomp | Chomp Wash | autre mode | non documentée | non trouvé | – |
| Brigade anti-Bowser | Huit à la suite | Match! That! Item! | autre mode | 60 s | 60 s | F |
| Brigade anti-Bowser | Dans le bon ordre | Trading Cards | autre mode | non documentée (4 manches) | non trouvé | – |
| Brigade anti-Bowser | Course contre Wiggler | Ski-daddle | autre mode | non chiffrée (au moins 45 s d’après le barème) | non trouvé | – |
| Brigade anti-Bowser | En un sens | Look This Way | autre mode | non documentée (10 manches) | non trouvé | – |
| Brigade anti-Bowser | Puzzles à tout va | Puzzle Pandemonium | autre mode | non documentée | non trouvé | – |
| Rythme | Ragoût acoustique | Soup Troupe | autre mode | non trouvée | non trouvé | – |
| Rythme | Quatuor à la cuillère | Parfait the Course | autre mode | non trouvée | non trouvé | – |
| Rythme | Gâteau en gamme | Whisk Cream | autre mode | non trouvée | non trouvé | – |
| Rythme | Beurre à la mesure | Spread ’n Butter | autre mode | non trouvée | non trouvé | – |
| Rythme | Tempo à la poêle | Short-Stack Chef | autre mode | non trouvée | non trouvé | – |
| Rythme | Burgers baroques | Burger Builders | autre mode | non trouvée | non trouvé | – |
| Rythme | Sandwichs symphoniques | Footlong Frenzy | autre mode | non trouvée | non trouvé | – |
| Rythme | Chorégraphie du curry | Copycat Curry | autre mode | non trouvée | non trouvé | – |
| Rythme | Opérette des brochettes | En Barb! | autre mode | non trouvée | non trouvé | – |
| Rythme | Ballade de la salade | On the Beet | autre mode | non trouvée | non trouvé | – |
| JTV souris | Carapaces sur table | Shell Hockey | Switch 2 | 60 s | 60 s | F |
| JTV souris | Courrier indésirable | Bowser Filter | Switch 2 | 3 min (2 contre 2) ; 90 s (coop) | 60–120 s | E |
| JTV souris | Empile-peluches | Stuffie Stacker | Switch 2 | limite présente, non chiffrée | non trouvé | – |
| JTV souris | Carambolage | Pull-Back Attack | Switch 2 | 60 s | 60 s | F |
| JTV souris | Avalanche de dominos | Domino Effect | Switch 2 | repli à 3 min | 60–120 s | E |
| JTV souris | Bob-omb de peinture | Bob-omb Makeover | Switch 2 | non chiffrée en 2 contre 2 ; 90 s en coop | 45–90 s | S |
| JTV souris | Sauvetage sous tension | Toad-ally Electric Escape | Switch 2 | repli à 3 min ; 90 ou 120 s en coop | 60–120 s | E |
| JTV souris | À fond les ballons | Ice and Easy | Switch 2 | non documentée (3 manches) | 45–75 s | S |
| JTV souris | Rangement explosif | Bob-omb Toss | Switch 2 | non chiffrée en 2 contre 2 ; 60 s en coop | non trouvé | – |
| JTV souris | Pêche épineuse | Net Gains | Switch 2 | non documentée (15 manches) | non trouvé | – |
| JTV souris | Tour de main | Get a Grip | Switch 2 | non chiffrée en 2 contre 2 ; 60 s à deux en coop | 40–60 s | E |
| JTV souris | À en perdre la boule | What’s the Scoop? | Switch 2 | limite présente, non chiffrée | non trouvé | – |
| JTV souris | Fête des voisins | Knock-Knock Match | Switch 2 | non chiffrée en 2 contre 2 ; 90 ou 120 s en coop | 60–90 s | E |
| JTV souris | Goombas en chantier | Goomba Scoopas | Switch 2 | 30 s | 30 s | F |
| JTV Bowser Show | Fine fleur du fitness | Talking Flower Says | Switch 2 | non documentée (5 manches) | non trouvé | – |
| JTV Bowser Show | Interro surprise | Hitting It Rich | Switch 2 | 15 s | 15 s | F |
| JTV Bowser Show | Acrobaties Goombas | Goombalancing Act | Switch 2 | limite présente, non chiffrée | non trouvé | – |
| JTV Bowser Show | Freinage de précision | Bowser Chicken | Switch 2 | 2 manches de 10 s | 25–35 s | S |
| JTV Bowser Show | Parcours de vocalises | Speak Up, Junior! | Switch 2 | 2 manches de 15 s | 35–45 s | S |
| JTV Bowser Show | Le rythme dans la peau | Bowser Beats | Switch 2 | non documentée | non trouvé | – |

Sources : Super Mario Wiki (pages de chaque mini-jeu), Nintendo Life (guide de tous les mini-jeux), estimations de l’analyste. Voir [sources](../sources.md).
