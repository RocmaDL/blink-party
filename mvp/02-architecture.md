# Architecture du socle

Document de référence commun aux personnes qui codent le back, le front et l’infrastructure. Les règles du jeu sont dans `game-design/`, l’interface dans `DESIGN.md` et `direction-artistique/`, les besoins dans `mvp/01-user-stories.md`.

## Vue d’ensemble

```
Téléphones (navigateur) ──WebSocket──┐
                                     ▼
                              server : Colyseus ◀────WebSocket──── Page Télé Next.js
                                     │                               │
                                     ▼                         postMessage
                              db : PostgreSQL                         │
                                                        iframe Godot : plateau
```

- **server** fait autorité : il tient l’état de chaque partie, applique toutes les règles, fait tourner les minuteurs et les bots, enregistre en base.
- **web** affiche : la page Télé Next.js, les téléphones et les écrans hors plateau. La page Télé conserve l’unique connexion Colyseus et relaie l’état et les événements à l’iframe Godot. Aucune règle de jeu côté web ni dans Godot.
- **plateau Godot** affiche et anime le plateau ; il ne se connecte ni au serveur ni directement aux téléphones.
- En plateau, l’iframe reste montée et est masquée hors des phases de plateau. Le lobby, les mini-jeux, les récompenses, les Blinks filants et le podium restent dans Next.js.
- Les navigateurs se connectent au serveur de jeu sur `ws://<hôte de la page>:2567`, où `<hôte de la page>` est `window.location.hostname`. Ainsi le même code marche sur `localhost` et sur l’IP locale.

## Dépôt (monorepo npm workspaces)

```
BlinkParty/
  package.json            workspaces : apps/*, packages/*
  tsconfig.base.json
  docker-compose.yml      infrastructure
  scripts/demarrer.sh     détecte l’IP locale, écrit .env, lance docker compose
  .env.example
  packages/shared/        @blink/shared : types et constantes communs (source TypeScript, sans build)
  apps/server/            @blink/server : Colyseus + moteur + Prisma
  apps/web/               @blink/web : Next.js (App Router)
  apps/plateau-godot/     projet Godot 4.8 (plateau et client du pont)
  mvp/ game-design/ direction-artistique/ analyses/ catalogue-mini-jeux/   documentation
```

**Propriété des dossiers** (une seule personne écrit dans chaque dossier) :

| Dossier | Responsable |
|---|---|
| `packages/shared/` | back (la version initiale est fournie ; toute modification doit rester compatible et être notée dans `packages/shared/CHANGELOG.md`) |
| `apps/server/` | back |
| `apps/web/` | front |
| `apps/plateau-godot/` | plateau Godot : scènes, scripts, ressources et export web |
| `docker-compose.yml`, `scripts/`, `.env.example`, Dockerfiles éventuels, section « Démarrer » du `README.md` | infrastructure |
| `mvp/`, `package.json` racine, `tsconfig.base.json`, `.gitignore` | coordination |

Personne ne fait de `git commit` ni de `git push` : la coordination s’en charge.

**Dépendances** : elles sont déjà installées à la racine (`npm install` du 18/12). Plusieurs personnes travaillent en même temps dans le même dépôt : n’ajouter une dépendance qu’en cas de vrai besoin, avec `npm install <paquet> -w <espace>`, après avoir vérifié qu’aucun autre `npm install` ne tourne (`pgrep -f "npm install"`), et le signaler dans le compte rendu. Versions de référence : Colyseus 0.18 (`colyseus`, client `@colyseus/sdk`), Next 16, React 19, Godot 4.8, Prisma 7 (`@prisma/adapter-pg`).

**Images Docker** : `node:22-bookworm-slim` pour `server` et `web` (même glibc que le PC, ce qui permet de réutiliser `node_modules`), le dépôt monté dans `/repo`, exécution avec l’UID et le GID de l’utilisateur pour ne pas créer de fichiers appartenant à root.

## Conventions

- Node 22, TypeScript strict partout, modules ES.
- `@blink/shared` est consommé en source : `exports` pointe vers `src/index.ts`. Côté web, `transpilePackages: ["@blink/shared"]` dans `next.config`. Côté serveur, exécution par `tsx`.
- Noms de code, commentaires et textes d’interface en français (accents conservés, apostrophe typographique ’, espace insécable avant « : », « ? », « ! » dans les textes affichés).
- Scripts npm de chaque application : `dev`, `build`, `lint`, `test` (le serveur), `typecheck`.
- Pas d’API réservée aux contextes sécurisés sans repli : tout tourne en HTTP sur le réseau local. En particulier, ne pas utiliser `crypto.randomUUID()` côté navigateur (absent en HTTP sur certains navigateurs) et prévoir un repli pour l’API Wake Lock.

## Réseau local

- `scripts/demarrer.sh` détecte l’IP locale du PC (`ip route get 1.1.1.1`), l’écrit dans `.env` (`HOST_LAN_IP`) et lance `docker compose up`.
- Les ports `3000` et `2567` sont publiés sur toutes les interfaces ; `5432` seulement sur `127.0.0.1`.
- `web` expose `GET /api/config` qui renvoie `{ urlPublique: "http://<HOST_LAN_IP>:3000", portServeur: 2567 }`. La Télé construit le QR code avec `urlPublique`, même si elle a été ouverte sur `localhost`.
- En développement, Next.js refuse par défaut certaines requêtes venant d’une autre origine : renseigner `allowedDevOrigins` avec `HOST_LAN_IP` dans `next.config`.

## Pages web

| Adresse | Qui | Rôle |
|---|---|---|
| `/` | Télé | crée une partie et redirige vers `/tele/<CODE>` |
| `/tele/<CODE>` | Télé | lobby, iframe Godot pendant le plateau, écrans Next.js hors plateau ; rejoint la partie après un rechargement |
| `/j` | Joueur | saisie du code (arrivée par l’adresse courte) |
| `/j/<CODE>` | Joueur | profil puis manette ; reprend la place après un rechargement |
| `/api/config` | Télé | adresse publique pour le QR code |

## Protocole temps réel

Salle Colyseus `partie`. Le `roomId` est le code de partie à 4 caractères (alphabet sans ambiguïté défini dans `@blink/shared`).

**Phases du tour par tour** (`Phase`) : `lobby`, `ordre_passage`, `annonce_tour`, `tour_joueur`, `transition_mini_jeu`, `mini_jeu`, `recompenses`, `bonus_fin`, `podium`. `tour_joueur` porte une étape `EtapeTourJoueur` : `annonce`, `choix`, `de`, `deplacement`, `route`, `blink`, `station`, `case` ou `fin`. L’ordre obtenu au dé au début de la partie reste fixe.

**Entrer dans la salle**
- Télé : `client.create("partie", { role: "tele" })`, puis `client.joinById(code, { role: "tele" })` après un rechargement.
- Joueur : `client.joinById(code, { role: "joueur", appareilId })`. L’`appareilId` est généré une fois par téléphone et gardé dans `localStorage`. Si cet appareil a déjà une place dans la partie, le serveur la lui rend (reconnexion sans limite de temps pendant la partie). C’est la seule méthode de reconnexion à implémenter côté web ; le jeton de reconnexion de Colyseus est facultatif.

**Messages du serveur** (types exacts dans `@blink/shared`)
- `etat` : instantané complet de l’état public (`EtatPublic`), envoyé à tous à chaque changement, avec un numéro de `version` croissant. Il comprend notamment `ordre`, `joueurActifId`, `etape` et `pasRestants`.
- `prive` : état privé d’un joueur (`EtatPrive` : inventaire, action attendue, Station, dé tiré), envoyé à ce joueur seulement, à chaque changement et à la reconnexion.
- `evenements` : liste ordonnée d’événements à animer sur la Télé (`Evenement[]`) ; l’état public reflète déjà le résultat final. Les événements du tour par tour incluent `ordre_passage`, `tour_joueur`, `de`, `pas`, `deplacement` (déplacements forcés), `pieces`, `blink_achete`, `blink_vole`, `blink_deplace`, `objet_utilise`, `objet_gagne`, `chaos`, `rattrapage`, `scene` et `message`.
- `miniJeu:vue` : vue produite par le mini-jeu, envoyée à la Télé ou à un téléphone (`{ miniJeuId, vue }`, forme libre propre à chaque mini-jeu).
- `erreur` : `{ code, message }` en français, affichable tel quel.

Pendant `ordre_passage`, l’action attendue est `de_ordre` et le joueur lance avec `lancer_de`. Pendant son tour, le joueur actif reçoit `mon_tour` (objets utilisables, indication si le dé est déjà lancé) ; les autres reçoivent `attente`. Les autres actions attendues comprennent `route` (choix de la prochaine case), `blink`, `station`, `cible`, `objet_gratuit` et `mini_jeu`. Les actions du tour sont envoyées dans `action` : `lancer_de`, `utiliser_objet`, `choisir_route`, `acheter_blink`, actions de Station et choix de récompense.

**Messages des clients**
- `profil` (joueur, lobby) : `{ pseudo, astre, couleur }`.
- `reglages` (Capitaine) : `{ dureeMinutes?, preset? }` ; au moins l’un des deux doit être fourni. Les préréglages sont `fete` et `competition`.
- `bot:ajouter`, `bot:retirer` (Capitaine, lobby).
- `lancer`, `rejouer` (Capitaine).
- `action` (joueur) : une `ActionJoueur` (lancer le dé, utiliser un objet, choisir une route, acheter le Blink, acheter à la Station, fermer la Station).
- `miniJeu` (joueur) : `{ message }`, transmis tel quel au mini-jeu en cours.
- `tele:fini` (Télé seulement) : `{ ids: string[] }`, acquittement des événements que Godot a fini de jouer. La page Next relaye le message au serveur ; il n’est pas envoyé par l’iframe directement.

Le serveur valide tout : un message hors phase ou invalide est ignoré et provoque un `erreur`.

**Horloge** : chaque `etat` porte `maintenantServeur` et, si la phase est minutée, `phaseFinA` (millisecondes). Le web calcule le décalage d’horloge pour afficher les comptes à rebours.

## Pont entre Next.js et Godot

L’iframe est chargée une fois au lobby. Pendant les phases de plateau, Next lui envoie les données reçues du serveur ; lorsqu’elle est masquée, elle reste montée et reprend avec l’état courant à son retour.

Messages `postMessage` versionnés, sous la forme `{ type, version: 1, donnees }` :

| Sens | Types | Données |
|---|---|---|
| Next.js → Godot | `config` | chemins et qualité graphique (`haute` ou `basse`) |
| Next.js → Godot | `etat` | état public courant (`EtatPublic`) |
| Next.js → Godot | `evenements` | lot ordonné d’événements serveur (`Evenement[]`) |
| Godot → Next.js | `pret` | moteur et plateau prêts |
| Godot → Next.js | `fini` | `{ ids: string[] }`, tous les événements du lot ont été joués |
| Godot → Next.js | `erreur` | erreur du client plateau |

Godot acquitte chaque lot en entier après lecture ; les types d’événements inconnus sont acquittés sans animation. Next relaie chaque `fini` au serveur sous la forme `tele:fini { ids }`. Pour une étape avec des événements, le serveur attend l’acquittement des identifiants attendus ; son délai de secours est la durée prévue de l’étape plus 3 secondes. Sans télé connectée, ou sans événement à montrer, il attend seulement la durée prévue. La table partagée `RYTHME` (`packages/shared/src/rythme.json`) définit les durées des animations et des étapes.

## Projet Godot et export

Le projet se trouve dans `apps/plateau-godot/`, utilise Godot 4.8 et GDScript, et cible le rendu Compatibility (WebGL 2). L’export web est sans threads (« nothreads »), car le réseau local en HTTP ne fournit pas COOP/COEP. Les fichiers exportés sont générés vers `apps/web/public/plateau/` par `npm run plateau:exporter` ; ils ne sont pas versionnés et sont produits avant le build de l’image web en production.

## Moteur (server)

- Une machine à états par partie, phases listées dans `@blink/shared` (`Phase`), dans l’ordre de `game-design/01-boucle-de-tour.md`.
- Trois registres de modules : **cases**, **objets**, **mini-jeux**. Ajouter un module = créer un fichier dans le dossier du registre et le déclarer dans son index, sans toucher au moteur.
- Réglages : copie de `game-design/simulation/reglages.json` dans `apps/server`, chargée au démarrage.
- Plateau : `packages/shared/src/plateaux/potager-saturne.json` décrit les 78 cases, la place de départ et leurs liens ; le serveur s’en sert pour les règles et Godot pour placer les cases.
- Hasard : générateur à graine par partie (reproductible dans les tests).
- Bots : joueurs serveur sans connexion, qui agissent après un court délai aléatoire.
- Mini-jeux : contrat de `game-design/08-contrat-mini-jeu.md` ; le moteur applique les récompenses à partir du classement rendu.

## Base de données (Prisma)

| Table | Contenu |
|---|---|
| `Appareil` | `id` (= appareilId), pseudo, astre et couleur préférés, dates |
| `Partie` | `id`, `code`, statut (`lobby`, `en_cours`, `terminee`, `abandonnee`), réglages, tours, dates |
| `Participation` | partie, appareil (ou bot), pseudo, astre, couleur, rang final, Blinks, pièces, statistiques |
| `Instantane` | partie, version, phase, état complet du moteur en JSON (reprise après redémarrage) |
| `Evenement` | partie, tour, type, contenu JSON (journal, utile au débogage) |

Migrations Prisma appliquées automatiquement au démarrage du conteneur `server`.

## Mini-jeu côté web

Chaque mini-jeu a un dossier `apps/web/src/mini-jeux/<id>/` avec deux composants, `Tele` et `Telephone`, qui reçoivent la dernière `vue` et une fonction `envoyer(message)`. Un registre (`apps/web/src/mini-jeux/index.ts`) associe l’`id` du mini-jeu à ses composants. Le mini-jeu de démonstration « Compte juste » sert de modèle.

## Tests et vérification

- server : tests unitaires des règles (ordre de passage, étapes de tour, objets, Blink, Station, joueur absent, récompenses, fin de partie) et une partie complète jouée uniquement par des bots.
- web : `typecheck`, `lint`, `build` sans erreur.
- bout en bout (après intégration) : une Télé et trois téléphones simulés par Playwright jouent une partie courte.
