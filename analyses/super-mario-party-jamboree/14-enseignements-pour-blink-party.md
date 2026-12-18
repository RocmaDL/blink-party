# 14. Enseignements pour Blink Party

[Retour au sommaire](README.md)

Recommandations de l’auteur, tirées de l’analyse de Jamboree. Chaque point renvoie à son appui dans le dossier. Les chiffres cibles sont des propositions de départ à valider en test, pas des données.

## À reprendre

| # | Recommandation | Pourquoi (Jamboree) | Mise en œuvre proposée |
|---|---|---|---|
| R1 | **Mini-jeux de 30 à 45 secondes de jeu effectif** pour le cœur de la rotation | Moyenne estimée de 43 s (médiane 38 s) sur les 53 mini-jeux de fin de tour ; les mini-jeux les plus appréciés sont courts ([04/durees](04-mini-jeux/durees.md)) | Fixer 45 s comme plafond par défaut ; tout mini-jeu plus long doit justifier sa durée (enjeu plus fort, phase finale) |
| R2 | **Règle compréhensible à l’image** | Les favoris du sondage Nintendo Life tiennent en une phrase (photo à reproduire, sandwich qui tombe, steak à couper) ([04](04-mini-jeux/README.md)) | Test « 5 secondes » : un spectateur doit deviner l’objectif sur une capture fixe ; échec = refonte de la lisibilité |
| R3 | **Stick + un bouton comme base de commande** | La grande majorité des mini-jeux de Jamboree s’y limitent ; le mouvement est optionnel ([07](07-controles-et-accessibilite.md)) | Budget de commandes par mini-jeu : 1 axe + 1 bouton par défaut, 2 boutons au maximum hors exceptions |
| R4 | **Hasard réglable par un préréglage nommé** | Règles classiques et mode pro servent deux publics avec le même contenu ([03](03-boucle-de-jeu.md)) | Deux préréglages dès le lancement (« fête » et « compétition ») plutôt qu’une liste d’options ; le préréglage compétition affiche l’information cachée (emplacements d’étoile, étoile bonus annoncée) |
| R5 | **Plateaux à une mécanique centrale forte** | Point le plus salué de Jamboree ; chaque plateau a une seule idée qui transforme la carte ([05a](05a-plateaux.md)) | Une mécanique par plateau, un objet qui la manipule, un événement à retardement en seconde moitié |
| R6 | **Allié temporaire disputé** | Le camarade de Jamboree crée un objectif mobile et des retournements ([03](03-boucle-de-jeu.md)) | Garder le principe (rare, volable, limité à 3 tours) mais le recruter par une action courte, pas par un mini-jeu de 2 à 5 minutes (voir É2) |
| R7 | **Coopération dans la compétition** | Les boss (frapper ensemble, compter chacun ses points) dominent le sondage de leur catégorie ([04/07-boss](04-mini-jeux/07-boss.md)) | Prévoir 10 à 15 % de mini-jeux « ennemi commun, score individuel » |
| R8 | **Jeux à pièces sans perdant** | 8 mini-jeux de fin de tour où chacun garde ce qu’il ramasse : moins de frustration pour les plus faibles ([04/01](04-mini-jeux/01-chacun-pour-soi.md)) | Une part de mini-jeux à gain proportionnel, pas seulement gagnant-perdant |
| R9 | **Rattrapage discret et lisible** | Case malchance au bénéfice du dernier, boutique « dernière place », objets qui visent le joueur juste devant ([03](03-boucle-de-jeu.md)) | Rattrapage annoncé à l’écran (pas caché), plafonné, et désactivé dans le préréglage compétition |

## À éviter

| # | Écueil | Constat chez Jamboree | Parade proposée |
|---|---|---|---|
| É1 | **Temps passif pendant le tour des autres** | Environ 9 minutes par tour dont environ 7 de plateau, séquentiel ; critique principale de la presse ([03](03-boucle-de-jeu.md), [08](08-ux-ui.md)) | Tours simultanés (déplacements choisis en même temps puis résolus) ou micro-interactions pour les joueurs en attente (paris, sabotages, réactions qui rapportent) |
| É2 | **Événements longs au milieu de la partie** | Face-à-face des camarades de 2 à 5 minutes, plus de cinq minutes selon Nintendo Wire | Aucune séquence de plus de 90 secondes hors fin de partie ; les épreuves longues sont réservées à la finale |
| É3 | **Format minimal trop long** | 10 tours, environ 90 minutes ; format court seulement dans l’édition Switch 2 | Format par défaut de 20 à 30 minutes ; format long en option |
| É4 | **Victoire décidée par des statistiques passives** | Étoiles bonus lambin et malchance, Chance Time, coffre-fort à 1 chance sur 81 ([03](03-boucle-de-jeu.md)) | Bonus de fin fondés sur des actions choisies ; bonus annoncés dès le début ; impact du hasard final plafonné |
| É5 | **Modes annexes dispersés** | Koopathlon, Brigade, Île dynamique jugés vite épuisés ([12](12-reception.md)) | Peu de modes, chacun relié à la progression ou au mode principal ; couper ce qui ne tient pas trois sessions en test |
| É6 | **Contenu séparé selon l’édition** | Jamboree TV sans mode pro, succès ni classements ([05](05-modes-et-contenu.md)) | Un seul jeu, des options matérielles qui s’ajoutent au mode principal sans le scinder |
| É7 | **Mini-jeux à lecture ou à quiz dans la rotation familiale** | Quiz et énigmes allongent le rythme (Nintendo Wire) et excluent les non-lecteurs | Les classer à part, désactivables, avec icônes plutôt que texte |
| É8 | **Promesse en ligne de masse sans design dédié** | Le jeu à 20 en ligne de Jamboree déçoit GameSpot | Concevoir l’en ligne pour 4 à 8 amis, avec communication et rattrapage de connexion, avant de viser la masse |
| É9 | **Accessibilité limitée au matériel** | Aucune option avancée documentée ([07](07-controles-et-accessibilite.md)) | Sous-titres, taille de texte, remappage, palettes daltoniennes, aide par mini-jeu, difficulté des bots dès la sortie |

## Opportunités que Jamboree laisse ouvertes

1. **Le party game de plateau court.** Une partie complète en 20 à 30 minutes, avec la satisfaction d’un plateau (étoiles, retournements) sans les 90 minutes de Jamboree.
2. **Les plateformes hors Nintendo.** Jamboree est exclusif ; sur PC, les autres consoles et le mobile, la place du party game de plateau grand public est moins occupée (à confronter au dossier Pummel Party).
3. **La simultanéité comme signature.** Faire du « personne n’attend » l’argument principal, en opposition directe au rythme séquentiel de Jamboree.
4. **Le contenu vivant.** Jamboree n’a reçu ni plateau ni mini-jeu après sortie (hors édition Switch 2) : un calendrier de contenus (un plateau ou un lot de mini-jeux par saison) se distingue nettement.
5. **L’accessibilité comme argument familial.** Options complètes et mode « premier joueur » guidé.

## Cibles chiffrées proposées (à valider en test)

| Indicateur | Jamboree (estimé) | Cible Blink Party proposée |
|---|---|---|
| Durée de jeu d’un mini-jeu de cœur de rotation | 43 s en moyenne | 30–45 s |
| Temps hors jeu par mini-jeu (sélection, explication, compte à rebours, résultats) | 35–80 s (estimation) | 20–30 s, explication sautée pour un mini-jeu déjà joué |
| Part du temps de mini-jeu dans un tour | environ 20 % | au moins 40 % |
| Durée d’un tour | environ 9 min | 2–3 min |
| Durée d’une partie par défaut | environ 90 min (10 tours) | 20–30 min |
| Plus longue séquence hors finale | 2–5 min (face-à-face, boss) | 90 s |
| Mini-jeux dans la rotation principale au lancement | 53 (fin de tour) | 40–60, rotation plus que volume |

## Méthode de vérification recommandée

- **Chronométrer** dès les premiers prototypes : temps de jeu effectif, temps hors jeu, temps passif par joueur. Jamboree n’offre aucune mesure publique ; Blink Party peut faire de ces chiffres un outil de pilotage.
- **Jouer Jamboree en conditions réelles** (une partie de 10 tours en règles classiques, une en mode pro) avec un chronomètre par bloc, pour remplacer les estimations de ce dossier par des mesures.
- **Tester la lisibilité** de chaque mini-jeu sur un public non joueur (test « 5 secondes »).
- **Suivre** la part de joueurs qui relancent une partie dans la même session : c’est le meilleur signe d’un rythme réussi.

Sources : [sources.md](sources.md).
