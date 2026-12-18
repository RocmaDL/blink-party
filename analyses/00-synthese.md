# Synthèse comparative : huit party games analysés pour Blink Party

Synthèse rédigée le 2026-12-18 à partir des huit dossiers de ce répertoire. Chaque chiffre vient d’un dossier, qui donne sa source ; les estimations restent marquées comme telles. Les cibles de la partie 5 sont des propositions de conception à valider en test, pas des données.

## Sommaire

1. [Les huit jeux sur une page](#1-les-huit-jeux-sur-une-page)
2. [Huit constats communs](#2-huit-constats-communs)
3. [Ce que chaque famille de jeux fait le mieux](#3-ce-que-chaque-famille-de-jeux-fait-le-mieux)
4. [La place libre pour Blink Party](#4-la-place-libre-pour-blink-party)
5. [Principes de design et cibles chiffrées](#5-principes-de-design-et-cibles-chiffrées)
6. [Six décisions à trancher](#6-six-décisions-à-trancher)
7. [Ce qui reste à vérifier](#7-ce-qui-reste-à-vérifier)
8. [Les dossiers](#8-les-dossiers)

## 1. Les huit jeux sur une page

| Jeu | Format | Manette | Joueurs | Contenu | Durée d’un mini-jeu | Durée d’une partie | Modèle | Repère de succès |
|---|---|---|---|---|---|---|---|---|
| Pummel Party (2018) | Plateau, PC puis consoles | Manette, clavier | 1 à 8 | 54 mini-jeux, 8 plateaux | ≈ 56 s de jeu (estimation), cycle de 86 s (mesure) | ≈ 1 h 40 à 4, ≈ 2 h 45 à 8 (25 tours) | Premium, 14,99 $ | 88,9 % d’avis Steam positifs sur 46 511 ; pic de 20 334 joueurs simultanés |
| Super Mario Party Jamboree (2024) | Plateau, Switch | Joy-Con | 1 à 4 en local, 20 en ligne | 132 mini-jeux (112 + 20 sur Switch 2), 7 plateaux | ≈ 43 s de jeu, ≈ 1 min 40 tout compris (estimations) | ≈ 90 min pour 10 tours | Premium, 59,99 $ | 12,01 M d’unités au 30/09/2026 ; Metacritic 82 |
| Everybody 1-2-Switch! (2023) | Tournoi d’équipes sans plateau, Switch | Joy-Con ou téléphone (QR code) | 2 à 8, ou 2 à 100 avec téléphones | 17 mini-jeux, plus de 40 variantes | 1 à 2 min de jeu (estimation), cycle de 3 min 58 s (mesure) | 20, 40 ou 60 min annoncées ; ≈ 40 min constatées pour 20 | Premium, 29,99 $ | Metacritic 54 ; 3 320 boîtes au Japon en première semaine |
| Jackbox (depuis 2014) | Écran partagé, packs de jeux | Téléphone, navigateur, code de 4 lettres | Selon le jeu, public jusqu’à 10 000 annoncés | 70 jeux (12 packs, Naughty Pack, 7 jeux seuls) | Non pertinent : un jeu dure 15 min (médiane annoncée) | 20 à 25 min par jeu avec le temps hors jeu ; 1 h à 1 h 15 pour 3 jeux (estimations) | Premium, 29,99 $ le pack | 200 M de joueurs revendiqués en 2020 ; OpenCritic 68 à 80 |
| Plato (2016) | Messagerie mobile avec jeux | Écran tactile | 2 pour la plupart des jeux, jusqu’à 16 | 58 jeux | Partie médiane de 6,3 min (estimation), 2 à 5 min pour les plus joués | Sessions libres | Gratuit, cosmétiques, sans publicité depuis 2021 | Plus de 150 M de téléchargements, plus d’un million de joueurs par jour |
| JKLM.fun | Navigateur, sans compte | Clavier | BombParty 2 à 16, PopSauce 2 à 100 | 2 jeux et un sélecteur par vote | BombParty 6 à 10 min (estimation) | Non trouvé | Dons | 306 salons et 698 joueurs au relevé du 18/12/2026 |
| skribbl.io (2017) | Navigateur, sans compte | Souris, clavier | 2 à 20 | 1 jeu, 3 modes de mot | Tour de dessin de 15 à 240 s | ≈ 23 à 28 min (estimation) | Publicité | 7 à 9 M de visites par mois (estimation Semrush) |
| K-Games (2020) | Navigateur, Kameto Corp | Clavier, souris, voix | Non trouvé, sauf L’infiltré (4 à 8) | 5 jeux de parole, déduction et culture | Non trouvé | Non trouvé | Page Premium au contenu non trouvé | Aucune donnée d’audience trouvée |

## 2. Huit constats communs

### 2.1 Le temps de jeu est minoritaire partout où on l’a mesuré

| Jeu | Part du temps où les joueurs jouent vraiment |
|---|---|
| Jamboree | Le mini-jeu occupe ≈ 20 % d’un tour d’environ 9 minutes ; le reste est un plateau où trois joueurs sur quatre attendent |
| Pummel Party | Le mini-jeu occupe 23 à 38 % d’un tour |
| Everybody 1-2-Switch! | 25 à 50 % du cycle d’un mini-jeu ; les explications durent souvent plus que l’épreuve |
| Plato | Temps hors jeu non mesuré (hypothèse de 10 à 35 %) ; l’éditeur reconnaît des parties lentes à démarrer et souvent annulées |

Le premier adversaire de Blink Party est donc le temps mort, avant la quantité de contenu. La critique principale de Jamboree, le jeu le mieux noté par la presse parmi les huit, porte sur ce point.

### 2.2 Les formats courts sont ceux qu’on rejoue

Les jeux les plus joués de Plato durent 2 à 5 minutes. Jackbox annonce 15 minutes pour plus de la moitié de son catalogue (38 jeux sur 70). À l’inverse, les formats longs sont la première critique de Jamboree (90 minutes au minimum), de Pummel Party (25 tours par défaut) et de skribbl.io (environ 30 minutes avec les réglages courants).

### 2.3 Rejoindre sans installer est devenu la norme

Jackbox et JKLM.fun utilisent un code de 4 lettres, skribbl.io un lien, K-Games un simple pseudo, Everybody 1-2-Switch! un QR code, Plato un lien jouable dans le navigateur pour Ocho. La difficulté s’est déplacée vers la connexion elle-même : dans une vidéo de démonstration d’Everybody 1-2-Switch!, connecter deux téléphones prend 4 min 53 s. Nintendo documente des profils perdus quand le QR code s’ouvre dans un navigateur intégré, et Digital Trends cite des téléphones qui se mettent en veille en pleine épreuve.

### 2.4 Presque personne ne garde la mémoire du groupe

Jackbox, JKLM.fun, skribbl.io et Everybody 1-2-Switch! n’ont aucune progression d’une soirée à l’autre. Plato est le seul à retenir ses joueurs, et il le fait par le lien social (groupes, conversations, parties au tour par tour) plutôt que par la progression.

### 2.5 Le téléphone est sous-utilisé

D’après les fiches relues, Jackbox se sert surtout du texte, du dessin et du vote. Dans Everybody 1-2-Switch!, les épreuves les mieux reçues sont celles qui n’existent que grâce au téléphone : Photo couleur (photographier un objet de la couleur demandée) et Enchères (valeur cachée sur l’écran privé). Les moins bien reçues reprennent des jeux de cour (chaises musicales, 1-2-3 statue) que la presse juge meilleurs en vrai.

### 2.6 L’accessibilité manque dans les huit jeux

Pummel Party n’a pas de mode daltonien, Jamboree aucune option avancée documentée, Plato aucune fonction déclarée, Jackbox ne prévoit rien pour un joueur qui ne peut pas écrire d’après les sources lues, skribbl.io exclut de fait ceux qui ne peuvent pas dessiner, JKLM.fun n’a ni réglage de contraste ni taille de texte.

### 2.7 Un lancement maigre se paie

Pummel Party est sorti avec 14 mini-jeux, 2 plateaux, 4 joueurs et en anglais seul : 267 joueurs simultanés au plus le premier mois, et des remboursements de joueurs qui avaient « tout vu en une heure ». Le Naughty Pack de Jackbox, avec trois jeux, est le pack le moins bien noté (OpenCritic 68). Everybody 1-2-Switch! est critiqué pour ses 17 jeux, dont sept reprennent des jeux de cour.

### 2.8 Le stream fait vendre, mais aucun jeu ne le sert vraiment

Le succès de Pummel Party vient des joueurs et des créateurs vidéo (pic de 185 707 spectateurs sur Twitch), sans aucune fonction dédiée. K-Games et JKLM.fun sont pensés pour le stream mais n’ont pas de mode spectateur. Parmi les huit, seul Jackbox a construit un vrai rôle pour le public (vote) et des outils pour streamers (code masqué, filtres, modération).

## 3. Ce que chaque famille de jeux fait le mieux

| Famille | Ce qu’elle réussit | Ce qu’elle rate |
|---|---|---|
| Plateau (Pummel Party, Jamboree) | Un arc dramatique : retournements, vols d’étoiles ou de clés, rattrapage, finale. Des mini-jeux courts et lisibles. Des plateaux à mécanique forte | Parties de 90 minutes et plus, attente pendant le tour des autres, console ou PC obligatoire |
| Écran partagé et téléphones (Jackbox, Everybody 1-2-Switch!) | Tout le monde joue avec son téléphone, sans manette ; public et grands groupes | Écran partagé et achat obligatoires ; rythme lent (Everybody 1-2-Switch!) ; écriture partout (Jackbox) ; pas de mémoire |
| Mobile social (Plato) | Parties courtes, un geste par jeu, groupe persistant, multiplateforme, monétisation sans publicité | Jeux isolés sans arc de soirée, surtout à 2 joueurs, ouverture aux inconnus mal maîtrisée (harcèlement, triche) |
| Navigateur (JKLM.fun, skribbl.io, K-Games) | Entrée en deux clics, aucun compte, salons publics, capacité de 16 à 100 joueurs | Un seul jeu ou presque, clavier et souris, pas de progression, modération faible, durées jamais affichées |

## 4. La place libre pour Blink Party

Aucun des huit jeux ne propose à la fois :

1. une **soirée de 20 à 30 minutes** dans la même pièce ;
2. avec les **téléphones comme manettes**, rejoints par QR code ou code court, **sans installation** pour les invités ;
3. des **mini-jeux simultanés et courts** (moins d’une minute de jeu chacun), où personne n’attend son tour ;
4. une **structure de soirée** qui donne l’arc dramatique d’un plateau (score cumulé, retournements, finale) sans ses temps morts ;
5. une **mémoire du groupe** d’une soirée à l’autre ;
6. le **français natif** et une **accessibilité** pensée dès le départ.

Chaque concurrent n’en couvre qu’une partie :

| Concurrent | Points couverts | Ce qui manque |
|---|---|---|
| Jackbox | 1 et 2 | Écran partagé obligatoire, parties de 15 minutes, pas de mémoire du groupe |
| Everybody 1-2-Switch! | 1, 2 et en partie 4 | Switch obligatoire, rythme lent, faible sous 4 joueurs |
| Plato | 5 et en partie 3 (parties de 2 à 5 minutes pour les jeux les plus joués) | Jeu à distance, surtout à deux, jeux isolés sans structure de soirée |
| Pummel Party, Jamboree | 4 | Parties de 90 minutes et plus, console ou PC, attente pendant le tour des autres |
| JKLM.fun, skribbl.io, K-Games | 2 (entrée sans installation) | Un seul jeu ou presque, clavier et souris, pas de mémoire du groupe |

La combinaison complète n’existe pas dans le corpus étudié.

## 5. Principes de design et cibles chiffrées

### 5.1 Huit principes

| # | Principe | Appuis dans les dossiers |
|---|---|---|
| P1 | **Personne n’attend.** Actions simultanées par défaut ; un joueur inactif a toujours quelque chose à faire (pari, vote, petite perturbation envoyée depuis son téléphone) | Jamboree (temps passif), Pummel Party (phase plateau), Everybody 1-2-Switch! (38 spectateurs dans un duel à 40), Plato (jeux simultanés les plus courts) |
| P2 | **Le jeu d’abord.** Règle en une phrase, démonstration de 10 s au plus pour un mini-jeu nouveau, simple rappel pour un mini-jeu déjà joué, entraînement seulement à la demande | Everybody 1-2-Switch! (explications répétées), Pummel Party (règles confuses, pas de tutoriel), Jamboree (test de lisibilité « 5 secondes ») |
| P3 | **Entrer en moins de 30 secondes.** QR code et code court affichés en permanence, navigateur, pas de compte, reprise de place automatique après une veille ou une coupure, maintien de l’écran allumé, alerte si la page s’ouvre dans un navigateur intégré | Everybody 1-2-Switch! (incidents documentés par Nintendo), Jackbox, JKLM.fun, Plato |
| P4 | **Le téléphone apporte quelque chose.** Chaque mini-jeu utilise au moins une capacité que la télévision seule n’a pas : information secrète, caméra, saisie, vote, position dans la pièce | Everybody 1-2-Switch! (Photo couleur, Enchères), Jackbox (écran privé) |
| P5 | **Une soirée qui a un arc.** Score cumulé, retournements visibles, rattrapage annoncé et plafonné (l’équipe en retard choisit l’épreuve suivante), finale ; bonus de fin annoncés dès le départ | Jamboree (rattrapage, camarades), Pummel Party (récompenses de fin), Everybody 1-2-Switch! (choix par l’équipe perdante) |
| P6 | **Le groupe a une mémoire.** Groupe persistant avec historique et scores cumulés, défis asynchrones entre deux soirées, profil léger sans compte obligatoire | Plato (rétention par le groupe), JKLM.fun et skribbl.io (absence de profil) |
| P7 | **Lisible et accessible dès le prototype.** Couleur, forme et nom pour chaque joueur ; mode daltonien ; jouable sans son ; alternative pour qui ne peut pas écrire ; mode assis ; minuteurs allongés | Les huit dossiers (manque commun) |
| P8 | **Sûr par défaut.** Jeu entre amis par défaut, filtre des pseudos et des contenus, code masquable en stream, blocage appliqué partout, aucune mesure de sécurité payante | Plato (inconnus et mineurs), skribbl.io et JKLM.fun (modération faible), Jackbox (outils pour streamers) |

### 5.2 Cibles chiffrées proposées

Les analystes ont proposé des fourchettes différentes selon leur jeu ; le tableau retient un arbitrage, à confirmer en test.

| Indicateur | Repères observés | Cible proposée |
|---|---|---|
| Jeu effectif par mini-jeu | Jamboree ≈ 43 s, Pummel Party ≈ 56 s, Everybody 1-2-Switch! 1 à 2 min (estimations) | 45 à 60 s |
| Temps hors jeu par mini-jeu (explication, compte à rebours, résultats) | Pummel Party 25 à 35 s, Jamboree 35 à 80 s (estimations) | 25 s au plus ; rien pour un mini-jeu déjà connu |
| Part du jeu effectif dans le cycle | ≈ 20 % du tour (Jamboree), 25 à 50 % du cycle (Everybody 1-2-Switch!) | Au moins 60 % |
| Plus longue séquence hors finale | 2 à 5 min (face-à-face de Jamboree) | 90 s |
| Durée d’une soirée par défaut | 90 min (Jamboree), 1 h 40 à 2 h 45 (Pummel Party), 15 min par jeu (Jackbox) | 20 à 30 min, préréglages de 10, 20 et 40 min, durée annoncée tenue à 10 % près |
| Temps pour rejoindre | 4 min 53 s pour deux téléphones (vidéo Everybody 1-2-Switch!) | Moins de 30 s par invité ; première manche lancée en moins de 2 min à 4 joueurs |
| Effectif | Everybody 1-2-Switch! faible sous 4 joueurs ; Plato surtout à 2 | Cœur de 3 à 8 joueurs, jouable à 2, testé à 16 ; public au-delà |
| Mini-jeux au lancement | 14 chez Pummel Party (sanctionné), 17 chez Everybody 1-2-Switch! (critiqué), 53 en rotation chez Jamboree | Au moins 30, tous accessibles dès la première soirée |

## 6. Six décisions à trancher

Les dossiers ne permettent pas de choisir seuls ; ce sont des choix de produit.

1. **L’écran partagé : obligatoire, facultatif ou absent ?** Jackbox et Everybody 1-2-Switch! en dépendent ; Plato s’en passe. Un écran facultatif garde le confort de la télévision sans en faire une condition, mais impose de concevoir chaque mini-jeu pour les deux cas.
2. **Même pièce seulement, ou aussi à distance ?** Everybody 1-2-Switch! impose la même pièce, Plato vise la distance, Jackbox a ajouté la distance tardivement. Un mode à distance limité aux épreuves qui tolèrent le décalage est la piste proposée par l’analyste d’Everybody 1-2-Switch!.
3. **Un plateau ou une structure légère ?** Le plateau donne l’arc dramatique (Jamboree, Pummel Party) mais coûte du temps ; une structure légère (score de soirée, cartes à jouer, finale) tient dans 20 à 30 minutes.
4. **Le ton : familial ou « détruit les amitiés » ?** Jamboree et Everybody 1-2-Switch! sont classés PEGI 3 ; Pummel Party est classé M aux États-Unis et PEGI 12 en Europe, avec une violence cartoon sanglante assumée. Le choix fixe le public, la direction artistique et la classification.
5. **Le modèle économique.** Premium (Pummel Party à 14,99 $, packs Jackbox à 29,99 $), gratuit avec cosmétiques et sans publicité (Plato), ou dons (JKLM.fun). Un jeu joué dans le navigateur par des invités pousse vers un modèle où seul l’hôte paie, ou vers le gratuit.
6. **La plateforme de départ.** Navigateur et application web pour tous, application mobile pour l’hôte, ou version console et PC pour l’écran partagé. Ce choix conditionne l’entrée sans installation, qui est le point commun des concurrents qui réussissent sur téléphone.

## 7. Ce qui reste à vérifier

- **Les durées sont surtout des estimations.** Seuls le cycle d’un mini-jeu et la partie à 8 de Pummel Party (vidéos), le cycle d’Everybody 1-2-Switch! (16 segments vidéo), la durée de 90 minutes affichée par Jamboree et les durées annoncées par Jackbox reposent sur des mesures ou des chiffres publiés. Chaque dossier propose un protocole de chronométrage ; une séance de jeu chronométrée sur Jamboree, Pummel Party, Everybody 1-2-Switch! et deux jeux Jackbox remplacerait les estimations par des mesures.
- **L’architecture de jackbox.tv n’est pas documentée** (protocole, latence, reconnexion, départ d’un joueur), alors que c’est la référence technique la plus proche de Blink Party. À étudier par des essais en situation.
- **K-Games est le dossier le plus incomplet** : nombre de joueurs, réglages, durées et offre Premium manquent. Les écrans de création de partie du site n’ont pas été explorés.
- **Plusieurs sources étaient inaccessibles** (archives du web, Reddit, wiki Fandom, aide officielle de Jackbox, IGN, Eurogamer). Le fichier `sources.md` de chaque dossier précise ce qui a été obtenu autrement.
- **Aucun analyste n’a joué.** Les fichiers sur l’interface, la direction artistique et l’audio reposent sur la presse et les pages officielles.

## 8. Les dossiers

| Dossier | Taille | Point fort du dossier |
|---|---|---|
| [Pummel Party](pummel-party/README.md) | 26 fichiers | 54 fiches de mini-jeux, chronologie des mises à jour, cibles chiffrées |
| [Super Mario Party Jamboree](super-mario-party-jamboree/README.md) | 31 fichiers | 132 fiches, plateaux et objets détaillés, tableau des durées |
| [Everybody 1-2-Switch!](everybody-1-2-switch/README.md) | 19 fichiers | 17 fiches, connexion par smartphone, rythme mesuré |
| [Jackbox](jackbox/README.md) | 30 fichiers | 70 jeux recensés pack par pack, système jackbox.tv, public |
| [Plato](plato/README.md) | 24 fichiers | 58 fiches, fonctions sociales, modération et sécurité |
| [JKLM.fun](jklm-fun/README.md) | 16 fichiers | Plateforme sans compte, audience relevée en direct |
| [skribbl.io](skribbl-io/README.md) | 16 fichiers | Réglages de salon, estimation de durée par scénario |
| [K-Games](k-games/README.md) | 16 fichiers | 5 jeux de parole pensés pour le stream |
