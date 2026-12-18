# 07 · Contrôles et accessibilité

## 1. Périphériques

| Plateforme | Périphériques | Source |
|---|---|---|
| PC | Clavier et souris ; manettes (prise en charge complète déclarée sur Steam) ; Steam Deck jouable | [Steam-API], [Deck] |
| PC, 8 joueurs en local | Possible avec 8 manettes ; au-delà de 4 manettes XInput, il faut désactiver l’option « Use XInput », l’API XInput ne gérant que 4 manettes | [PN 2019-09-19] |
| PlayStation | DualShock 4, DualSense (vibrations sur PS5) ; icônes DualSense corrigées en 1.14.1b | [PS-Store], [PN 2024-08-01] |
| Xbox | Manette Xbox | [Xbox-Store] |
| Switch | Manette Pro ; une manette par joueur. La 1.14.1 annonçait le jeu avec un seul Joy-Con tenu à l’horizontale par joueur, à son arrivée sur Switch (déploiement effectif non vérifié). | [Nintendo-UK], [PN 2024-07-28] |
| Manette Steam et configurations Steam Input | Icônes de boutons manquantes corrigées en 1.13 | [PN 2023-08-28] |

**Mélange clavier et manettes en local :** non confirmé par les sources consultées. Un commentaire du guide Steam indique seulement qu’on peut jouer à 8 sur un écran « si l’on a assez de manettes » [Guide-Steam]. Point à vérifier en jeu.

NamuWiki affirme que la version Steam ne reconnaît que les manettes au format Xbox [Namu] ; les correctifs de 2024 sur les icônes DualSense suggèrent l’inverse pour les versions récentes. Écart non résolu.

## 2. Schémas de contrôle

Le plateau se joue avec peu de touches : lancer le dé (Espace / A), objet (Q / X), annuler (E / B), carte (R / Y), zoom, afficher les modificateurs (M / gâchette gauche) ; les choix de dialogue se font sur A, X, Y et bouton d’épaule droit [Guide-Steam].

Les mini-jeux reposent sur cinq schémas (général, vue du dessus, troisième personne, conduite, avion) et trois schémas propres à un mini-jeu (Rockin Rhythm, Fractured Faces, Spooky Spikes). Tableau complet dans `04-mini-jeux/README.md`.

Évolutions notables :

| Version | Changement | Source |
|---|---|---|
| 1.4.1 (2019) | Commandes d’avion revues et réassignables | [PN 2019-05-17] |
| 1.12.1L (2023) | Saut plus tolérant (appui juste avant l’atterrissage pris en compte) | [PN 2023-03-26] |
| 1.13 (2023) | Avion à la manette : stick gauche pour diriger, stick droit en commandes de vol classiques ; accélération unifiée sur un même bouton dans les jeux de voiture ; correction d’une caméra deux fois plus sensible à la verticale | [PN 2023-08-28] |
| 1.14 (2024) | Caméra troisième personne à la manette : légère accélération au démarrage, rotation plus rapide si l’on maintient | [PN 2024-05-19] |
| 1.14.1 (2024) | Refonte de la réassignation : chaque action (« Hit Dice », « Jump », « Accelerate »…) devient indépendante, en six catégories ; écran de contrôles traduit et navigable à la manette ; rotation dans les deux sens dans Fractured Faces | [PN 2024-07-28] |

Les mini-jeux d’avion et d’hélicoptère sont ceux dont la prise en main divise le plus (voir `04-mini-jeux/2-combat-score.md`).

## 3. Options d’accessibilité et de confort

| Option | Détail | Source |
|---|---|---|
| Réassignation complète des touches | Clavier et manette, par action (1.14.1) | [PN 2024-07-28] |
| Interface agrandie | Refonte 1.13 : textes et éléments plus grands, pensés pour les petits écrans et les joueurs assis loin de l’écran | [PN 2023-08-28] |
| Étiquettes de nom | Noms au-dessus des personnages en mini-jeu et sur le plateau, désactivables (1.13.4) ; apparition en fondu (1.14) | [PN 2023-12-17], [PN 2024-05-19] |
| Luminosité | Mini-jeux sombres éclaircis (1.13) | [PN 2023-08-28] |
| Repères en mini-jeu | Barre de vie, icône de crâne à la mort, drapeau à damier à l’arrivée (1.14) | [PN 2024-05-19] |
| Couleurs de joueur | 18 couleurs depuis 1.14 ; texte à l’écran aux couleurs des joueurs (1.14) | [PN 2024-05-19] |
| Écran partagé | Direction de séparation horizontale ou verticale au choix (1.14.1h) ; vues décalées pour que les scores ne masquent plus les joueurs du bas | [PN 2024-08-27] |
| Pause | Met réellement le jeu en pause en local (1.14.1) | [PN 2024-07-28] |
| Limite de temps par tour | Optionnelle (de 10 à 300 s) | [PN 2023-08-28] |
| Tremblements de caméra | Réduits dans Temporal Trails (1.8.1) ; un joueur se plaint en 2025 d’un tremblement excessif dans Snowy Spin | [PN 2020-03-26], [D15] |
| Fréquence d’images | Limite d’images par seconde réglable (1.8.1), fréquence de rafraîchissement séparée de la résolution (1.13.2) | [PN 2020-03-26], [PN 2023-09-13] |
| Langues | 11 langues d’interface | [Steam-API] |
| Bots | Trois difficultés pour s’entraîner ou compléter | [PN 2018-09-27] |

## 4. Manques signalés

| Manque | Détail | Source |
|---|---|---|
| Mode daltonien | Aucune mention dans les notes de patch de 2018 à 2024 ; deux avis négatifs de 2022 (dont un joueur atteint de deutéranopie) disent ne pas retrouver leur personnage dans les mini-jeux | [Steam-Avis] |
| Repérage du personnage à 7 ou 8 joueurs | Avis de 2020 qui demande un simple halo autour de son personnage ; les étiquettes de nom de 2023 répondent en partie | [Steam-Avis], [PN 2023-12-17] |
| Lisibilité générale | Un acheteur potentiel s’inquiétait en 2021 de personnages qui se confondent avec le décor ; réponse d’un joueur : les contrôles sont rappelés avant chaque mini-jeu et chacun finit par comprendre | [D6] |
| Textes de règles | Coquilles et ponctuation fautive dans les descriptions de mini-jeux, au point de gêner la compréhension ; reformulation en anglais en 1.14.1 | [D20], [PN 2024-07-28] |
| Steam Deck | Texte d’interface jugé peu lisible par Valve | [Deck] |
| Sous-titres, aides motrices, réglage de difficulté des mini-jeux | Non trouvé | — |
| Option pour retirer le sang | Non trouvée (seule l’option inverse, Blood Bath, existe) | [PN 2020-06-25] |
