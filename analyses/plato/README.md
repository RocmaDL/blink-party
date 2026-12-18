# Plato : dossier d’analyse pour Blink Party

Dossier préparé le 2026-12-18 pour le studio qui développe « Blink Party ». Objet : **Plato**, application mobile de jeux multijoueurs intégrés à une messagerie, éditée par Plato Team Inc. (San Jose, Californie), connue de 2020 à 2024 sous le nom « Plato - Games & Group Chats » et aujourd’hui « Plato: Fun Multiplayer Games ».

## Sommaire

| Fichier | Contenu |
|---|---|
| [01-fiche-identite.md](01-fiche-identite.md) | Noms successifs, société, fondateurs, financement, dates, plateformes, prix, classifications d’âge, langues, chiffres publiés |
| [02-concept-et-public.md](02-concept-et-public.md) | Pitch, piliers de design, publics visés, positionnement face à GamePigeon, Board Game Arena, Jackbox, Discord Activities |
| [03-boucle-et-retention.md](03-boucle-et-retention.md) | Boucle principale, sessions types, durée de session (non publiée, plafond estimé), leviers de retour |
| [04-jeux/00-index.md](04-jeux/00-index.md) | **Catalogue complet : 58 fiches**, index, décompte vérifié, jeux retirés |
| [04-jeux/01-arcade.md](04-jeux/01-arcade.md) | 7 jeux d’arcade |
| [04-jeux/02-plateau.md](04-jeux/02-plateau.md) | 19 jeux de plateau |
| [04-jeux/03-cartes.md](04-jeux/03-cartes.md) | 11 jeux de cartes |
| [04-jeux/04-social.md](04-jeux/04-social.md) | 8 jeux sociaux |
| [04-jeux/05-sports.md](04-jeux/05-sports.md) | 10 jeux de sport et d’adresse |
| [04-jeux/06-mots.md](04-jeux/06-mots.md) | 3 jeux de mots |
| [04-jeux/07-durees-de-partie.md](04-jeux/07-durees-de-partie.md) | **Durée d’une partie** : tableau par jeu, moyenne, médiane, méthode, temps hors jeu |
| [05-fonctions-sociales.md](05-fonctions-sociales.md) | Messagerie, groupes, salons, amis, profils, découverte, voix |
| [06-economie-et-progression.md](06-economie-et-progression.md) | Monnaies, ce qui est payant, offres, Ranked, tournois, ligues |
| [07-controles-et-accessibilite.md](07-controles-et-accessibilite.md) | Familles de gestes, une ou deux mains, lisibilité, accessibilité |
| [08-ux-ui.md](08-ux-ui.md) | Flux des écrans, onboarding, matchmaking, lobby, fin de partie, frictions |
| [09-direction-artistique-et-audio.md](09-direction-artistique-et-audio.md) | Style visuel, cohérence, événements, audio, feedback |
| [10-technique.md](10-technique.md) | Autorité serveur, indices de pile technique, plateformes, reconnexion, triche |
| [11-business-et-marketing.md](11-business-et-marketing.md) | Modèle économique, revenus estimés, utilisateurs, levée de fonds, acquisition |
| [12-reception.md](12-reception.md) | Notes des stores, analyse de 272 avis, critiques récurrentes |
| [13-moderation-et-securite.md](13-moderation-et-securite.md) | Règles, outils, Chat Pass, problèmes connus, risques pour les mineurs |
| [14-forces-faiblesses.md](14-forces-faiblesses.md) | Analyse SWOT argumentée |
| [15-enseignements-pour-blink-party.md](15-enseignements-pour-blink-party.md) | À reprendre, à éviter, opportunités, objectifs chiffrés proposés |
| [sources.md](sources.md) | Toutes les sources, avec date de consultation et apport |

## Résumé exécutif

**Ce qu’est Plato.** Une messagerie où l’on joue : conversations privées, groupes et salons publics par langue, avec 58 jeux maison lancés depuis le chat. Fondée en 2014 par l’équipe qui avait créé Yahoo! Games, sortie le 7 décembre 2016, financée par un unique tour d’amorçage de 3 millions de dollars, elle revendique en décembre 2026 plus de 150 millions de téléchargements, plus d’un million de joueurs par jour et 1,7 milliard de parties depuis le début de l’année, avec une équipe qui comptait moins de 30 personnes en 2021. Gratuite, sans publicité depuis 2021, elle se finance par des achats cosmétiques et sociaux.

**Le catalogue.** 58 entrées au 2026-12-18 (57 annoncées le 2 décembre, plus Spelldown le 3), dont 56 jeux à règles publiées, Voice (salon vocal) et The Island (sans règles). Arcade 7, plateau 19, cartes 11, social 8 (plus Bingo, rangé aussi en plateau), sports 10, mots 3. Les règles reprennent pour l’essentiel des classiques connus. Au moins six jeux ont disparu (Euchre, Baloot, Smugglers Den, l’ancien Hold’em, Viking Chess, Platoland).

**La durée d’une partie.** Médiane estimée de **6,3 minutes**, moyenne de 8,0 minutes (7,1 sans le Go), la moitié des jeux entre 3,8 et 9,1 minutes. Les jeux les plus fréquentés sont plus courts (2 à 5 minutes) et la moyenne pondérée par l’indicateur d’usage des pages tombe à 5,4 minutes. Méthode : une seule durée découle directement des règles officielles (Wordbox) ; les 55 autres sont estimées à partir des règles et des réglages par défaut (nombre d’actions × temps par action), tableau et calculs dans [07-durees-de-partie.md](04-jeux/07-durees-de-partie.md). Le temps hors jeu n’est mesuré nulle part ; l’éditeur reconnaît des parties lentes à démarrer et souvent annulées dans les salons publics.

**Pourquoi ça marche.** Le graphe social est dans l’application : on revient parce qu’un ami a joué son coup ou que le groupe discute, plus que pour progresser. Parties courtes, gestes simples en portrait, deux horloges (Live et Turn-Based jusqu’à 24 heures par coup), multiplateforme iOS et Android, entrée sans compte et lien de partie jouable dans un navigateur pour Ocho.

**Ce qui coince.** L’ouverture aux inconnus : harcèlement et sollicitation de mineurs rapportés dans les avis récents, blocage qui n’empêche pas de retomber sur la même personne en matchmaking, triche et soupçon de hasard truqué (Ranked suspendu à l’automne 2026), monétisation qui se durcit (Pips, Chat Pass payant pour parler dans les salons publics, jetons de Poker). Classement 18+ sur l’App Store US pour une application ouverte dès 13 ans.

**Ce que Blink Party devrait en retenir.** Reprendre les parties courtes et simultanées, le geste unique par jeu, le groupe d’amis persistant, l’entrée par simple lien sans installation, le multiplateforme et la monétisation de l’identité sans publicité. Éviter la dépendance aux inconnus et un blocage incomplet. Occuper ce que Plato laisse ouvert : la soirée dans la même pièce, chaque téléphone servant de manette et d’écran, et une méta-structure qui enchaîne des mini-jeux de 1 à 3 minutes avec un score de soirée ([15](15-enseignements-pour-blink-party.md)).

## Chiffres clés

| Indicateur | Valeur | Date | Source |
|---|---|---|---|
| Éditeur | Plato Team Inc., San Jose (Californie) | 2026 | App Store, communiqué 2017, GitHub |
| Création de l’équipe | 2014 | | Page À propos |
| Première version | 2016-12-07 (Google Play), 2016-12-08 (App Store selon l’éditeur) | | Google Play, actualités officielles |
| Financement connu | 3 M$ en amorçage, investisseurs providentiels issus de WhatsApp | Décembre 2016 | PocketGamer.biz |
| Téléchargements | Plus de 150 millions | 2026-12-02 | Actualité « Ten Years of Plato » |
| Installations Google Play | 66 723 284 (« 50M+ ») | 2026-12-18 | Fiche Google Play |
| Joueurs quotidiens | Plus d’un million | 2026-12-02 | Actualité officielle |
| Parties jouées | Plus de 1,7 milliard en 2026, environ 57 par seconde | 2026-12-02 | Actualité officielle |
| Joueurs mensuels (dernier chiffre officiel) | 5 millions, pour 30 millions d’inscrits | Février 2021 | Blog Medium de l’éditeur |
| Effectif | Moins de 30 personnes, 5 pays | Décembre 2021 | Blog Medium de l’éditeur |
| Jeux au catalogue | 58 entrées (56 jeux à règles publiées) | 2026-12-18 | Site officiel, actualités |
| Durée médiane d’une partie | 6,3 min (estimation), moyenne 8,0 min | 2026-12-18 | Calcul du dossier |
| Note App Store US | 4,7 (290 000 notes) | 2026-12-18 | App Store |
| Note Google Play | 4,7 (860 000 avis) | 2026-12-18 | Google Play |
| Classification | 18+ (App Store US), Teen (Google Play), 13 ans minimum (conditions) | 2026-12-18 | Stores, conditions d’utilisation |
| Poids | 344,6 Mo (iOS) | 2026-12-18 | App Store |
| Langues | 20 dans l’application, 14 sur le site | 2026-12-18 | App Store, site |
| Revenus | Non publiés ; estimation tierce : au moins 50 000 $ par mois sur chaque store | 2026-12-17 | AppGoblin (fiabilité faible) |

Liens et détails : [sources.md](sources.md).

## Méthode et limites

- Recherche menée le 2026-12-18 : site officiel (pages de jeux, FAQ, 21 pages d’actualités), fiches App Store et Google Play, captures Wayback Machine de 2017 à 2026, blog Medium de l’éditeur, presse, bases de données d’entreprises, outil d’estimation AppGoblin, 272 avis App Store.
- L’application n’a pas été installée : les écrans sont décrits d’après les sources et les captures de la fiche App Store.
- Le subreddit r/PlatoApp n’a pas pu être consulté (accès refusé aux robots) ; aucune base communautaire de règles (wiki) n’a été trouvée, Platopedia portant surtout sur les objets et les groupes.
- Toute estimation est signalée comme telle, avec sa méthode. Les données introuvables sont marquées « non trouvé ».
