# 07. Contrôles tactiles et accessibilité

## Principes déclarés

- **Portrait et une main.** La page Téléchargement affirme que la plupart des jeux se jouent en mode portrait, pour jouer d’une main dans les transports ou en faisant autre chose [S-DOWNLOAD].
- **Intuitif sans tutoriel.** La page « For Couples » promet des jeux qu’on comprend sans wiki, pour garder l’attention sur la conversation [S-SOL].
- **Même expérience sur tous les téléphones**, du dernier iPhone à un Android d’entrée de gamme de trois ans [S-SOL] ; Android 6.0 et iOS 15 au minimum selon la FAQ [S-FAQ].

## Familles de gestes

Le relevé des 58 fiches ([04-jeux/](04-jeux/00-index.md)) montre que Plato réutilise un petit nombre de gestes. Les pages officielles décrivent les contrôles d’environ 35 jeux, souvent partiellement ; pour les autres, le geste est déduit des règles.

| Famille de gestes | Jeux | Description documentée |
|---|---|---|
| Glisser puis relâcher (lancer, tir, frappe) | Archery, Basketball, Bowling, Cup Pong, Mini Golf, Darts, Disc-O, Table Soccer, Bubble Bay | Archery : glisser pour viser, relâcher pour tirer. Bowling : maintenir la boule puis glisser vers les quilles. Mini Golf : glisser depuis le centre de l’écran pour viser et doser |
| Visée assistée et dosage séparé | Pool, Carrom | Pool : tap sur la table pour orienter la queue, flèches d’ajustement fin, barre de puissance à tirer, effet par icône, lignes de visée masquables. Carrom : curseur de placement puis visée et puissance |
| Tap unique de timing | Bounce, Blitz League | Bounce : un tap fait rebondir la balle. Blitz League : un tap sur une voie déploie l’unité |
| Sélection sur grille | Échecs, dames, go, Reversi, Dots & Boxes, Minesweepers, Match It, 4 in a Row, Mancala | Reversi : coups légaux signalés par des cercles translucides. Minesweepers : tap pour choisir, appui long pour un drapeau. Échecs : prémouvement surligné |
| Glisser-déposer et rotation de pièces | Bloko, Sea Battle, Plox, Literati | Sea Battle : glisser un navire, tap pour le pivoter, bouton de placement aléatoire. Plox : tap pour tourner, glisser pour déplacer, glisser vers le bas pour faire tomber |
| Tracé de mot | Wordbox | Tap puis glissé de lettre en lettre adjacente |
| Clavier | Spelldown, Deep Thots, Draw Together (devinette), chat de tous les jeux | Spelldown : choisir une des quatre grilles, taper un mot de cinq lettres |
| Dessin au doigt | Draw Together | Déduit des règles |
| Cartes : sélectionner puis valider | 11 jeux de cartes, Rock Card | Big Two : aide qui signale les cartes jouables. Poker : options de recharge automatique |
| Boutons d’action | Brawlbots, Dice Party, Bankroll, Conquest, Backgammon | Brawlbots : quatre boutons (armes, bouclier, saut), visée au glissé. Dice Party : tap pour garder un dé, bouton Roll. Backgammon : tap sur un pion surligné, le jeu le déplace |

Exemples d’itérations sur les contrôles, documentées par les actualités : Bubble Bay accepte depuis novembre 2026 un glissé n’importe où à l’écran, y compris sous la zone de jeu, et un tap n’importe où pour un tir simple [S-NEWS-1] ; Bloko a rendu le glissé des pièces plus souple et revu son tutoriel en avril 2025 [S-NEWS-9] ; Archery a reçu un retour haptique en août 2026 [S-NEWS-2].

## Une main ou deux

| Usage | Jeux | Remarque |
|---|---|---|
| Une main, pouce seul | Jeux de cartes, jeux de grille, Bounce, Blitz League, Bingo, Dice Party, Ludo, jeux de sport à glissé | Cohérent avec la promesse « portrait, une main » |
| Deux mains de préférence | Saisie au clavier (Spelldown, Deep Thots, chat), Pool (visée fine puis puissance), Brawlbots (visée et boutons), Draw Together (précision du dessin) | Usage du clavier inévitable dans une messagerie |

Ce classement est une analyse fondée sur les gestes décrits, pas une donnée de l’éditeur.

## Lisibilité sur petit écran

- Le chat partage l’écran avec le jeu. Sur téléphone, l’éditeur dit chercher une vue unique où jeu et chat coexistent [S-SOL].
- Sur iPad, une mise à jour de 2026 impose le paysage et une grande fenêtre de chat ; un joueur de longue date dit avoir arrêté de jouer faute de pouvoir revenir au portrait ou masquer le chat (avis App Store) [S-AS-US].
- Retours sur le temps et l’affichage : un minuteur de Draw Together qui tombe à zéro à mi-course (avis d’octobre 2026) ; des sons de jeu imposés à chaque entrée en partie après une mise à jour (avis de novembre 2026) ; une forte consommation de batterie avec Spelldown, 20 % en 40 minutes selon un avis de décembre 2026 [S-AS-RSS].
- Corrections annoncées pour les écrans à encoche des appareils Android (lettre du producteur de septembre 2025) [S-NEWS-6].
- L’apparence iOS a été refaite en « Liquid Glass » (août 2026) [S-NEWS-2].

## Accessibilité

| Point | Constat | Source |
|---|---|---|
| Déclaration d’accessibilité App Store | « Le développeur n’a pas encore indiqué » les fonctions d’accessibilité prises en charge | [S-AS-US] |
| Modes daltonien, taille de texte, lecteur d’écran | Non documentés dans la FAQ, les actualités ou les pages de jeux | Recherche dans les sources téléchargées |
| Aides de jeu | Lignes de visée (Pool), signalement des coups légaux (Reversi), aide aux cartes jouables (Big Two), indice (Match It), tutoriel (Bloko, Legions) | Fiches de jeux |
| Langues | 20 langues dans l’application, traduction des messages sur iOS 18 et plus, ajout du japonais à Bowling et Bounce en septembre 2026 | [S-AS-US], [S-NEWS-2] |
| Charge cognitive | Règles reprises de jeux classiques connus (Uno, Monopoly, Risk, Scrabble, Boggle, Wordle) sous des noms neutres, ce qui réduit l’apprentissage | Fiches de jeux |
| Retour haptique | Ajouté à Archery (août 2026) ; ailleurs non documenté | [S-NEWS-2] |
| Son | Réglage de volume, musique de jeu ; un bug ignorait le volume en juillet 2026 | [S-NEWS-2] |

Bilan : Plato soigne la simplicité des gestes et la variété des langues, mais ne communique rien sur l’accessibilité au sens strict (vision, motricité, audition). Un avis de novembre 2026 demande de meilleures explications de règles (« dur à apprendre ») [S-AS-RSS].
