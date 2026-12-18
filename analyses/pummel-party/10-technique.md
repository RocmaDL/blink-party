# 10 · Technique

## 1. Moteur et outils

| Élément | Donnée | Source |
|---|---|---|
| Moteur | Unity (catégorie NamuWiki ; journaux `Player.log` dans `LocalLow`, propres aux jeux Unity) | [Namu], [PN 2024-05-20] |
| Origine du code | Prototype de test réseau et gameplay devenu le jeu, sur environ quatre ans | [Gamespark] |
| Éditeur de mods intégré | Depuis 1.12.1 (décembre 2022) : hiérarchie, inspecteur, vue de scène, éditeur d’actions (logique par événements, réseau géré automatiquement), import d’images PNG/JPG, de sons WAV (MP3/OGG en 1.13.4f) et de modèles OBJ ; six modèles de mini-jeux (troisième personne minimal, vue du dessus minimale, arène simple, parcours d’obstacles en troisième personne, tir en troisième personne, tir en vue du dessus) ; modèle de plateau avancé (boutique, ascenseur, chemin payant) ajouté en 1.13 | [PN 2022-12-08], [PN 2023-08-28], [PN 2024-02-07], [WS-Wiki] |
| Documentation officielle des mods | Wiki MediaWiki dédié (workshop.pummelparty.com) : composants, actions, réglages de mini-jeu (manches, conditions de fin par minuteur, score, survivants ou arrivée) | [WS-Wiki] |

L’éditeur est un choix structurant : les quatre mini-jeux et le plateau de décembre 2022 ont été produits avec lui et sont livrés comme modèles modifiables. Le studio a donc construit son propre outil de production de contenu et l’a ouvert aux joueurs [PN 2022-12-08].

## 2. Architecture réseau

| Élément | Donnée | Source |
|---|---|---|
| Modèle | Partie hébergée par un joueur (hôte) ; les autres se connectent à lui. Le guide conseille de choisir l’hôte qui a la meilleure connexion. | [Guide-Steam], [PN 2019-04-02] |
| Établissement de connexion | Depuis avril 2019 : tentative de connexion directe, puis repli automatique sur le réseau Steam, avec passage par les serveurs relais de Steam si aucune liaison directe n’est possible. Correctif motivé par des erreurs « No Response From Host », notamment derrière des routeurs restrictifs. | [PN 2019-04-02], [PN 2018-10-30] |
| Serveurs dédiés | Aucun mentionné | — |
| Synchronisation des règles | Le ruleset de l’hôte est transmis aux clients (1.7.1) ; les mods du salon sont téléchargés automatiquement par les clients | [PN 2019-12-19], [PN 2022-12-08] |
| Déconnexion | Remplacement par un bot ; depuis 1.14.1, reconnexion possible pendant 20 minutes, même après redémarrage du jeu, avec reprise au tour suivant | [PN 2024-07-28] |
| Départ de l’hôte | Comportement non documenté (migration d’hôte : non trouvé) | — |
| Matchmaking | Navigateur de salons publics et invitations Steam ; aucun appariement automatique trouvé | [PN 2023-08-28], [Guide-Steam] |
| Chat | Chat textuel en ligne, historique déroulant (1.14.1), anti-spam et limite de caractères (1.14.1e) | [PN 2024-07-28], [PN 2024-08-08] |
| Consoles | Jeu en ligne soumis aux abonnements PS Plus et Nintendo Switch Online | [PS-Store], [Nintendo-UK] |

## 3. Crossplay et jeu à distance

| Fonction | Statut | Source |
|---|---|---|
| Crossplay PC-consoles ou entre consoles | Non disponible selon NamuWiki ; aucune fiche de store ne le mentionne. NamuWiki cite cette absence comme un frein au matchmaking. | [Namu], [Xbox-Store], [PS-Store] |
| Remote Play Together (Steam) | Oui ; un seul exemplaire suffit pour jouer à plusieurs à distance | [Steam-API], [Phenixx] |
| Xbox Cloud Gaming | Oui, avec achat du jeu | [Xbox-Store] |
| Sauvegardes dans le cloud | Steam Cloud pour rulesets, sauvegardes et déblocages (1.8.1) ; sauvegarde cloud Nintendo | [PN 2020-03-26], [Nintendo-UK] |

## 4. Stabilité en ligne

Retours des joueurs et du studio :

- erreurs de connexion à l’hôte avant le repli Steam de 2019 [PN 2019-04-02] ;
- retard d’environ une seconde dans les mini-jeux pour certains joueurs, attribué par un autre joueur au réseau du fournisseur d’accès plutôt qu’au jeu [D14] ;
- désynchronisations liées aux mods en 2023 (objets non ramassés, étourdissements permanents pour les clients à mauvaise connexion, clients qui chargent trop de mods) [PN 2023-03-26], [PN 2023-09-13] ;
- blocages (« softlocks ») à l’ouverture d’un coffre en ligne, à la cérémonie de mi-partie ou au chargement d’une sauvegarde, corrigés au fil de 2023 et 2024 [PN 2023-08-28], [PN 2024-01-01], [PN 2024-08-08] ;
- salons publics peu fiables du fait des autres joueurs (hôtes absents, expulsions) plus que de la technique [D8].

## 5. Performances

| Date | Gain annoncé | Source |
|---|---|---|
| Mai 2019 (1.4.1) | Images par seconde multipliées par 2 à 3 selon le mini-jeu ou le plateau ; chargements initiaux 3 à 4 fois plus courts ; mémoire vive de 800 Mo environ à 300 Mo | [PN 2019-05-17] |
| Mars 2020 (1.8.1) | Optimisations du menu, des plateaux et de plusieurs mini-jeux ; chargements de Daring Dogfight et Rotor Race réduits | [PN 2020-03-26] |
| Août 2023 (1.13) | Fuites de mémoire corrigées ; installation réduite d’environ 1 Go | [PN 2023-08-28] |
| Septembre 2023 (1.13.2) | Nouvel écran de chargement par étapes, fin des gels prolongés au chargement | [PN 2023-09-13] |
| Juillet 2024 (1.14.1) | Cache de textures des mods : environ 50 % de temps de chargement en moins pour un mod déjà joué | [PN 2024-07-28] |

Configuration minimale modeste (double cœur, 3 Go de RAM, GeForce 8800 GT, AMD HD 6850 ou Intel HD 4400) ; Steam Deck « Jouable » ; ProtonDB « Gold » sur 107 rapports [Steam-API], [Deck], [ProtonDB].

## 6. Bugs récurrents

| Catégorie | Exemples | Source |
|---|---|---|
| Physique et collisions | Joueurs qui traversent le sol (Acidic Atoll, Magma & Mages), trous de carte (Crown Capture), sorties de carte (Daring Dogfight, Grifting Gifts) | [PN 2019-05-17], [PN 2020-03-26] |
| Exploits de mini-jeux | Raccourcis dans Rotor Race et Rusty Racers, camping en haut d’Altitude Attack, zone sûre au centre de Laser Leap | [PN 2018-09-27], [PN 2019-06-25], [PN 2020-03-26] |
| Règles mal calculées | Vainqueur calculé avant la fin du ramassage des clés, Pummel Punch qui ne retirait pas de points, succès aux mauvais seuils | [PN 2019-09-19], [PN 2023-03-26], [PN 2019-05-17] |
| Sauvegardes | Sauvegardes incompatibles après 1.14.0 et 1.14.1, effacement correctif en 1.14.1a | [PN 2024-07-28], [PN 2024-07-31] |
| Contrôles | Icônes de boutons fausses ou absentes (Steam Deck, DualSense, Steam Input), liaisons perdues après mise à jour | [PN 2023-08-30], [PN 2024-08-01], [PN 2024-08-08], [PN 2024-09-25] |
| Plantages | Plantages au chargement des mini-jeux sur Steam Deck (1.13.1), fils de discussion sur des plantages dans Rockin Rhythm et Elemental Escalation | [PN 2023-08-30], [Disc-Recherche] |

Les notes de patch sont très détaillées (listes « Added / Changed / Fixed » depuis 2023) et demande aux joueurs d’envoyer leurs journaux par courriel [PN 2024-05-20].
