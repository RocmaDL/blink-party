# Blink Party

Blink Party est un jeu de soirée sur navigateur, avec une Télé partagée et les téléphones des joueurs comme manettes. Le dépôt contient le socle technique et la documentation de conception du jeu.

## Prérequis

Il faut Node.js 22, npm, Docker avec le plug-in Compose et un réseau Wi-Fi commun aux appareils. Les dépendances npm sont déjà présentes dans le dépôt.

## Démarrer

À la racine du dépôt, lancez `npm run dev` ou `bash scripts/demarrer.sh`. Le script prépare `.env`, démarre la base, le serveur et le site, puis affiche l’adresse locale de la Télé.

Pour jouer, ouvrez cette adresse sur la Télé, puis scannez son QR code avec votre téléphone connecté au même Wi-Fi.

Si le pare-feu bloque la connexion, autorisez les ports TCP 3000 et 2567 sur le PC. Le script signale ufw ou firewalld actif et affiche la commande adaptée à lancer vous-même.

Arrêtez les services avec `bash scripts/arreter.sh`. Pour supprimer aussi la base et les données de partie, utilisez `bash scripts/arreter.sh --tout-effacer`, puis confirmez.

## Tester une partie courte

Définissez `BLINK_TOURS_MAX=4` dans `.env` pour plafonner une partie à quatre tours et atteindre le podium en quelques minutes. Le serveur ignore cette variable si elle est vide ou ne contient pas un entier positif.

## Structure et dépannage

La structure du dépôt est décrite dans [`mvp/02-architecture.md`](mvp/02-architecture.md).

Si un port est déjà pris, arrêtez le service qui l’utilise sur 3000 ou 2567, puis relancez. Si le téléphone n’arrive pas sur la page, vérifiez qu’il est sur le même Wi-Fi que le PC, que l’adresse affichée utilise l’IP locale de ce dernier et que le pare-feu autorise les deux ports.
