# Architecture du socle

Document de référence commun aux personnes qui codent le back, le front et l’infrastructure. Les règles du jeu sont dans `game-design/`, l’interface dans `DESIGN.md` et `direction-artistique/`, les besoins dans `mvp/01-user-stories.md`.

## Vue d’ensemble

```
Téléphones (navigateur)  ──HTTP──▶  web : Next.js (port 3000)  ◀──HTTP──  Télé (navigateur)
        │                                                                     │
        └──────────── WebSocket (port 2567) ──▶ server : Colyseus ◀───────────┘
                                                   │
                                                   ▼
                                           db : PostgreSQL (5432)
```

- **server** fait autorité : il tient l’état de chaque partie, applique toutes les règles, fait tourner les minuteurs et les bots, enregistre en base.
- **web** affiche : la Télé (plateau Three.js, lobby, classement, scènes) et les téléphones (manette). Aucune règle de jeu côté web.
- Les navigateurs se connectent au serveur de jeu sur `ws://<hôte de la page>:2567`, où `<hôte de la page>` est `window.location.hostname`. Ainsi le même code marche sur `localhost` et sur l’IP locale.

## Dépôt (monorepo npm workspaces)

```
BlinkParty/
  package.json            workspaces : apps/*, packages/*
  tsconfig.base.json
  docker-compose.yml      infrastructure
  scripts/demarrer.sh     détecte l’IP locale, écrit .env, lance docker compose
  .env.example
  packages/shared/        @blink/shared : types et constantes communs (source TypeScript, sans build)
  apps/server/            @blink/server : Colyseus + moteur + Prisma
  apps/web/               @blink/web : Next.js (App Router)
  packages/plateau3d/     @blink/plateau3d : composant <Plateau3D> (React Three Fiber)
  mvp/ game-design/ direction-artistique/ analyses/ catalogue-mini-jeux/   documentation
```

**Propriété des dossiers** (une seule personne écrit dans chaque dossier) :

| Dossier | Responsable |
|---|---|
| `packages/shared/` | back (la version initiale est fournie ; toute modification doit rester compatible et être notée dans `packages/shared/CHANGELOG.md`) |
| `apps/server/` | back |
| `apps/web/` | front |
| `packages/plateau3d/` | plateau 3D (agent agy) : composant React Three Fiber que le front intègre sans le modifier |
| `docker-compose.yml`, `scripts/`, `.env.example`, Dockerfiles éventuels, section « Démarrer » du `README.md` | infrastructure |
| `mvp/`, `package.json` racine, `tsconfig.base.json`, `.gitignore` | coordination |

Personne ne fait de `git commit` ni de `git push` : la coordination s’en charge.

**Dépendances** : elles sont déjà installées à la racine (`npm install` du 18/12). Plusieurs personnes travaillent en même temps dans le même dépôt : n’ajouter une dépendance qu’en cas de vrai besoin, avec `npm install <paquet> -w <espace>`, après avoir vérifié qu’aucun autre `npm install` ne tourne (`pgrep -f "npm install"`), et le signaler dans le compte rendu. Versions de référence : Colyseus 0.18 (`colyseus`, client `@colyseus/sdk`), Next 16, React 19, Three.js 0.187, React Three Fiber 9, drei 10, Prisma 7 (`@prisma/adapter-pg`).

**Images Docker** : `node:22-bookworm-slim` pour `server` et `web` (même glibc que le PC, ce qui permet de réutiliser `node_modules`), le dépôt monté dans `/repo`, exécution avec l’UID et le GID de l’utilisateur pour ne pas créer de fichiers appartenant à root.

## Conventions

- Node 22, TypeScript strict partout, modules ES.
- `@blink/shared` est consommé en source : `exports` pointe vers `src/index.ts`. Côté web, `transpilePackages: ["@blink/shared"]` dans `next.config`. Côté serveur, exécution par `tsx`.
- Noms de code, commentaires et textes d’interface en français (accents conservés, apostrophe typographique ’, espace insécable avant « : », « ? », « ! » dans les textes affichés).
- Scripts npm de chaque application : `dev`, `build`, `lint`, `test` (le serveur), `typecheck`.
- Pas d’API réservée aux contextes sécurisés sans repli : tout tourne en HTTP sur le réseau local. En particulier, ne pas utiliser `crypto.randomUUID()` côté navigateur (absent en HTTP sur certains navigateurs) et prévoir un repli pour l’API Wake Lock.

## Réseau local

- `scripts/demarrer.sh` détecte l’IP locale du PC (`ip route get 1.1.1.1`), l’écrit dans `.env` (`HOST_LAN_IP`) et lance `docker compose up`.
- Les ports `3000` et `2567` sont publiés sur toutes les interfaces ; `5432` seulement sur `127.0.0.1`.
- `web` expose `GET /api/config` qui renvoie `{ urlPublique: "http://<HOST_LAN_IP>:3000", portServeur: 2567 }`. La Télé construit le QR code avec `urlPublique`, même si elle a été ouverte sur `localhost`.
- En développement, Next.js refuse par défaut certaines requêtes venant d’une autre origine : renseigner `allowedDevOrigins` avec `HOST_LAN_IP` dans `next.config`.

## Pages web

| Adresse | Qui | Rôle |
|---|---|---|
| `/` | Télé | crée une partie et redirige vers `/tele/<CODE>` |
| `/tele/<CODE>` | Télé | lobby, plateau, mini-jeux, fin ; rejoint la partie existante après un rechargement |
| `/j` | Joueur | saisie du code (arrivée par l’adresse courte) |
| `/j/<CODE>` | Joueur | profil puis manette ; reprend la place après un rechargement |
| `/api/config` | Télé | adresse publique pour le QR code |

## Protocole temps réel

Salle Colyseus `partie`. Le `roomId` est le code de partie à 4 caractères (alphabet sans ambiguïté défini dans `@blink/shared`).

**Entrer dans la salle**
- Télé : `client.create("partie", { role: "tele" })`, puis `client.joinById(code, { role: "tele" })` après un rechargement.
- Joueur : `client.joinById(code, { role: "joueur", appareilId })`. L’`appareilId` est généré une fois par téléphone et gardé dans `localStorage`. Si cet appareil a déjà une place dans la partie, le serveur la lui rend (reconnexion sans limite de temps pendant la partie). C’est la seule méthode de reconnexion à implémenter côté web ; le jeton de reconnexion de Colyseus est facultatif.

**Messages du serveur** (types exacts dans `@blink/shared`)
- `etat` : instantané complet de l’état public (`EtatPublic`), envoyé à tous à chaque changement, avec un numéro de `version` croissant.
- `prive` : état privé d’un joueur (`EtatPrive` : inventaire, action attendue, Station, dé tiré), envoyé à ce joueur seulement, à chaque changement et à la reconnexion.
- `evenements` : liste d’événements à animer sur la Télé (`Evenement[]`), dans l’ordre ; l’état public reflète déjà le résultat final.
- `miniJeu:vue` : vue produite par le mini-jeu, envoyée à la Télé ou à un téléphone (`{ miniJeuId, vue }`, forme libre propre à chaque mini-jeu).
- `erreur` : `{ code, message }` en français, affichable tel quel.

**Messages des clients**
- `profil` (joueur, lobby) : `{ pseudo, astre, couleur }`.
- `reglages` (Capitaine) : `{ dureeMinutes }`.
- `bot:ajouter`, `bot:retirer` (Capitaine, lobby).
- `lancer`, `rejouer` (Capitaine).
- `action` (joueur) : une `ActionJoueur` (lancer le dé, utiliser un objet, choisir une route, acheter le Blink, acheter à la Station, fermer la Station).
- `miniJeu` (joueur) : `{ message }`, transmis tel quel au mini-jeu en cours.

Le serveur valide tout : un message hors phase ou invalide est ignoré et provoque un `erreur`.

**Horloge** : chaque `etat` porte `maintenantServeur` et, si la phase est minutée, `phaseFinA` (millisecondes). Le web calcule le décalage d’horloge pour afficher les comptes à rebours.

## Moteur (server)

- Une machine à états par partie, phases listées dans `@blink/shared` (`Phase`), dans l’ordre de `game-design/01-boucle-de-tour.md`.
- Trois registres de modules : **cases**, **objets**, **mini-jeux**. Ajouter un module = créer un fichier dans le dossier du registre et le déclarer dans son index, sans toucher au moteur.
- Réglages : copie de `game-design/simulation/reglages.json` dans `apps/server`, chargée au démarrage.
- Plateau : `game-design/plateaux/anneau-navettes.json` copié dans `@blink/shared` (le web en a besoin pour dessiner).
- Hasard : générateur à graine par partie (reproductible dans les tests).
- Bots : joueurs serveur sans connexion, qui agissent après un court délai aléatoire.
- Mini-jeux : contrat de `game-design/08-contrat-mini-jeu.md` ; le moteur applique les récompenses à partir du classement rendu.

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

- server : tests unitaires des règles (cases, objets, conflits de simultanéité, récompenses, fin de partie) et une partie complète jouée uniquement par des bots.
- web : `typecheck`, `lint`, `build` sans erreur.
- bout en bout (après intégration) : une Télé et trois téléphones simulés par Playwright jouent une partie courte.
