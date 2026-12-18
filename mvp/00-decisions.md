# Décisions prises pour le MVP

18 décembre 2026. Rocma a délégué les choix restants (« choisis le plus logique »). Chaque décision peut être revue ; elle s’applique au code tant qu’elle n’est pas changée ici.

## Produit

| Sujet | Décision | Appui |
|---|---|---|
| Direction artistique | Piste « Ciel de poche » validée. `DESIGN.md` fait foi pour toute l’interface | `direction-artistique/README.md` |
| Mira, l’animatrice | Gardée, discrète : entrée en coin, 2 s au plus, jamais au centre. Pas de voix, seulement des effets sonores | `direction-artistique/03-univers.md`, `09-son.md` |
| Vocabulaire | « Capitaine » pour le chef de partie, « la Station » pour la boutique, « Blinks filants » pour les bonus de fin, « Clin d’œil n° X » pour annoncer un mini-jeu | DA |
| Plateau | Potager de Saturne en Godot, 64 cases et quatre quartiers ; navettes conservées | `game-design/05b-plateau-potager-saturne.md` |
| Économie | Départ 25 pièces, Blink 20, cases bleues +4 et rouges −2 ; gains de mini-jeu selon le rang | `game-design/simulation/reglages.json` |
| Nombre de manches | Calculé selon la durée et le nombre de joueurs ; une manche dure `8 + N × 25 + 200` secondes | `game-design/01-boucle-de-tour.md` |
| Tour | Tour par tour ; objets utilisés au début du tour, avant le dé | `game-design/01-boucle-de-tour.md` |
| Objets | Les 9 objets du 31 | `game-design/04-objets-et-boutique.md` |
| Case Vol de Blink | Conservée sur le nouveau plateau, deux cases dans la répartition à 64 cases | `game-design/05b-plateau-potager-saturne.md` |
| Blinks filants | 2 catégories tirées parmi celles annoncées au lobby, 1 Blink chacune | `game-design/06-bonus-de-fin.md` |
| Arrivée en cours de partie | Permise jusqu’au tour 3 ; un absent est retiré après 4 tours | `game-design/07-regles-generales.md` |
| Mini-jeux | Hors du MVP, sauf un **mini-jeu de démonstration** (« Compte juste », l’exemple du contrat) qui sert à tester la boucle complète | `game-design/08-contrat-mini-jeu.md` |
| Mode test | Le Capitaine peut ajouter des bots dans le lobby, pour tester seul avec un téléphone | besoin de test |

## Technique

| Sujet | Décision |
|---|---|
| Conteneurs | Docker Compose : `db` (PostgreSQL), `server` (moteur de jeu), `web` (Next.js) |
| Interface | Next.js (App Router, TypeScript) pour la télé et les téléphones |
| Plateau sur la télé | Godot 4.8 exporté en web sans threads, rendu Compatibility (WebGL 2), dans une iframe de la page Next.js. Le style reste celui de la DA (aplats, contours, ciel étoilé) |
| Temps réel | Colyseus, serveur faisant autorité sur l’état |
| Base de données | PostgreSQL, accès par Prisma |
| Réseau | Pour l’instant en local : la télé et les téléphones passent par l’adresse IP du PC sur le réseau local |
| Délégation | Copilot CLI et agy (réinstallé le 18/12 à la demande de Rocma) reçoivent en boucle les tâches bien délimitées ; sous-agents Claude en Sonnet pour le code et l’analyse |

## 18 décembre, refonte

Cette section remplace toute décision antérieure incompatible avec le tour par tour, le Potager de Saturne ou Godot. La branche de travail est `refonte/plateau-godot` ; elle ne change pas la branche principale.

### Décisions de Rocma

- **Tour par tour, comme Mario Party** : chaque joueur lance son dé à son tour ; la caméra suit son pion et les autres joueurs regardent. Le but est de reprendre le ressenti de ce type de jeu, jamais ses personnages, son apparence, ses sons ou sa musique.
- **Un plateau agrandi** : environ 60 à 70 cases, non visibles en entier à l’écran ; la nouvelle version du Potager de Saturne en compte 64.
- **Direction artistique et décor** : le plateau doit être lisible depuis un canapé à trois mètres, animé lentement et mis en scène comme un jeu vidéo. Décor en modèles 3D libres de droits (CC0) ou créés par nous, sur la base de « Ciel de poche ».
- **Écran télé** : plateau en plein écran ; cartes de tous les joueurs en bas, indication du tour en haut et messages brefs près de l’action. Une seule chose importante bouge ou s’affiche à la fois.
- **Moteur** : Godot 4.8 exporté pour le Web remplace React Three Fiber. Rendu Compatibility (WebGL 2), export sans threads (« nothreads »), nécessaire au réseau local en HTTP sans COOP/COEP.
- **Frontières de périmètre** : un seul plateau pour le 31, mais une structure qui en permet d’autres. Les mini-jeux ne sont pas dans le périmètre de la refonte du plateau. Lobby, mini-jeux, récompenses, Blinks filants et podium restent dans Next.js.

### Règles et arbitrages

- **Ordre de passage** : déterminé au début de la partie par un lancer de dé sur chaque téléphone ; les égalités relancent. L’ordre ne change plus pendant la partie.
- **Manche** : annonce du tour, puis un tour par joueur dans l’ordre fixé, puis un mini-jeu commun et ses récompenses. Le mini-jeu a lieu une fois par manche ; l’iframe Godot est masquée pendant les écrans Next.js, sans être détruite.
- **Durée** : `8 + N × 25 + 200` secondes par manche, où `N` est le nombre de joueurs. Cible : moins de neuf minutes pour une manche à huit joueurs.
- **Objets** : plus de fenêtre commune objets-dé ; ils s’utilisent au début du tour de leur propriétaire, avant son dé. Les objets et choix sont traités pendant le tour de ce joueur, sans conflits simultanés.
- **Blink** : prix fixe de 20 pièces. Il s’achète en passant, puis est déplacé immédiatement ; il ne reste donc pas disponible jusqu’à la fin du tour. Le silence est un refus, y compris pour un joueur absent automatisé. Un joueur qui commence son tour sur sa case peut l’acheter avant de bouger.
- **Station** : elle n’est accessible que si le joueur s’arrête sur une case Station ; sa fenêtre d’achat dure 8 secondes. L’inventaire plein empêche l’achat, sauf si le joueur jette d’abord un objet.
- **Économie de référence** : 25 pièces au départ, case bleue +4, case rouge −2. Les gains du mini-jeu sont par rang ; à quatre joueurs, ils sont de 15, 11, 8 et 4 pièces. La règle serveur conserve l’objet gratuit du gagnant ; la simulation économique le désactive, écart à garder en tête lors de l’interprétation des résultats.
- **Joueur absent** : il ne bloque pas la partie ; le serveur joue son tour automatiquement, avec dé et choix par défaut. La reprise après redémarrage repart au début du tour du joueur actif, et non au milieu de ses étapes.
- **Télé et serveur** : le serveur reste l’unique source de vérité et garde l’unique connexion Colyseus dans Next.js. Le pont `postMessage` envoie `config`, `etat` et `evenements` à Godot ; celui-ci répond `pret`, `fini { ids }` ou `erreur`. Next relaie `fini` au serveur par `tele:fini { ids }`. Les messages du pont sont enveloppés dans `{ type, version: 1, donnees }`. Le serveur attend l’acquittement ou l’expiration du délai de secours prévu par la table `RYTHME` plus trois secondes ; l’absence de télé ne bloque pas la partie.

### Arbitrages de réalisation

- **Pas de double moteur à maintenir** : la refonte se fait sur sa branche dédiée ; la branche principale garde le socle simultané et React Three Fiber comme solution de repli jusqu’à validation de la nouvelle version. Après fusion, l’ancien moteur et `packages/plateau3d` sont supprimés.
- **Travail en parallèle** : le moteur serveur tour par tour commence en parallèle de la maquette Godot, car la décision de changer la boucle de jeu ne dépend pas du choix de rendu. Une maquette refusée est reprise sans bloquer le moteur.
- **Ordre de priorité des coupes** : d’abord scènes spéciales et gros plans, ensuite décor secondaire, enfin animations de réaction des pions. Caméra suiveuse, rythme, lisibilité et cartes joueurs sont indispensables et ne sont pas coupés.
- **Modèles et poids** : la maquette peut utiliser des formes simples ; le téléchargement d’assets ne bloque aucune étape. Packs validés : Kenney Space Kit, Nature Kit et Platformer Kit, et Quaternius Ultimate Space Kit, avec licences conservées dans `apps/plateau-godot/assets/tiers/`. Vérifier la taille avant téléchargement et s’arrêter à 300 Mo par pack.
- **Qualité adaptative** : le pont transmet `haute` ou `basse` ; le réglage bas désactive les ombres, les contours et une partie du décor. Appareil encore indécis ; cible principale : PC branché à la télé en HDMI, avec le profil bas disponible pour un navigateur de télé connectée.
- **Chargement et rendu** : le chargement ne doit pas dépasser 20 secondes ; la cible de vérification est inférieure à 15 secondes sur le réseau local, avec mise en cache. Viser 60 images/s sur PC et au moins 30.
- **Essai de validation** : Rocma valide d’abord la maquette sur la télé, en jugeant rythme, taille des cases, lisibilité à distance et style. Partie complète de test prévue le 27 ou le 28 décembre ; livraison visée le 31.
