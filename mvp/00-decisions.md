# Décisions prises pour le MVP

18 décembre 2026. Rocma a délégué les choix restants (« choisis le plus logique »). Chaque décision peut être revue ; elle s’applique au code tant qu’elle n’est pas changée ici.

## Produit

| Sujet | Décision | Appui |
|---|---|---|
| Direction artistique | Piste « Ciel de poche » validée. `DESIGN.md` fait foi pour toute l’interface | `direction-artistique/README.md` |
| Mira, l’animatrice | Gardée, discrète : entrée en coin, 2 s au plus, jamais au centre. Pas de voix, seulement des effets sonores | `direction-artistique/03-univers.md`, `09-son.md` |
| Vocabulaire | « Capitaine » pour le chef de partie, « la Station » pour la boutique, « Blinks filants » pour les bonus de fin, « Clin d’œil n° X » pour annoncer un mini-jeu | DA |
| Plateau | Potager de Saturne en Godot, 78 cases, quatre quartiers et une Clairière ; navettes conservées | `game-design/05b-plateau-potager-saturne.md` |
| Économie | Départ 0 pièce, Blink 20 (premier Blink sur P11, décision du 21 décembre 2026), cases bleues +4 et rouges −2 ; gains de mini-jeu selon le rang | `game-design/simulation/reglages.json` |
| Nombre de manches | Calculé selon la durée et le nombre de joueurs ; une manche dure `18 + N × 29 + 360` secondes | `game-design/01-boucle-de-tour.md` |
| Tour | Tour par tour ; objets utilisés au début du tour, avant le dé | `game-design/01-boucle-de-tour.md` |
| Objets | Les 9 objets du 31 | `game-design/04-objets-et-boutique.md` |
| Case Vol de Blink | Conservée sur le nouveau plateau, deux cases dans la répartition à 64 cases | `game-design/05b-plateau-potager-saturne.md` |
| ↳ remplacé le 22/12/2026 par la Pie | Une seule case (`vol_blink`), dans la carte de 78 cases : en passant ou en s’arrêtant, chiper 5 pièces, ou un Blink contre le prix du prochain Blink plus 10 pièces | `docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md` |
| Blinks filants | 2 catégories tirées parmi celles annoncées au lobby, 1 Blink chacune | `game-design/06-bonus-de-fin.md` |
| Arrivée en cours de partie | Permise jusqu’au tour 3 ; un absent est retiré après 4 tours | `game-design/07-regles-generales.md` |
| Mini-jeux | Hors du MVP, sauf un **mini-jeu de démonstration** (« Compte juste », l’exemple du contrat) qui sert à tester la boucle complète | `game-design/08-contrat-mini-jeu.md` |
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

- **Tour par tour, comme Mario Party** : chaque joueur lance son dé à son tour ; la caméra suit son pion et les autres joueurs regardent. Le but est de reprendre le ressenti de ce type de jeu, jamais ses personnages, son apparence, ses sons ou sa musique.
- **Un plateau agrandi** : environ 60 à 70 cases, non visibles en entier à l’écran ; la nouvelle version du Potager de Saturne en compte 64.
- **Direction artistique et décor** : le plateau doit être lisible depuis un canapé à trois mètres, animé lentement et mis en scène comme un jeu vidéo. Décor en modèles 3D libres de droits (CC0) ou créés par nous, sur la base de « Ciel de poche ».
- **Écran télé** : plateau en plein écran ; cartes de tous les joueurs en bas, indication du tour en haut et messages brefs près de l’action. Une seule chose importante bouge ou s’affiche à la fois.
- **Moteur** : Godot 4.8 exporté pour le Web remplace React Three Fiber. Rendu Compatibility (WebGL 2), export sans threads (« nothreads »), nécessaire au réseau local en HTTP sans COOP/COEP.
- **Frontières de périmètre** : un seul plateau pour le 31, mais une structure qui en permet d’autres. Les mini-jeux ne sont pas dans le périmètre de la refonte du plateau. Lobby, mini-jeux, récompenses, Blinks filants et podium restent dans Next.js.

### Règles et arbitrages

- **Ordre de passage** : déterminé au début de la partie par un lancer de dé sur chaque téléphone ; les égalités relancent. L’ordre ne change plus pendant la partie.
- **Manche** : annonce du tour, puis un tour par joueur dans l’ordre fixé, puis un mini-jeu commun et ses récompenses. Le mini-jeu a lieu une fois par manche ; l’iframe Godot est masquée pendant les écrans Next.js, sans être détruite.
- **Durée** : `18 + N × 29 + 360` secondes par manche, où `N` est le nombre de joueurs, soit environ dix minutes à huit. Un mini-jeu dure au moins 5 minutes (décision de Rocma, 22 décembre 2026).
- **Objets** : plus de fenêtre commune objets-dé ; ils s’utilisent au début du tour de leur propriétaire, avant son dé. Les objets et choix sont traités pendant le tour de ce joueur, sans conflits simultanés.
- **Blink** : prix de base selon la longueur de la partie (20 pièces jusqu’à 8 tours, 30 jusqu’à 11, 40 au-delà), plus une fois ce prix par Blink déjà possédé, soit 30, 60, 90 puis 120 en 8 tours (décision du 22 décembre 2026, qui remplace le prix fixe de 20) ; le premier Blink de la partie est sur P11 (décision du 21 décembre 2026). Un joueur qui passe dessus avec assez de pièces l’achète **d’office**, sans question au téléphone, un seul par tour, puis finit ses pas. Pareil pour un absent, et pour un joueur qui commence son tour sur sa case (décision de Rocma, 22 décembre 2026 ; elle annule celle du 18 décembre, où le silence valait refus). Le Blink part aussitôt ailleurs, **jamais sur la case d’un joueur ni à moins de 5 cases devant un joueur**, acheteur et navettes compris (décision de Rocma, 22 décembre 2026). Il peut se poser sur les 36 cases bleues, et non plus sur 8 : ce dernier point est un choix de réalisation, pas une demande de Rocma, car avec 8 places plus de joueurs finissaient sans avoir acheté de Blink.
- **Station** : elle vend à qui passe devant comme à qui s’y arrête (décision de Rocma, 22 décembre 2026). Le pion fait halte, la fenêtre d’achat dure 12 secondes au plus, puis le pion finit ses pas. Une seule fenêtre par tour, et aucune halte si le joueur ne peut rien acheter (pièces, inventaire plein, stock épuisé) ou s’il est absent. Le plateau compte **6 Stations** au lieu de 11 : une par quartier sur l’anneau, deux sur des détours, jamais à moins de 8 cases l’une de l’autre (Rocma, 22 décembre 2026 : cinq Stations presque à la suite au Port, c’était beaucoup trop).
- **Économie de référence** : 0 pièce au départ (décision du 19 décembre 2026 ; le joueur arrêté à la Station sans rien pouvoir acheter ne voit pas la fenêtre d’achat : message « Rien à ta portée pour l’instant. »). Une bourse ne descend jamais sous 0. Un joueur ne doit pas finir une partie de 8 tours avec plus de 4 Blinks (demande de Rocma, 22 décembre 2026) : prix et résultats de la simulation dans `game-design/02-economie.md`, « Prix du Blink » ; à surveiller pendant la partie de test du 27 ou 28 décembre, en ne changeant qu’une valeur à la fois (`game-design/09-reglages-de-test.md`). Case bleue +4, case rouge −2. Les gains du mini-jeu sont par rang ; à quatre joueurs, ils sont de 15, 11, 8 et 4 pièces. L’objet gratuit du gagnant est actif dans le moteur et dans la simulation.
- **Joueur absent** : il ne bloque pas la partie ; le serveur joue son tour automatiquement, avec dé et choix par défaut. La reprise après redémarrage repart au début du tour du joueur actif, et non au milieu de ses étapes.
- **Télé et serveur** : le serveur reste l’unique source de vérité et garde l’unique connexion Colyseus dans Next.js. Le pont `postMessage` envoie `config`, `etat` et `evenements` à Godot ; celui-ci répond `pret`, `fini { ids }` ou `erreur`. Next relaie `fini` au serveur par `tele:fini { ids }`. Les messages du pont sont enveloppés dans `{ type, version: 1, donnees }`. Le serveur attend l’acquittement ou l’expiration du délai de secours prévu par la table `RYTHME` plus trois secondes ; l’absence de télé ne bloque pas la partie.

### Arbitrages de réalisation

- **Pas de double moteur à maintenir** : la refonte se fait sur sa branche dédiée ; la branche principale garde le socle simultané et React Three Fiber comme solution de repli jusqu’à validation de la nouvelle version. Après fusion, l’ancien moteur et `packages/plateau3d` sont supprimés.
- **Travail en parallèle** : le moteur serveur tour par tour commence en parallèle de la maquette Godot, car la décision de changer la boucle de jeu ne dépend pas du choix de rendu. Une maquette refusée est reprise sans bloquer le moteur.
- **Ordre de priorité des coupes** : d’abord scènes spéciales et gros plans, ensuite décor secondaire, enfin animations de réaction des pions. Caméra suiveuse, rythme, lisibilité et cartes joueurs sont indispensables et ne sont pas coupés.
- **Modèles et poids** : la maquette peut utiliser des formes simples ; le téléchargement d’assets ne bloque aucune étape. Packs validés : Kenney Space Kit, Nature Kit et Platformer Kit, et Quaternius Ultimate Space Kit, avec licences conservées dans `apps/plateau-godot/assets/tiers/`. Vérifier la taille avant téléchargement et s’arrêter à 300 Mo par pack.
- **Qualité adaptative** : le pont transmet `haute` ou `basse` ; le réglage bas désactive les ombres, les contours et une partie du décor. Appareil encore indécis ; cible principale : PC branché à la télé en HDMI, avec le profil bas disponible pour un navigateur de télé connectée.
- **Chargement et rendu** : le chargement ne doit pas dépasser 20 secondes ; la cible de vérification est inférieure à 15 secondes sur le réseau local, avec mise en cache. Viser 60 images/s sur PC et au moins 30.
- **Essai de validation** : Rocma valide d’abord la maquette sur la télé, en jugeant rythme, taille des cases, lisibilité à distance et style. Partie complète de test prévue le 27 ou le 28 décembre ; livraison visée le 31.

## 19 décembre, socle

Aujourd’hui, on ne travaille que sur le socle : lobby, téléphone, installation, chargement. Les mini-jeux sont exclus de la journée et n’ont pas été touchés. Les plans détaillés sont dans `docs/superpowers/plans/2026-12-19-*.md`, chacun avec son statut en tête.

### Lobby de la télé : le quai d’embarquement

- **Hybride Godot et Next.** Godot dessine le quai (une navette, le Blink, huit emplacements) ; Next garde par-dessus le logo, le QR code, le code, l’adresse et deux lignes de texte. Le QR code reste net avant que Godot soit prêt, et les tests de bout en bout lisent toujours le HTML. Aucun nouveau message dans le pont : Godot construit le quai à partir de l’`etat` reçu quand `phase == "lobby"`.
- **Textes retirés de la télé** : la liste des Blinks filants (elle gâche la surprise de la fin), la phrase « Il faut 3 participants au moins » et les huit « place libre ».
- **Les réglages sont revenus, en discret.** Le plan les avait retirés de la télé. À l’usage, la ligne « 60 min · Fête · fin vers 12 h 07 » est revenue sous la ligne d’état, car l’heure de fin estimée est demandée par le PRD. Elle reste secondaire ; les réglages se changent sur le téléphone du Capitaine.
- **QR code de 432 px** (le plan disait 456), au-dessus du minimum de 420 px de `DESIGN.md`. Le bandeau de durée ne le recouvre plus.
- **Le son reste à Next** pendant le lobby. Godot ne joue rien.

### « À bord » seulement après « Embarquer »

Un joueur qui n’a pas validé son profil n’existe pas pour les autres : ni sur la télé, ni dans les listes et compteurs des téléphones, ni dans le calcul des tours ou du minimum de joueurs. Il ne bloque pas le lancement : il est écarté comme un absent et pourra arriver en retard (jusqu’au tour 3). Le filtre est fait côté serveur, dans la vue publique. Cela corrige aussi le pion qui naissait avec un astre par défaut.

### Retirer un joueur, quitter la partie

- **Retrait par le Capitaine** : dans le lobby seulement, jamais lui-même. Un humain demande une confirmation ; un bot part sans. Le joueur retiré voit « Le Capitaine t’a retiré de la partie » et un bouton « Rejoindre à nouveau ». Son téléphone ne se reconnecte pas tout seul. Le message `bot:retirer` reste accepté par le serveur.
- **« Quitter la partie »**, dans le menu du bandeau, avec confirmation. Dans le lobby, le joueur est retiré. En cours de partie, **un bot reprend sa place** avec son pion, sa position, ses pièces, ses Blinks, ses objets et son rang ; il n’y a pas de retour possible. Codes de fermeture distincts pour le retrait (4002) et le départ volontaire (4003).
- **Capitaine stable.** L’ancienne règle faisait changer le rôle de main à la moindre déconnexion, sans retour (écran en veille, Wi-Fi, rechargement). Désormais le Capitaine est le premier arrivé parmi les humains encore dans la partie. Déconnecté, il garde le rôle 60 s (délai de grâce) ; au-delà, le rôle passe au premier arrivé parmi les humains connectés, et revient à l’original dès son retour (« <pseudo> redevient Capitaine »). Un départ volontaire passe le rôle sans retour.

### Inviter

Pendant le lobby, tout joueur peut inviter, depuis la pastille « + Inviter » ou le menu. Le partage natif (`navigator.share`) n’existe pas en HTTP sur l’IP locale, cas normal d’une soirée. On ouvre donc une **feuille** avec un QR code, l’adresse, le code et trois boutons (WhatsApp, SMS, copier le lien). Si `navigator.share` existe, il est utilisé en premier.

### PWA et plein écran

- **Manifeste et icônes** sur les pages du téléphone (`/j`) seulement ; la télé n’est pas concernée. Affichage `fullscreen`, repli `standalone`, portrait.
- **Service worker minimal**, enregistré seulement en contexte sécurisé. Il ne met en cache que la page hors ligne.
- **Limites en HTTP.** Sur l’IP locale en HTTP, le service worker ne s’enregistre pas, l’invite d’installation de Chrome ne se déclenche pas et le partage natif est absent. Sur Android, « Ajouter à l’écran d’accueil » crée un raccourci. L’API plein écran fonctionne après un geste, et s’arrête au rechargement complet de la page.
- **Rien sur iPhone hors écran d’accueil.** Safari n’offre pas de plein écran pour une page : on propose un tuto en trois étapes (Partager, « Sur l’écran d’accueil », Ajouter). Dans le navigateur intégré d’une autre application, on invite d’abord à ouvrir la page dans le vrai navigateur.
- **Où ça se montre** : un bouton rond dans la barre, **seulement dans le lobby**, une entrée « Plein écran » dans le menu, et une feuille proposée une fois, environ 5 s après « Embarquer », pendant le lobby.
- **Conseil pour la soirée** : fixer l’adresse IP du PC sur la box (bail DHCP fixe). Sinon l’adresse peut changer, et le raccourci installé sur l’écran d’accueil des téléphones ne mène plus à la télé.

### Chargement de la télé

- **Écran de chargement** avec une barre de progression, puis un rideau en forme de paupières qui révèle le lobby. Le shell HTML de l’export Godot (`web/shell.html`) envoie la progression du téléchargement par le message `chargement`. Si Godot est en erreur ou muet au bout de 25 s, l’écran s’efface et le lobby s’affiche avec son repli HTML.
- **Construction progressive du plateau.** Godot envoie `pret` une fois le quai dessiné, puis construit le plateau par tranches (`scripts/plateau/tranches.gd`) pendant que le quai est seul visible. Au lancement de la partie, `terminer_construction()` finit le travail d’un trait, dans le noir. L’ancienne mesure du chargement était trompeuse : `pret` partait avant la construction de la scène.
- **Mesures** (machine très chargée, charge moyenne d’environ 40) : jusqu’à `pret`, environ 29 à 30 s avant, environ 13 à 15 s après. Point ouvert : dans le navigateur, certaines tâches dépassent encore largement 50 ms, jusqu’à environ 800 ms. Détails dans `apps/plateau-godot/CLAUDE.md`.

### Règles du téléphone

- **Aucun défilement, nulle part**, avec la barre du haut affichée, dans la hauteur visible (`100dvh`, jamais `100vh`), de 360 × 640 à 412 × 915.
- **Aéré : on retire ou on replie, on ne serre pas** et on ne rapetisse pas les textes.
- **Trois niveaux de hiérarchie** par écran : une chose principale nettement plus grande, un titre court, un secondaire discret. Ce qui n’entre dans aucun niveau part. On masque aussi ce qui n’offre rien : plus de section d’objets quand il n’y en a aucun.
- **Un système de mise en page commun** : barre du haut, zone haute, espace libre à un seul endroit, zone basse pour l’action principale ; une marge latérale unique de 20 px ; les mêmes espacements d’un écran à l’autre ; éléments d’une même liste strictement identiques.
- **Une seule barre pendant la partie** : pion, pseudo et compteurs fusionnés, compteurs sans étiquette visible. Le rang reste dans la barre ; sous 400 px de large, le pseudo y est masqué visuellement (il reste lu par les lecteurs d’écran).
- Les écrans des mini-jeux devront suivre les mêmes règles plus tard.

### Délégation

Copilot CLI reçoit les tâches délimitées tant qu’il a du quota. La deuxième passe du quai a coûté environ 38 crédits ; une grosse tâche en coûte 8 à 14 sur un quota mensuel de 200. Quand le quota manque, ce sont des sous-agents Claude en Sonnet. agy est à 0 % de quota jusqu’au 24 décembre.

### Tests au soir du 19 décembre

GUT : 34 sur 34. Serveur : 161 réussis et 1 ignoré. Web : 52 réussis.
