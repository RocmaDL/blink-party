# 05 · Modes et contenu

Inventaire complet au 2026-12-18 : 2 modes de jeu, 2 formats (Solo, Équipes), 8 plateaux, 10 types de cases, 15 objets, 8 modificateurs, 54 mini-jeux (voir `04-mini-jeux/`). Aucun DLC.

## 1. Modes de jeu

| Mode | Description | Source |
|---|---|---|
| Plateau (« Board Game ») | Mode principal : plateau, objets, mini-jeu à chaque tour, trophées | [Steam], [Guide-Steam] |
| Mini-jeux seuls (« Minigames only ») | Enchaînement des mini-jeux activés, points et podium ; écran retravaillé en 1.13, sauvegarde possible depuis 1.14.1 | [Steam], [PN 2023-08-28], [PN 2024-07-28] |
| Format Solo | Chacun pour soi, le format historique | [PN 2024-05-19] |
| Format Équipes (1.14, mai 2024) | 2v2, 3v3, 4v4, 2v2v2, 2v2v2v2 ; trophées, clés et objets partagés ; Pummel Awards par équipe ; tir allié désactivé par défaut | [PN 2024-05-19] |
| Local, en ligne, mixte | Jusqu’à 8 joueurs ; un salon en ligne peut accueillir plusieurs joueurs locaux par machine (le studio demande « combien de joueurs en ligne et locaux » dans ses demandes de rapport de bug) | [Steam-API], [D5] |
| Bots | Complètent les places libres, trois niveaux ; remplacent un joueur déconnecté | [PN 2018-09-27], [PN 2024-07-28] |
| Sauvegarde et reprise | L’hôte sauvegarde et recharge une partie ; reconnexion à une partie en ligne pendant 20 minutes depuis 1.14.1 | [Guide-Steam], [PN 2024-07-28] |
| Mods (Workshop) | Plateaux et mini-jeux créés par les joueurs avec l’éditeur intégré (1.12.1) ; 3 004 créations publiées | [PN 2022-12-08], [Workshop] |
| Défi Arcade | Duel rétro déclenché par un objet (voir objets) | [PN 2020-03-26] |
| Salle du podium | Après la remise des prix, les joueurs se battent librement ; le dernier est en cage | [Guide-Steam] |

## 2. Les 8 plateaux

| Plateau | Ajout | Joueurs recommandés | Particularités | Sources |
|---|---|---|---|---|
| **Pirate Paradise** | Lancement (déduction : aucune note n’annonce son ajout) | 4 à 8 | Plage et océan. Des canons permettent de traverser de longues distances. Événement : la mer vire au rouge sang et monte pendant quelques tours ; entrer dans l’eau blesse. Barils explosifs sur la carte. Les pièges font tomber des caisses en bois. | [Fandom], [Namu], [PN 2020-03-26] |
| **Rusty Ruins** | Lancement (déduction) | 2 à 4 | Ruines post-apocalyptiques, plus petit plateau officiel, pensé pour les petits groupes. Événement : un ver des sables surgit et blesse chaque joueur qui joue après le déclencheur ; déclenché par le dernier joueur du tour, il équivaut à un simple piège. | [Fandom], [Namu], [Guide-Steam] |
| **Pummeltown** | 30 oct. 2018 (Halloween) | 4 à 8 | Ville hantée, grand plateau. Objectifs multiples : des âmes prisonnières à libérer dans des cages, deux en même temps. Un tueur contrôlé par l’IA se déplace après les joueurs et tue d’un coup ceux qu’il atteint ; les objets peuvent le blesser (environ 32 PV selon un joueur) et il réapparaît quelques tours plus tard. Zombies postés sur certaines cases. | [PN 2018-10-30], [Guide-Steam], [Namu] |
| **Winterglow** | 20 déc. 2018 (Hiver) | 4 à 8 | Thème hivernal, plateau sélectionné par défaut dans le lobby. Labyrinthe central dont la structure change quand un joueur déclenche l’événement ; icebergs reliés. Les pièges font tomber des cadeaux. | [PN 2018-12-20], [Namu], [PN 2024-07-28] |
| **The Rift** | 19 sept. 2019 (1.6.1) | 4 à 8 | Une disposition est tirée au hasard, puis les types de cases sont choisis par procédure : chaque partie est différente. Événement : inversion du sens des chemins. Taille moyenne, un objectif à la fois. | [PN 2019-09-19], [Guide-Steam] |
| **Overgrowth** | 25 juin 2020 (1.9.1) | 4 à 8 | Temple envahi par la jungle. Mécanique de coffres-leurres : trois coffres mélangés façon bonneteau, un seul contient le trophée, les autres disparaissent à l’ouverture. Des murs apparaissent en cours de partie. | [PN 2020-06-25], [Namu], [PN 2024-07-28] |
| **Rival Arena** | 15 avr. 2021 (1.11.1, partenariat Twitch Rivals) | 4 à 8 | Arène inspirée du streaming, entre réel et numérique. Événement : l’écran se brouille, tous les joueurs sont enfermés dans une salle et n’en sortent qu’avec un résultat de dé suffisant. Les pièges aspirent les joueurs dans un tuyau. | [PN 2021-04-15], [Namu], [PN 2024-06-24] |
| **Pummel Prison** | 8 déc. 2022 (1.12.1) | Non trouvé | Créé avec l’éditeur de mods. Thème d’évasion : éviter les gardes. Pas de case événement, mais des cases police (dégâts et retour au départ) et des cases évasion (un trophée si l’on s’y arrête pile ; 10 clés si l’on passe dessus depuis 1.13.4). | [PN 2022-12-08], [PN 2023-12-17], [Namu] |

Huit plateaux confirmés par deux sources : la liste de speedrun.com et NamuWiki [SRC], [Namu]. Le wiki Fandom n’en recense que 6 [Fandom]. Le Workshop compte 1 176 plateaux créés par les joueurs [Workshop].

## 3. Types de cases

| Case | Effet | Source |
|---|---|---|
| Coffre (objectif) | Échange de clés contre un trophée : 40 clés par défaut, de 0 à 150 depuis 1.13.4 ; de 1 à 8 coffres simultanés au choix | [PN 2023-08-28], [PN 2023-12-17] |
| Clé | Gain d’un nombre aléatoire de clés | [Fandom] |
| Soin | Soin complet selon le wiki Fandom et le guide Steam ; 10 PV selon NamuWiki (écart non résolu, peut-être lié à une version) | [Fandom], [Guide-Steam], [Namu] |
| Objet | Objet aléatoire, hors objets de la cache d’armes | [Fandom], [Namu] |
| Faucheuse (grise) | Le premier joueur à s’y arrêter choisit entre sang et clés ; ensuite, quiconque s’y arrête lui cède des PV ou des clés. Les deux cases voisines prennent sa couleur. Le cactus protège de ce vol depuis 1.12.1m. | [Guide-Steam], [Namu], [PN 2023-04-06] |
| Crâne (piège) | Perte de PV et de clés ; mise en scène propre à chaque plateau ; peut tuer | [Fandom], [Namu] |
| Événement (point d’exclamation) | Événement propre au plateau (voir tableau des plateaux) | [Fandom] |
| Cache d’armes | Donne l’un des 4 objets puissants au premier joueur qui passe ; disparaît 3 tours (réglable de 1 à 8) puis réapparaît ailleurs | [PN 2020-03-26], [Fandom] |
| Police et évasion | Propres à Pummel Prison (voir plus haut) | [Namu] |
| Cimetière et départ | Après la mort, réapparition sur la case cimetière la plus éloignée des objectifs | [PN 2024-09-25] |

Liaisons entre cases : marche, téléportation, saut (ajouté en 1.13) ; certaines flèches s’inversent par événement [PN 2023-08-28], [Guide-Steam].

## 4. Les 15 objets

Règles générales : un objet par tour, avant le lancer de dé ; les joueurs ont 30 PV ; un dégât fait tomber des clés, que leur propriétaire ne peut pas ramasser mais que les autres peuvent prendre [Guide-Steam], [Namu].

| Objet (nom anglais) | Effet | Valeurs | Obtention | Sources |
|---|---|---|---|---|
| Gant de boxe (Boxing Glove) | Tir dans une direction, une seule cible, peut manquer | Tue (30 dégâts) ; fait tomber une part des clés ; traverse les murs du labyrinthe selon NamuWiki | Case objet, récompense | [Fandom], [Guide-Steam], [Namu] |
| Fusil à pompe (Shotgun) | Tir visé sur un joueur en ligne de vue ; viseur laser ajouté en 1.4.1 | 15 à 17 dégâts selon le guide (2020) ; un commentaire de 2023 parle de 30 ; NamuWiki évoque un tir mortel bien placé | Case objet, récompense | [Guide-Steam], [Namu], [PN 2019-05-17] |
| Trousse de soin (Health Kit) | Soin | +20 PV, plafonné à 30 | Case objet, récompense | [Fandom], [Namu] |
| Ruche (Bee Hive) | Lâchée sur une zone, blesse plusieurs joueurs ; plus de dégâts posée sur une tête | Ne fait pas tomber de clés ; dégâts non chiffrés | Case objet, récompense | [Fandom], [Guide-Steam], [Namu] |
| Aimant (Magnet) | Vole dans un cône devant le joueur | Clés + un objet au hasard par joueur touché | Case objet, récompense | [Fandom], [Guide-Steam] |
| Aubergine (Eggplant) | Bombe téléguidée que l’on pilote puis fait exploser | Environ 10 s de pilotage ; rayon d’une case ; dégâts et clés perdues | Case objet, récompense | [Fandom], [Guide-Steam] |
| Portail d’échange (Swap Portal) | Échange de position avec un joueur | Pas de lancer de dé ensuite ; ne permet pas d’ouvrir le coffre si l’on atterrit dessus | Case objet, récompense (1re place) | [Fandom], [Guide-Steam], [Namu] |
| Boulet de démolition (Wrecking Ball) | Frappe une cible désignée | 9 à 10 dégâts ; touche aussi les autres joueurs de la case selon Fandom, la cible seule selon le guide | Case objet, récompense | [Fandom], [Guide-Steam] |
| Fusée (Rocket Skewer) | Le joueur chevauche une fusée vers l’objectif et embroche ceux qui sont sur le chemin | 10 cases ; 15 dégâts par joueur touché ; s’arrête une case avant le coffre ; lancer de dé possible ensuite | Case objet, récompense (1re place seulement depuis 1.13) | [Fandom], [Guide-Steam], [PN 2023-08-28] |
| Déguisement cactus (Tactical Cactus Disguise) | Bloque la prochaine source de dégâts et les portails ; impossible d’utiliser un autre objet sans l’enlever | Fleurs à la couleur du joueur depuis 1.13 | Case objet, récompense | [Fandom], [PN 2023-08-28] |
| Cadeau (Present) | Trois issues : téléportation au coffre avec lancer ensuite ; choix du prochain mini-jeu parmi trois ; joueur enfermé un tour, mais invulnérable | Ajouté en décembre 2018 | Case objet, récompense | [PN 2018-12-20], [Guide-Steam], [Namu] |
| Bâton d’invocation (Dark Summoning Staff) | Invoque un lapin qui avance de 4 cases à la fin de chaque tour et tue le premier joueur sur son chemin (sauf l’invocateur) | Invulnérable, reste toute la partie ; un lapin par joueur depuis 1.14 | Cache d’armes | [Fandom], [Guide-Steam], [PN 2024-05-19] |
| Giga Laser | Désintègre un joueur ou un PNJ (sauf le lapin) n’importe où en ligne de vue | Mort immédiate ; le décor peut dévier le rayon | Cache d’armes | [PN 2020-03-26], [Guide-Steam] |
| Baril de déchets nucléaires (Nuclear Waste Barrel) | Tête et mains gonflées : plus d’objets ; dégâts sur plusieurs tours, effet maintenu après la mort | 10 dégâts et 3 clés perdues au début de chaque tour pendant 3 tours (Fandom) ; 2 tours selon un commentaire de juin 2026 | Cache d’armes | [Fandom], [Guide-Steam], [PN 2020-03-26] |
| Défi Arcade (Arcade Challenge) | Duel sur borne contre un joueur choisi : Road Dodge (proche de Frogger) ou Paddles (proche de Pong) | Le gagnant reçoit un trophée ; égalité : personne | Cache d’armes | [PN 2020-03-26], [Fandom], [Namu] |

Historique : 10 objets au lancement (déduction : 15 moins le Cadeau et les 4 objets de la cache d’armes), Cadeau en décembre 2018, cache d’armes et ses 4 objets en mars 2020 [PN 2018-12-20], [PN 2020-03-26]. L’hôte peut désactiver chaque objet : fonction annoncée en octobre 2018, présente dans les rulesets depuis la 1.7.1 (décembre 2019) [PN 2018-10-30], [PN 2019-12-19].

**Équilibrage discuté par les joueurs :** portail jugé le plus fort dès 2018 et trop fréquent en 2019 ; ruche et cactus mal articulés (un joueur affirme en 2024 que la ruche blesse quand même un porteur de cactus) [Steam-Avis], [D10], [Guide-Steam].

## 5. Les 8 modificateurs de plateau

Chacun a trois réglages : désactivé, selon la carte, activé. Tous sont désactivés par défaut sauf Fake Chests (« selon la carte ») [Fandom].

| Modificateur | Effet | Ajout |
|---|---|---|
| Double Time! | Mode plateau deux fois plus rapide (mini-jeux accélérés et délais divisés par deux selon NamuWiki) | 1.9.1 |
| Unlimited Items | Tous les objets à tous les joueurs après le premier tour, objets de la cache compris selon NamuWiki | 1.9.1 |
| One Hit Kill | Toute source de dégâts tue d’un coup | 1.9.1 |
| Fake Chests | Coffres-leurres façon Overgrowth sur n’importe quel plateau | 1.9.1 |
| Blood Bath | Plus de sang à chaque dégât | 1.9.1 |
| Big Head | Têtes agrandies | 1.9.1 |
| Pinata | Toutes les clés tombent à chaque dégât | 1.9.1 |
| Randomize Chest Cost | Prix du coffre aléatoire entre 5 et 80 clés à chaque apparition | 1.13.4 |

Sources : [PN 2020-06-25], [PN 2023-12-17], [Namu].

## 6. Pummel Awards (récompenses de fin et de mi-partie)

Ajoutées en 1.7.1 pour rendre les derniers tours plus incertains. Chaque défi combine : nombre de joueurs récompensés (1 à 8), plus ou moins, une statistique parmi six (clés gagnées, clés perdues, mini-jeux gagnés, mini-jeux perdus, dégâts infligés, dégâts reçus), moment (mi-partie ou fin). Depuis 1.13.4, chaque critère peut être tiré au hasard. Défaut : plus de dégâts, plus de clés gagnées, plus de mini-jeux gagnés, en fin de partie [PN 2019-12-19], [PN 2023-12-17], [Fandom].

## 7. Personnalisation

Couleurs, yeux, chapeaux, capes et loadouts : détail dans `06-economie-et-progression.md`.

## 8. Contenu ajouté par mises à jour et DLC

Tout le contenu a été ajouté gratuitement. Aucun DLC ni objet payant [Steam-API].

| Période | Ajouts principaux |
|---|---|
| 2018 (lancement + 2 mises à jour) | 14 → 24 mini-jeux, Pummeltown, Winterglow, Cadeau, 21 succès, chapeaux d’hiver, désactivation des mini-jeux (patch 1.1.2a) |
| 2019 | 14 mini-jeux, 8 joueurs, 2 joueurs minimum, The Rift, Pummel Awards, rulesets, statistiques, capes déblocables, repli réseau Steam |
| 2020 | 6 mini-jeux, Overgrowth, cache d’armes et 4 objets, modificateurs, 9 traductions, sauvegardes Steam Cloud |
| 2021 | Rival Arena (Twitch Rivals), chapeaux et cape |
| 2022 | Workshop et éditeur de mods, 4 mini-jeux, Pummel Prison, 8 mini-jeux passés à 8 joueurs |
| 2023 | Refonte de l’interface, options de ruleset (coffres, clés, prix aléatoire), étiquettes de nom |
| 2024 | Mode Équipes, plus de 30 cosmétiques, couronnes, loadouts, 2 mini-jeux, reconnexion, réassignation fine des touches, portugais du Brésil ; sorties consoles |
| 2025-2026 | Aucune mise à jour publiée sur Steam |

Chronologie détaillée : `15-chronologie-des-mises-a-jour.md`.
