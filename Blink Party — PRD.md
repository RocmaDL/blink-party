# Blink Party — PRD

Dec 18, 2026 · @Rocma

> **Mise à jour du 19 décembre** : lobby de la télé refait en quai d’embarquement, menu du téléphone (inviter, plein écran, profil, quitter), PWA, Capitaine stable, écran de chargement. Détail dans `mvp/00-decisions.md`, section « 19 décembre, socle ».
>
> **État au 18 décembre au soir** : le socle est codé et tourne dans Docker (voir `mvp/`). Décisions détaillées : `mvp/00-decisions.md`. User stories : `mvp/01-user-stories.md`. Architecture : `mvp/02-architecture.md`. Plan de test : `mvp/03-plan-de-test.md`.

## Vision

Blink Party est un jeu de soirée web qui fusionne Jackbox et Mario Party, jouable pour le 31 décembre 2026. La télé affiche le plateau, chaque joueur joue sur son téléphone.

- **Public** : 3 à 8 joueurs réunis dans la même pièce, en soirée ; idéal de 4 à 8.
- **Ton** : drôle et social. Aucun jeu de réflexes ; deux mini-jeux jouent avec le temps, Ça va sauter et le Blind test. Le fun vient des interactions entre joueurs.
- **Inspirations** : Mario Party, Pummel Party, Everybody 1-2-Switch, Jackbox, JKLM, K-Games. Les analyses de ces jeux sont dans `analyses/`, synthèse dans `analyses/00-synthese.md`.
- **Nom** : Blink = clin d’œil. Les mini-jeux sont des clins d’œil à des jeux connus.
- **Livraison** : tout le périmètre de ce document jouable le 31 décembre 2026, avec une version minimale garantie (voir « Ordre de construction »).

## Déroulé d’une partie

Une partie dure environ 1 h 30 par défaut. Le Capitaine choisit une durée de 60, 90 ou 120 minutes ; le jeu calcule le nombre de manches selon le nombre de joueurs et affiche l’heure de fin estimée dans le lobby. Le jeu se joue en individuel, sans équipes.

Au début de la partie, chaque joueur frappe un dé sur son téléphone pour déterminer l’ordre de passage. En cas d’égalité, les joueurs concernés relancent. Cet ordre reste fixe. À chaque manche, les joueurs jouent leur tour l’un après l’autre, puis participent au même mini-jeu. Une manche dure environ `18 + N × 29 + 360` secondes, où `N` est le nombre de joueurs : 8 min 14 à 4 joueurs et 10 min 10 à 8 joueurs. Une partie de 90 minutes compte donc 10 manches à 4 joueurs et 8 à 8 joueurs ; en 60 minutes, 6 et 5 ; en 120 minutes, 14 et 11.

Pendant son tour, le joueur utilise éventuellement des objets, lance son dé et avance seul sur le plateau ; la caméra le suit. Les autres joueurs regardent et suivent les événements depuis leur téléphone. Les étapes sont séquencées et les animations de plateau sont acquittées par la télé pour ne pas être interrompues.

## Plateau, cases et économie

Le plateau du 31 est le Potager de Saturne : 78 cases et une place de départ. Quatre quartiers (Potager, Observatoire, Port spatial et Verger d’astéroïdes) entourent un cinquième, la Clairière ; une boucle, une route extérieure, des embranchements et trois navettes les relient. Deux navettes sur trois sont ouvertes à chaque manche. Le tracé, les cases et leurs liens sont décrits dans `packages/shared/src/plateaux/potager-saturne.json`. Le joueur qui a le plus de Blinks à la fin de la partie gagne. Les pièces servent à acheter des Blinks et des objets.

- **Pièces** : gagnées ou perdues sur les cases et dans les mini-jeux.
- **Blinks** : la monnaie de victoire, des petits yeux qui font un clin d’œil ; ils s’achètent sur la case Blink.

| Case | Nombre | Effet |
| --- | ---: | --- |
| Bleue | 36 | Le joueur gagne 4 pièces |
| Rouge | 14 | Le joueur perd 2 pièces |
| Boutique / Station | 6 | Le joueur peut acheter des objets quand il passe devant ou s’y arrête, une fois par tour |
| Chaos | 11 | Effet aléatoire |
| Cadeau | 6 | Un objet, ou 3 pièces si l’inventaire est plein |
| Serre | 1 | Vend une Graine, à planter pour faire payer les autres |
| Lunette | 1 | Envoie le Blink dans le quartier de son choix, contre 10 pièces |
| Pie | 1 | Chipe 5 pièces à un joueur, ou un Blink au prix fort |
| Cueillette | 1 | Six pommes, dont une véreuse qui fait tout perdre |
| Citerne | 1 | Garde les pièces perdues ; s’arrêter pile dessus les donne toutes |

Les règles des attractions, du duel de dés et du Crépuscule sont dans `docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md`.

**Règles de la case Blink.**

- Un premier Blink coûte 20 pièces dans une partie de 8 tours au plus, 30 jusqu’à 11 tours et 40 au-delà. Chaque Blink déjà possédé ajoute une fois ce prix : 20, 40, 60, puis 80 dans une partie de 8 tours (décision du 22 décembre 2026).
- Un joueur a 4 Blinks au plus, qu’ils soient achetés, chipés ou gagnés à la fin.
- Chaque joueur commence avec 0 pièce (décision du 19 décembre 2026).
- Un joueur qui **passe** sur sa case avec assez de pièces l’achète d’office, sans question au téléphone, un seul par tour (décision du 22 décembre 2026).
- Le Blink part ailleurs dès l’achat, jamais sur la case d’un joueur ni à moins de 5 cases devant un joueur (décision du 22 décembre 2026).
- Un joueur absent est joué automatiquement par le serveur ; il achète lui aussi le Blink s’il passe dessus.
- Les cases bleues donnent 4 pièces et les rouges en font perdre 2. Au mini-jeu, à 4 joueurs, les récompenses sont de 15, 11, 8 et 4 pièces selon le rang.

**Paris sur le dé des autres** (décision du 25 décembre 2026). Pendant qu’un joueur lance, les autres parient leurs pièces sur son dé : presque sûr pour un petit gain, une chance sur deux pour doubler la mise, ou le bon chiffre pour 5 fois la mise. On peut tout miser. Dès trois bonnes réponses d’affilée, chaque nouvelle rapporte 3 pièces de plus. Le téléphone sert avant le lancer, la télé pendant, jamais les deux à la fois. Règles : `docs/superpowers/specs/2026-12-23-paris-sur-le-de.md`.

**Rattrapage.** Le dernier du classement doit garder un espoir jusqu’au bout. Chaque mécanisme est plafonné et annoncé à l’écran, jamais caché :

- objets moins chers à la boutique pour le dernier ;
- cases Chaos légèrement plus favorables au dernier ;
- récompenses de mini-jeu par rang, pas seulement pour le gagnant (voir « Mini-jeux »).

Chaque type de case est un module indépendant (nom, couleur, effet). Ajouter une case = créer un fichier et le déclarer, sans toucher au moteur.

## Objets et boutique

Les objets donnent un avantage ou permettent de gêner un adversaire. L’inventaire de chaque joueur est privé : il ne s’affiche que sur son téléphone.

- **Obtention** : achat avec des pièces à la boutique du plateau, ou un objet gratuit pour le gagnant d’un mini-jeu.
- **Inventaire** : 3 objets au maximum ; on peut jeter un objet à la Station, ou quand l’objet gratuit arrive avec un inventaire plein (ou le refuser contre 3 pièces).
- **Utilisation** : au début de son propre tour, avant de lancer le dé ; deux objets au plus par tour.
- **Dilemme voulu** : garder ses pièces pour un Blink, ou les dépenser en objets pour pourrir quelqu’un.
- **Exemples** : un dé double, un objet qui vole des pièces.
- **Extensibilité** : chaque objet est un module (nom, prix, effet), comme les cases.

Les 9 objets du 31 et leurs prix : `game-design/04-objets-et-boutique.md` (Dé double, Dé choisi, Demi-tour, Clé de navette, Main baladeuse, Ancre, Peau de banane, Échangeur de places, Bouclier). La boutique s’appelle la Station. Un dixième objet, la Graine, se vend seulement à la Serre.

## Rôles des écrans

La télé est la scène commune ; le téléphone est l’écran perso de chaque joueur, avec des infos que les autres ne voient pas.

| Écran | Rôle | Affiche |
| --- | --- | --- |
| Télé (navigateur web) | Host de la partie | QR code et code court ; plateau Godot dans une iframe ; écrans Next.js pour le lobby, les mini-jeux et les récompenses ; Blinks filants et podium joués par Godot, avec un écran Next.js de secours |
| Téléphone, un par joueur | Manette et support de jeu | Bouton de lancer de dé, pièces, Blinks, classement, inventaire d’objets, interface de chaque mini-jeu |

Personne ne contrôle la télé directement : tout passe par les téléphones. Pendant le plateau, Godot occupe l’écran télé, avec le tour en haut à gauche, le classement en colonne dessous et une carte qui dit ce qui se passe en bas à gauche (`DESIGN.md`, section 6). L’iframe est chargée une fois au lobby et reste montée ; elle est masquée pendant les écrans Next.js. Avec 8 joueurs, les pions restent lisibles : couleurs bien distinctes doublées d’un avatar (pour les joueurs daltoniens), pseudo au-dessus des pions quand personne ne joue, et un léger décalage quand plusieurs pions occupent la même case.

## Lobby, chef de partie et reconnexion

Un joueur rejoint la partie en scannant le QR code affiché sur la télé, sans rien installer. Le lobby de la télé est un quai d’embarquement : une navette attend, et chaque joueur à bord y voit son pion arriver.

1. La télé affiche un QR code et, à côté, un code court à taper, pour les téléphones qui lisent mal le QR code. Une ligne d’état indique combien de joueurs manquent, et les réglages (durée, esprit de la partie, heure de fin estimée) restent affichés en discret.
2. Le joueur scanne et personnalise son profil : pseudo, avatar, couleur. Il n’est « à bord » qu’après avoir appuyé sur « Embarquer » : tant que son profil n’est pas validé, il n’apparaît ni sur la télé ni chez les autres joueurs, et ne compte ni pour le minimum de joueurs ni pour le calcul des manches.
3. Le premier joueur arrivé devient Capitaine (le chef de partie).
4. Le Capitaine règle la partie depuis son téléphone (durée, préréglage « Fête » avec rattrapage ou « Compétition » sans, bots pour tester), puis la lance quand tout le monde est là. Il peut retirer un joueur du lobby. Depuis le podium, il peut rejouer ou revenir au lobby pour changer les réglages.
5. Tout joueur peut inviter quelqu’un depuis son téléphone (QR code, WhatsApp, SMS ou lien) tant que le lobby est ouvert.

**Reconnexion, non négociable** : un joueur dont le téléphone s’éteint ou qui ferme l’onglet retrouve sa place dans la partie, avec son profil, ses pièces, ses Blinks et ses objets intacts. Le Capitaine déconnecté garde son rôle pendant un délai de grâce de 60 secondes (voir plus bas).

Parades aux incidents de téléphone, relevés chez Everybody 1-2-Switch :

- garder l’écran allumé pendant la partie (API Screen Wake Lock) ;
- repérer une ouverture dans le navigateur intégré d’une autre app (lecteur de QR code, messagerie) et proposer d’ouvrir la page dans le vrai navigateur, où le profil est conservé ;
- proposer l’ajout à l’écran d’accueil et un bouton plein écran, dans la mesure où le navigateur le permet (sur le réseau local en HTTP, l’installation complète n’est pas possible ; sur iPhone, seul l’écran d’accueil donne le plein écran).

**Joueur déconnecté.** Son départ ne met pas la partie en pause (seul le Capitaine le peut, depuis son menu). Son tour est joué automatiquement avec le dé et les choix par défaut ; le serveur n’attend pas son retour. Dans un mini-jeu, il est classé dernier. S’il revient, il retrouve sa place ; après un redémarrage du serveur, la reprise recommence au début du tour du joueur actif.

**Chef de partie.** Le Capitaine est le premier arrivé parmi les humains encore dans la partie. S’il se déconnecte, il garde le rôle pendant 60 secondes ; au-delà, le rôle passe au premier arrivé parmi les humains connectés, et revient au Capitaine d’origine dès son retour. S’il quitte volontairement, le rôle passe au suivant sans retour. Depuis le menu de son téléphone, il peut mettre la partie en pause et la relancer, ou donner son rang à un autre joueur connecté, à tout moment (23 décembre).

**Quitter la partie et être retiré.** Un joueur peut quitter depuis le menu de son téléphone. Dans le lobby, il est retiré et peut rejoindre à nouveau. En cours de partie, un bot prend sa place avec son pion, ses pièces, ses Blinks et ses objets, sans retour possible. Dans le lobby, le Capitaine peut aussi retirer un joueur ; celui-ci peut revenir par un bouton. Retirer un joueur en cours de partie n’est pas prévu : les absents sont joués automatiquement.

## Mini-jeux

Chaque mini-jeu tient en peu de manches et chacune prend son temps : pas de durée minimale, 15 minutes au plus par sécurité. La première fois, un film court le présente et une manche d’essai ne compte pas. Il reprend un jeu connu en version simple, drôle et sans réflexes. Huit sont en place : Compte juste, Balade ministère, Blind test, Mème pas peur, Ça va sauter (une bombe, des lettres, un mot à trouver), La roulette à tartes (un canon chargé à la vue de tous), Trait pour trait (un dessin au doigt à deviner) et Tout pour ma pomme (partager le coffre ou tout rafler). Leurs fiches sont dans `docs/mini-jeux/fiches/`.

Rythme imposé à chaque mini-jeu :

- règle en une phrase et démonstration de 15 secondes au plus ;
- simple rappel en une phrase pour un mini-jeu déjà joué dans la partie ;
- résultats affichés en 15 secondes au plus.

Contrat commun, livré comme un modèle à copier :

- ce qui s’affiche sur la télé ;
- ce qui s’affiche sur chaque téléphone ;
- les règles, la durée et le nombre minimum de joueurs ;
- le résultat : un classement complet **sans ex æquo** (chaque mini-jeu écrit sa règle de départage) et des récompenses par rang. À 4 joueurs, les gains de départ sont de 15, 11, 8 et 4 pièces ; le contrat conserve l’objet gratuit du gagnant.

Un développeur crée un mini-jeu en copiant le modèle, sans toucher au plateau ni aux autres mini-jeux.

**Sélection.** Le jeu écarte un mini-jeu si le nombre de joueurs présents est sous son minimum, et ne tire jamais le même mini-jeu deux tours de suite.

**Images de Mème pas peur.** Les modèles viennent d’Imgflip : ils s’affichent depuis le site, avec un lien, et rien n’est copié dans le dépôt. Les droits des images restent à leurs auteurs. Sans Internet, le jeu prend des images de secours du domaine public ou CC0 (`docs/mini-jeux/sources-meme-pas-peur.md`).

**Objectif pour le 31** : 4 à 6 mini-jeux, dont au moins 2 qui se renouvellent par leur contenu (blind test, Undercover, quiz). Le nombre de manches étant calculé selon la durée et le nombre de joueurs, le catalogue doit limiter les répétitions.

Pistes notées : Undercover, des jeux façon Jackbox. La roulette russe pourrait devenir une case Chaos plutôt qu’un mini-jeu.

## Fin de partie

Après le dernier tour, des Blinks bonus sont attribués avant le classement final, ce qui peut tout renverser.

- Les bonus récompensent des **actions choisies**, pas la malchance. Exemples : le plus de mini-jeux gagnés, le plus d’objets utilisés, le plus de pièces dépensées.
- Les catégories possibles sont annoncées dès le début de la partie, pour orienter les stratégies ; la surprise porte sur celles qui sont tirées à la fin.

**Égalité au classement final** : d’abord le nombre de Blinks, puis les pièces, puis un tirage animé à l’écran.

La télé affiche ensuite le classement final. La liste définitive des bonus reste à fixer.

## Socle technique

Le socle fait tourner la partie ; cases, objets et mini-jeux sont des modules qui s’y branchent. Rocma le code en premier, pour que les autres développeurs n’aient plus qu’à ajouter des mini-jeux ou corriger des détails.

*Diagram: Le moteur tient l’état de la partie, le reste se branche dessus (architecture du socle · moteur central et trois registres de modules)*

Télé et téléphones affichent l’état tenu par le moteur et lui envoient des actions ; c’est ce qui rend la reconnexion possible.

Exigences :

- **État centralisé** : un moteur unique gère les phases (lobby, tour, mini-jeu, fin), les joueurs, positions, pièces, Blinks et objets.
- **Temps réel** entre télé et téléphones, sans contrainte de latence forte : aucun jeu de réflexes.
- **Modules** : trois registres (cases, objets, mini-jeux). Ajouter un module = créer un fichier et le déclarer, sans toucher au moteur.
- **Contrat de mini-jeu** : un modèle documenté, prêt à copier (`game-design/08-contrat-mini-jeu.md`).
- **Maintenabilité** : conventions de code et documentation du contrat dès le départ, pour que plusieurs développeurs avancent en parallèle sans se gêner.

| Partie | Choix | Statut |
| --- | --- | --- |
| Conteneurs | Docker Compose : PostgreSQL, serveur de jeu, site | Retenu, en place |
| Site (télé et téléphones) | Next.js 16 | Retenu, en place |
| Plateau sur la télé | Godot 4.8 (`apps/plateau-godot`), intégré dans une iframe Next.js | Retenu pour la refonte |
| Serveur temps réel | Colyseus 0.18, état tenu par le serveur | Retenu, en place |
| Base de données | PostgreSQL avec Prisma 7 : appareils, parties, participations, instantanés, journal | Retenu, en place |
| Réseau | Réseau local : le QR code porte l’IP du PC, détectée au démarrage | En place |
| Export du plateau | Godot 4.8, export web sans threads (« nothreads »), rendu Compatibility (WebGL 2) | En place, refait à chaque `npm run soiree` |
| Soirée du 31 | Mode production (site compilé), lancé par `npm run soiree` | En cours |

## Ordre de construction

Tout le périmètre vise le 31 décembre 2026. La maquette et le moteur tour par tour avancent en parallèle, afin de valider tôt le rythme sans retarder le travail serveur.

1. Valider une maquette Godot jouable sur la télé : caméra qui suit, déplacement case par case, rythme et lisibilité.
2. Construire en parallèle le moteur serveur tour par tour, son protocole et ses tests.
3. Créer le plateau de 78 cases et son pont avec Next.js : état et événements envoyés à l’iframe par `postMessage`, acquittements `tele:fini` relayés au serveur.
4. Adapter la page télé et les téléphones au tour par tour ; garder dans Next.js le lobby, les mini-jeux, les récompenses, les Blinks filants et le podium.
5. Intégrer la Station, les objets, les mini-jeux et l’écran de fin, puis valider une partie complète jusqu’au podium.
6. Préparer l’export Godot web en production et vérifier le rendu, le chargement et les performances sur l’appareil prévu.

**Partie de test complète le 27 ou le 28 décembre** : déroulé dans `mvp/03-plan-de-test.md`.

## Risques et questions ouvertes

Le risque principal est le délai de la refonte avant le 31 décembre. Une partie de test est prévue le 27 ou le 28.

- **Maquette et chemin critique** : valider tôt le rythme et la lisibilité de Godot. Le moteur serveur tour par tour avance en parallèle ; il ne dépend pas de l’acceptation de la maquette.
- **Poids et chargement Godot** : le moteur web pèse environ 40 Mo. L’export sans threads et le rendu Compatibility sont nécessaires sur le réseau local en HTTP ; les ressources sont mises en cache. Cible de chargement : moins de 15 secondes. Mesure du 19 décembre jusqu’au message `pret`, sur une machine très chargée : environ 13 à 15 secondes, contre 29 à 30 avant la construction progressive du plateau. Quelques tâches du navigateur dépassent encore 50 ms ; point ouvert.
- **Navigateur et performances** : viser un PC relié à la télé en HDMI ; un réglage basse qualité doit être prêt pour les appareils moins puissants. WebGL 2 et les performances sont à vérifier sur l’appareil de test.
- **Pont et reprise** : Next conserve la connexion Colyseus et relaie les messages vers Godot. Le contrat versionné et les acquittements avec délai de secours évitent qu’une animation ou une télé absente bloque la partie.
- **Décor** : aucun modèle CC0 ne doit bloquer la maquette ; des formes simples servent de remplacement. Les packs retenus sont limités à 300 Mo chacun.
- **Coupes si nécessaire** : scènes spéciales et gros plans, puis décor secondaire, puis animations de réaction. La caméra qui suit, le rythme, la lisibilité et les cartes joueurs ne sont pas coupés.
- **Téléphones** : mise en veille et navigateur intégré, parades en place, à tester sur de vrais téléphones (iPhone compris).
- **Musiques du blind test** : la télé lit des extraits de 30 secondes hébergés par Apple ; les conditions d’utilisation de cette source restent à vérifier.
- **Noms de jeux connus** : sans problème pour une soirée privée ; à remplacer si le jeu devient public.
- **Réseau en soirée** : déconnexions fréquentes, d’où la reconnexion obligatoire.

Questions ouvertes :

- [x] Technologie du plateau : Godot 4.8 exporté en web sans threads, rendu Compatibility.
- [x] Serveur temps réel : Colyseus.
- [x] Nombre minimum de joueurs : 3, chaque mini-jeu déclarant son propre minimum.
- [x] Valeurs : `game-design/simulation/reglages.json` (0 pièce au départ, Blink à 20, 30 ou 40 pièces selon le nombre de tours, case bleue +4, rouge −2 ; à 4 joueurs, gains de mini-jeu de 15, 11, 8 et 4), à valider en partie de test.
- [x] Règle en cas d’égalité au classement final : Blinks, puis pièces, puis tirage animé.
- [ ] Liste des mini-jeux du 31 : proposition dans `catalogue-mini-jeux/04-selection-31-decembre.md`, à comparer avec le tri de Rocma (`outils/tri-mini-jeux/`).
- [x] Joueur déconnecté et départ du Capitaine : tour joué automatiquement avec dé et choix par défaut ; dernier au mini-jeu ; rôle de Capitaine gardé 60 secondes par un Capitaine déconnecté, puis transmis au premier arrivé parmi les humains connectés, et rendu à l’original à son retour.

