# Blink Party — PRD

Dec 18, 2026 · @Rocma

## Vision

Blink Party est un jeu de soirée web qui fusionne Jackbox et Mario Party, jouable pour le 31 décembre 2026. La télé affiche le plateau, chaque joueur joue sur son téléphone.

- **Public** : 3 à 8 joueurs réunis dans la même pièce, en soirée ; idéal de 4 à 8.
- **Ton** : drôle et social. Aucun jeu nerveux ni de réflexes : le fun vient des interactions entre joueurs.
- **Inspirations** : Mario Party, Pummel Party, Everybody 1-2-Switch, Jackbox, JKLM, K-Games. Les analyses de ces jeux sont dans `analyses/`, synthèse dans `analyses/00-synthese.md`.
- **Nom** : Blink = clin d’œil. Les mini-jeux sont courts, des clins d’œil à des jeux connus.
- **Livraison** : tout le périmètre de ce document jouable le 31 décembre 2026, avec une version minimale garantie (voir « Ordre de construction »).

## Déroulé d’une partie

Une partie dure environ 1 heure par défaut, soit une douzaine de tours d’environ 5 minutes. Le chef de partie choisit une durée en minutes (30, 60 ou 90) ; le jeu en déduit le nombre de tours selon le nombre de joueurs et affiche l’heure de fin estimée dans le lobby. Le jeu se joue en individuel, sans équipes.

*Diagram: Chaque tour enchaîne plateau et mini-jeu, tout le monde joue en même temps (déroulé d'une partie · un tour en 4 étapes, en boucle)*

Tous les joueurs lancent leur dé en même temps depuis leur téléphone, puis les pions bougent ensemble : aucun temps mort. Au récap express, les petits effets (par exemple +3 pièces) s’affichent tous ensemble au-dessus des pions ; seuls les gros événements, comme un vol de pièces, ont droit à leur propre scène, de 15 secondes au plus.

## Plateau, cases et économie

Le joueur qui a le plus de Blinks à la fin de la partie gagne. Les pièces servent à acheter des Blinks et des objets.

- **Pièces** : gagnées ou perdues sur les cases et dans les mini-jeux.
- **Blinks** : la monnaie de victoire, des petits yeux qui font un clin d’œil. Ils remplacent les étoiles de Mario Party et s’achètent sur la case Blink.

| Case | Effet |
| --- | --- |
| Bleue | Le joueur gagne des pièces |
| Rouge | Le joueur perd des pièces |
| Blink | Le joueur peut acheter un Blink |
| Boutique | Le joueur peut acheter un objet |
| Chaos | Effet aléatoire, par exemple une roulette russe |

**Règles de la case Blink.**

- Un Blink coûte 20 pièces (valeur de départ, à régler en test).
- On l’achète en **passant** sur la case, pas seulement en s’y arrêtant : la course reste vivante.
- Le Blink change de place à la **fin du tour** où il a été acheté. Tous les joueurs qui l’atteignent pendant ce tour peuvent en acheter un, ce qui règle les arrivées simultanées.

**Rattrapage.** Le dernier du classement doit garder un espoir jusqu’au bout. Chaque mécanisme est plafonné et annoncé à l’écran, jamais caché :

- objets moins chers à la boutique pour le dernier ;
- cases Chaos légèrement plus favorables au dernier ;
- récompenses de mini-jeu par rang, pas seulement pour le gagnant (voir « Mini-jeux »).

Piste à creuser : une case rare qui vole un Blink à un autre joueur.

Chaque type de case est un module indépendant (nom, couleur, effet). Ajouter une case = créer un fichier et le déclarer, sans toucher au moteur.

## Objets et boutique

Les objets donnent un avantage ou permettent de gêner un adversaire. L’inventaire de chaque joueur est privé : il ne s’affiche que sur son téléphone.

- **Obtention** : achat avec des pièces à la boutique du plateau, ou un objet gratuit pour le gagnant d’un mini-jeu.
- **Inventaire** : 3 objets au maximum.
- **Utilisation** : pendant la phase de dé, dans une fenêtre de 10 secondes où tous les joueurs choisissent en même temps.
- **Dilemme voulu** : garder ses pièces pour un Blink, ou les dépenser en objets pour pourrir quelqu’un.
- **Exemples** : un dé double, un objet qui vole des pièces.
- **Extensibilité** : chaque objet est un module (nom, prix, effet), comme les cases.

À définir : la liste des objets du 31 et leurs prix.

## Rôles des écrans

La télé est la scène commune ; le téléphone est l’écran perso de chaque joueur, avec des infos que les autres ne voient pas.

| Écran | Rôle | Affiche |
| --- | --- | --- |
| Télé (navigateur web) | Host de la partie | QR code et code court, plateau et pions, récap des événements, scènes des mini-jeux, classement |
| Téléphone, un par joueur | Manette et support de jeu | Bouton de lancer de dé, pièces, Blinks, classement, inventaire d’objets, interface de chaque mini-jeu |

Personne ne contrôle la télé directement : tout passe par les téléphones. Avec 8 joueurs, les pions restent lisibles : couleurs bien distinctes doublées d’un avatar (pour les joueurs daltoniens), pseudo au-dessus de chaque pion, et un léger décalage quand plusieurs pions occupent la même case.

## Lobby, chef de partie et reconnexion

Un joueur rejoint la partie en scannant le QR code affiché sur la télé, sans rien installer.

1. La télé affiche un QR code et, à côté, un code court à taper, pour les téléphones qui lisent mal le QR code.
2. Le joueur scanne et personnalise son profil : pseudo, avatar, couleur.
3. Le premier joueur connecté devient chef de partie.
4. Le chef règle la partie, dont la durée, depuis son téléphone, puis la lance quand tout le monde est là.

**Reconnexion, non négociable** : un joueur dont le téléphone s’éteint ou qui ferme l’onglet retrouve sa place dans la partie, avec son profil, ses pièces, ses Blinks et ses objets intacts.

Parades aux incidents de téléphone, relevés chez Everybody 1-2-Switch :

- garder l’écran allumé pendant la partie (API Screen Wake Lock) ;
- repérer une ouverture dans le navigateur intégré d’une autre app (lecteur de QR code, messagerie) et proposer d’ouvrir la page dans le vrai navigateur, où le profil est conservé.

**Joueur déconnecté.** La partie ne se met jamais en pause. Son dé se lance tout seul après 15 secondes ; dans un mini-jeu, il est classé dernier. S’il revient, il reprend la main au moment où il se reconnecte.

**Chef de partie qui s’en va.** Le rôle passe automatiquement au joueur connecté depuis le plus longtemps, et reste à ce joueur si l’ancien chef revient.

## Mini-jeux

Chaque mini-jeu dure 3 à 4 minutes **tout compris** (explication, jeu, résultats) et reprend un jeu connu en version plus flash, drôle et sans réflexes. Leur contenu sera détaillé plus tard ; le socle fixe seulement leur contrat.

Rythme imposé à chaque mini-jeu :

- règle en une phrase et démonstration de 15 secondes au plus ;
- simple rappel en une phrase pour un mini-jeu déjà joué dans la partie ;
- résultats affichés en 15 secondes au plus.

Contrat commun, livré comme un modèle à copier :

- ce qui s’affiche sur la télé ;
- ce qui s’affiche sur chaque téléphone ;
- les règles, la durée et le nombre minimum de joueurs ;
- le résultat : un classement complet **sans ex æquo** (chaque mini-jeu écrit sa règle de départage) et des récompenses par rang (pièces pour tous selon le rang, objet gratuit pour le gagnant).

Un développeur crée un mini-jeu en copiant le modèle, sans toucher au plateau ni aux autres mini-jeux.

**Sélection.** Le jeu écarte un mini-jeu si le nombre de joueurs présents est sous son minimum, et ne tire jamais le même mini-jeu deux tours de suite.

**Objectif pour le 31** : 4 à 6 mini-jeux, dont au moins 2 qui se renouvellent par leur contenu (blind test, Undercover, quiz). Avec 12 tours, moins de mini-jeux ferait revenir chacun trop souvent.

Pistes notées : un blind test (la musique sort de la télé, chacun répond sur son téléphone ; source des extraits à valider, par exemple l’API Deezer), Undercover, des jeux façon Jackbox. La roulette russe pourrait devenir une case Chaos plutôt qu’un mini-jeu.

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
- **Temps réel** entre télé et téléphones, sans contrainte de latence forte : aucun jeu nerveux.
- **Modules** : trois registres (cases, objets, mini-jeux). Ajouter un module = créer un fichier et le déclarer, sans toucher au moteur.
- **Contrat de mini-jeu** : un modèle documenté, prêt à copier.
- **Maintenabilité** : conventions de code et documentation du contrat dès le départ, pour que plusieurs développeurs avancent en parallèle sans se gêner.

| Partie | Choix | Statut |
| --- | --- | --- |
| Téléphones | Next.js | Retenu |
| Plateau sur la télé | 2D (PixiJS, ou React avec du SVG) : plus léger pour le navigateur d’une télé et même technologie que les téléphones. Three.js, React Three Fiber ou Godot seulement si le test de fluidité passe et que l’équipe maîtrise déjà l’outil | Recommandé, à confirmer par le test de fluidité |
| Serveur temps réel | Colyseus : état de chaque partie tenu côté serveur et reconnexion prévue, ce qui colle à l’état centralisé ; déjà utilisé par K-Games | Proposé |
| Hébergement du serveur temps réel | Hors Vercel, qui n’héberge pas de serveur WebSocket permanent : par exemple le VPS | Proposé |

## Ordre de construction

Tout le périmètre vise le 31 décembre 2026, construit dans un ordre qui laisse une version jouable dès l’étape 3. Rocma code le socle ; les autres développeurs ajoutent ensuite les mini-jeux et corrigent bugs et détails.

1. Connexion des téléphones par QR code et code court, lobby, chef de partie et reconnexion, avec les parades aux incidents de téléphone.
2. Plateau, lancer de dés simultané, cases de base, pièces et Blinks.
3. Contrat de mini-jeu et un premier mini-jeu : une partie complète est jouable.
4. Boutique et objets.
5. Blinks bonus et écran de fin.
6. Mini-jeux supplémentaires, en parallèle par les autres développeurs.

Premier test technique, avant tout le reste : vérifier que le rendu du plateau tourne de façon fluide dans le navigateur de la télé.

**Version minimale garantie pour le 31** : étapes 1 à 3, 3 mini-jeux, et une boutique avec 3 objets.

**Partie de test complète vers le 27 ou le 28 décembre** : 8 vrais téléphones sur le Wi-Fi d’une maison, sur la télé prévue pour le 31, en chronométrant les tours et les mini-jeux.

## Risques et questions ouvertes

Le risque principal est le délai : tout le périmètre en 13 jours, à plusieurs développeurs.

- **Délai** : l’ordre de construction et la version minimale garantissent une soirée jouable même si les dernières étapes glissent.
- **Navigateur de la télé** : souvent peu puissant, d’où le test de fluidité en premier et le plateau en 2D.
- **Téléphones** : mise en veille et navigateur intégré, d’où les parades de l’étape 1.
- **Musiques du blind test** : utiliser une source d’extraits autorisée et vérifier ses conditions d’utilisation.
- **Noms de jeux connus** : sans problème pour une soirée privée ; à remplacer si le jeu devient public.
- **Réseau en soirée** : déconnexions fréquentes, d’où la reconnexion obligatoire.

Questions ouvertes :

- [ ] Technologie du plateau : 2D recommandée, à confirmer par le test de fluidité sur la télé.
- [ ] Serveur temps réel : Colyseus proposé, à valider.
- [x] Nombre minimum de joueurs : 3, chaque mini-jeu déclarant son propre minimum.
- [ ] Valeurs : pièces par case, prix des objets, gains par rang dans les mini-jeux (Blink à 20 pièces pour commencer).
- [x] Règle en cas d’égalité au classement final : Blinks, puis pièces, puis tirage animé.
- [ ] Liste des objets, des Blinks bonus et des mini-jeux du 31 ?
- [x] Que devient le tour d’un joueur déconnecté, et qui reprend le rôle de chef s’il part : dé automatique après 15 secondes, dernier du mini-jeu, rôle de chef transmis au joueur connecté depuis le plus longtemps.
