# Blink Party

Blink Party est un jeu de soirée sur navigateur, avec une Télé partagée et les téléphones des joueurs comme manettes. Le dépôt contient le socle technique et la documentation de conception du jeu.

## Prérequis

Il faut Node.js 22, npm, Docker avec le plug-in Compose et un réseau Wi-Fi commun aux appareils. Les dépendances npm s’installent avec `npm install` à la racine (le mode Docker les installe lui-même dans le service `deps`). Les tests de bout en bout demandent aussi Chromium : `npx playwright install chromium`.

## Démarrer

À la racine du dépôt, lancez `npm run dev` ou `bash scripts/demarrer.sh`. Le script prépare `.env`, démarre la base, le serveur et le site, puis affiche l’adresse locale de la Télé.

Pour jouer, ouvrez cette adresse sur la Télé, puis scannez son QR code avec votre téléphone connecté au même Wi-Fi.

Si le pare-feu bloque la connexion, autorisez les ports TCP 3000 et 2567 sur le PC. Le script signale ufw ou firewalld actif et affiche la commande adaptée à lancer vous-même.

Arrêtez les services avec `bash scripts/arreter.sh`. Pour supprimer aussi la base et les données de partie, utilisez `bash scripts/arreter.sh --tout-effacer`, puis confirmez.

## Le soir du 31 : mode production

Lancez `npm run soiree` (ou `bash scripts/soiree.sh`). Le script détecte l’IP du PC, exporte d’abord le plateau Godot (`npm run plateau:exporter`, qui exige Godot 4.8 dans `~/.local/bin/godot` ou la variable `GODOT` ; le script s’arrête avec un message sinon), construit les images (environ 4 minutes la première fois, bien plus court ensuite grâce au cache : faites-le la veille), démarre la pile et affiche l’adresse de la Télé : `http://<IP>:3000`. Arrêtez avec `bash scripts/soiree.sh --arreter` (la base est conservée) ; `--journaux` suit les journaux.

Différences avec le mode développement :

- l’export web du plateau (`apps/web/public/plateau/`) et les sons (`apps/web/public/son/`) sont embarqués dans l’image du site ; ces fichiers sont ignorés par git, donc absents d’un clone : l’export est refait à chaque `npm run soiree` ;
- le site est compilé (`next build` puis `next start`) : démarrage rapide, pages nettement plus fluides sur le navigateur de la Télé ;
- le serveur de jeu ne surveille plus les fichiers et aucun dépôt n’est monté : le code est figé dans les images ;
- les migrations Prisma sont appliquées au démarrage du serveur ;
- mêmes ports (3000 et 2567), même IP locale et même QR code, et même base (volume `blink-db`) ;
- la page `/apercu` est désactivée ;
- les conteneurs redémarrent seuls (`restart: unless-stopped`).

Le mode développement et le mode production utilisent les mêmes ports : arrêtez l’un (`bash scripts/arreter.sh`) avant de lancer l’autre. Tout changement de code exige de relancer `npm run soiree` pour reconstruire.

Si ça plante :

1. `docker compose -f docker-compose.prod.yml ps` puis `docker compose -f docker-compose.prod.yml logs server web` pour voir l’état et les erreurs ;
2. relancez simplement `bash scripts/soiree.sh` (reconstruit si besoin et redémarre) ;
3. en dernier recours, `bash scripts/soiree.sh --arreter`, puis `bash scripts/demarrer.sh` pour revenir au mode développement ;
4. si les téléphones n’atteignent pas la page, voir le dépannage ci-dessous (Wi-Fi commun, pare-feu sur les ports 3000 et 2567).

### Avant et pendant la soirée

- **Avertissements de test.** `soiree.sh` affiche en grand toute variable de test active dans `.env` ou l’environnement (`BLINK_TOURS_MAX`, `BLINK_MINI_JEU`, `BLINK_MINI_JEUX_EXEMPLES`…) et demande confirmation (`o/N`). `--oui` supprime la question (automatisme) ; hors terminal interactif, sans `--oui`, le script refuse de continuer si une de ces variables est active.
- **IP fixe.** L’IP du PC est attribuée par DHCP : réservez-la sur la box, sinon les téléphones ne retrouveront plus la Télé si elle change. Le script la revérifie à la fin du lancement.
- **Veille.** Dans un terminal, le script reste au premier plan et bloque la mise en veille (`systemd-inhibit`) ; Ctrl+C relâche le blocage sans arrêter la soirée. `--rendre-la-main` désactive ce comportement : réglez alors l’alimentation du PC sur « ne jamais suspendre ».
- **Contrôle réseau.** Après le démarrage, le script appelle `/sante` (port 2567) et le site (port 3000) depuis l’IP du réseau et affiche OK ou ÉCHEC.
- **Export Godot.** Exportez le plateau la veille (`npm run plateau:exporter`). Sans Godot, `soiree.sh` réutilise l’export déjà présent dans `apps/web/public/plateau/` (avec un avertissement).
- **Outil de secours.** Pendant la partie, Claude peut mettre en pause, corriger, débloquer ou revenir en arrière. L’activer avant la soirée : [outils/secours/README.md](outils/secours/README.md).
- **Voix et films.** Refaire une voix ou un film de présentation : [outils/voix/README.md](outils/voix/README.md) et [outils/films/README.md](outils/films/README.md).
- **Sauvegarde.** `npm run sauvegarder` (`scripts/sauvegarder.sh`) écrit un `pg_dump` dans `sauvegardes/AAAA-MM-JJ-HHMM.sql` (dossier ignoré par git). Il est appelé automatiquement avant le lancement de la soirée et avant `arreter.sh --tout-effacer`. Restauration : `docker exec -i <conteneur db> psql -U blink -d blink < sauvegardes/FICHIER.sql`.
- **Internet.** Trois mini-jeux en ont besoin : Balade ministère (vidéos YouTube), Blind test (extraits hébergés par Apple) et Mème pas peur, qui affiche les modèles d’Imgflip depuis leur site, avec un lien. Rien n’est copié dans le dépôt et les droits des images restent à leurs auteurs. Sans Internet, Mème pas peur utilise ses images de secours, du domaine public ou CC0 (`docs/mini-jeux/sources-meme-pas-peur.md`).
- **Base indisponible.** Si PostgreSQL reste injoignable, le serveur démarre quand même avec la persistance en mémoire (avertissement dans les journaux) : la partie se joue, mais rien n’est conservé. Relancez le serveur une fois la base revenue.
- **Exposition réseau.** Le serveur et le site écoutent sur `0.0.0.0` et le serveur répond avec CORS `*`. C’est acceptable uniquement sur un réseau de confiance (Wi-Fi de la maison) : jamais sur un réseau public ni exposé sur Internet.

## Jouer depuis un téléphone

Le son de la télé n’a plus de bouton à l’écran : le Capitaine le coupe ou le rétablit avec l’interrupteur « Son de la télé » (feuille des réglages du lobby, ou menu du bandeau en partie). Le **déblocage** du son reste un geste sur la télé : le navigateur interdit tout son avant un premier appui (clic, touche ou télécommande) sur la page. Pour s’en passer, lancer Chrome de la télé avec `--autoplay-policy=no-user-gesture-required` (contournement non vérifié ici). Au lobby, seule l’heure de fin reste affichée sur la télé (« fin vers … ») ; la durée et l’esprit se lisent sur le téléphone du Capitaine.

Le bandeau du téléphone contient un menu en haut à droite : inviter quelqu’un (dans le lobby), plein écran, changer son profil (dans le lobby) et quitter la partie. Un joueur qui quitte en cours de partie est remplacé par un bot. Dans le lobby, le Capitaine peut retirer un joueur avec la croix, à côté de son pion. Un joueur n’apparaît à bord, sur la télé comme chez les autres, qu’après avoir appuyé sur « Embarquer ».

**Inviter.** Le bouton « Inviter », dans le lobby, ouvre une feuille avec un QR code, l’adresse, le code et les boutons WhatsApp, SMS et « Copier ».

**Plein écran et installation.** L’entrée « Plein écran » du menu ouvre une feuille ; son bouton « Passer en plein écran » le fait, sur Android. On peut aussi ajouter Blink Party à l’écran d’accueil. Les limites, sur l’adresse IP locale en HTTP :
- Android : « Ajouter à l’écran d’accueil » crée un raccourci, sans l’invite d’installation de Chrome ni mode hors ligne. Le plein écran s’arrête si la page est rechargée en entier.
- iPhone : aucun plein écran dans Safari. Seul l’ajout à l’écran d’accueil donne tout l’écran (Partager, puis « Sur l’écran d’accueil »).
- Dans le navigateur intégré d’une autre application (lecteur de QR code, messagerie), ni l’un ni l’autre ne marche : ouvrez d’abord la page dans le navigateur.

**Navigateurs.** Téléphones et tablettes : Safari 15.4 ou plus récent (iPhone, iPad), Chrome, Edge ou Firefox 100 ou plus récent. Safari a trois règles à lui, et le code les suit :
- il ne lit les sons Ogg que depuis la version 18.4 : chaque son a une copie MP3, et la page choisit seule (`apps/web/src/lib/fichier-son.ts`) ;
- il n’autorise le son que lecteur par lecteur, pendant un appui : la télé garde les mêmes lecteurs toute la partie (`apps/web/src/lib/platines.ts`). Ne pas créer de `new Audio()` ni de `<video>` avec du son ailleurs ;
- il ne compte pas un doigt qui se pose comme un appui : passer par `apps/web/src/lib/gestes.ts`.

`outils/safari/banc.py` ouvre les écrans de `/apercu` dans WebKitGTK, le moteur de Safari sous Linux, et note les erreurs et les débordements. Il ne remplace pas un vrai iPhone pour le son, le clavier et le plein écran.

**Fixez l’IP du PC sur la box** (réservation d’adresse, ou bail DHCP fixe). Si l’adresse change, le raccourci installé sur un téléphone ne retrouve plus la télé.

**Chargement de la télé.** À l’ouverture, la télé affiche un écran de chargement où huit pions se réveillent un à un, puis le lobby apparaît quand le plateau Godot est prêt. Si le plateau ne répond pas au bout d’environ 25 s, le lobby s’affiche quand même avec un affichage de secours.

## Tester une partie courte

Définissez `BLINK_TOURS_MAX=4` dans `.env` pour plafonner une partie à quatre tours. Comptez tout de même une bonne demi-heure à quatre joueurs. Le plateau s’ouvre alors beaucoup plus vite que dans une vraie partie. Le serveur ignore cette variable si elle est vide ou ne contient pas un entier positif.

## Structure et dépannage

La structure du dépôt est décrite dans [`mvp/02-architecture.md`](mvp/02-architecture.md).

Si un port est déjà pris, arrêtez le service qui l’utilise sur 3000 ou 2567, puis relancez. Si le téléphone n’arrive pas sur la page, vérifiez qu’il est sur le même Wi-Fi que le PC, que l’adresse affichée utilise l’IP locale de ce dernier et que le pare-feu autorise les deux ports.
