# Blink Party

Blink Party est un jeu de soirée sur navigateur, avec une Télé partagée et les téléphones des joueurs comme manettes. Le dépôt contient le socle technique et la documentation de conception du jeu.

## Prérequis

Il faut Node.js 22, npm, Docker avec le plug-in Compose et un réseau Wi-Fi commun aux appareils. Les dépendances npm sont déjà présentes dans le dépôt.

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

## Tester une partie courte

Définissez `BLINK_TOURS_MAX=4` dans `.env` pour plafonner une partie à quatre tours et atteindre le podium en quelques minutes. Le serveur ignore cette variable si elle est vide ou ne contient pas un entier positif.

## Structure et dépannage

La structure du dépôt est décrite dans [`mvp/02-architecture.md`](mvp/02-architecture.md).

Si un port est déjà pris, arrêtez le service qui l’utilise sur 3000 ou 2567, puis relancez. Si le téléphone n’arrive pas sur la page, vérifiez qu’il est sur le même Wi-Fi que le PC, que l’adresse affichée utilise l’IP locale de ce dernier et que le pare-feu autorise les deux ports.
