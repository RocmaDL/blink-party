# Pummel Party : dossier d’analyse pour Blink Party

Dossier préparé le 2026-12-18. Chaque chiffre renvoie à une source listée dans [sources.md](sources.md) ; les estimations sont signalées comme telles. Deux dossiers parallèles couvrent Super Mario Party Jamboree et Everybody 1-2-Switch!.

## Sommaire

| Fichier | Contenu |
|---|---|
| [01-fiche-identite.md](01-fiche-identite.md) | Studio, équipe, sorties, prix, moteur, classifications, langues, nombre de joueurs |
| [02-concept-et-public.md](02-concept-et-public.md) | Pitch, piliers, ton destructeur d’amitiés, public, positionnement face à Mario Party |
| [03-boucle-de-jeu.md](03-boucle-de-jeu.md) | Boucle, déroulé d’une partie et d’un tour, victoire, hasard et habileté, rattrapage, interactions, durée |
| [04-mini-jeux.md](04-mini-jeux.md) | Tableau des 54 mini-jeux |
| [04-mini-jeux/](04-mini-jeux/README.md) | Index, typologie, sélection, contrôles, fiches détaillées par famille (7 fichiers), [analyse des durées](04-mini-jeux/durees.md) |
| [05-modes-et-contenu.md](05-modes-et-contenu.md) | Modes, 8 plateaux, cases, 15 objets, 8 modificateurs, Pummel Awards, contenu ajouté |
| [06-economie-et-progression.md](06-economie-et-progression.md) | Ressources en partie, progression, cosmétiques, rejouabilité, réglages |
| [07-controles-et-accessibilite.md](07-controles-et-accessibilite.md) | Périphériques, schémas de contrôle, options et manques d’accessibilité |
| [08-ux-ui.md](08-ux-ui.md) | Flux d’écrans, onboarding, lisibilité, 8 joueurs à l’écran, frictions |
| [09-direction-artistique-et-audio.md](09-direction-artistique-et-audio.md) | Style, couleurs, caméras, retours visuels, audio |
| [10-technique.md](10-technique.md) | Unity, éditeur de mods, réseau, crossplay, performances, bugs |
| [11-business-et-marketing.md](11-business-et-marketing.md) | Modèle, prix, estimations de ventes, joueurs simultanés, communication, streamers |
| [12-reception.md](12-reception.md) | Notes, avis Steam, critiques récurrentes, évolution de la perception |
| [13-forces-faiblesses.md](13-forces-faiblesses.md) | Analyse SWOT |
| [14-enseignements-pour-blink-party.md](14-enseignements-pour-blink-party.md) | À reprendre, à éviter, opportunités, cibles chiffrées, tests |
| [15-chronologie-des-mises-a-jour.md](15-chronologie-des-mises-a-jour.md) | Chronologie 2018-2026 |
| [sources.md](sources.md) | Toutes les sources, avec ce qui en a été tiré |

## Résumé exécutif

**Ce qu’est le jeu.** Pummel Party est un party game de plateau à la Mario Party, sorti sur Steam le 20 septembre 2018 (vendu 14,99 $ aujourd’hui), développé et édité par Rebuilt Games, un studio australien de deux frères jumeaux devenu depuis Framework Games. Les joueurs, jusqu’à 8 en local ou en ligne, ramassent des clés pour les échanger contre des trophées et s’attaquent avec des objets absurdes et mortels ; un mini-jeu clôt chaque tour. Le ton est assumé : violence cartoon sanglante (ESRB M, PEGI 12) et promesse de « détruire des amitiés ».

**Ce qui a marché.** L’interaction directe sur le plateau (PV, armes, vol de clés), l’ouverture à 8 joueurs, un catalogue de 54 mini-jeux variés et un contrôle très fin des règles par l’hôte. Le jeu a été enrichi gratuitement pendant six ans. Résultat : 46 511 avis Steam à 88,9 % positifs, entre 1,4 et 2,8 millions d’exemplaires Steam selon notre estimation (les estimations publiques vont de 0,8 à 5 millions), une base stable d’environ 950 à 3 800 joueurs simultanés en moyenne mensuelle depuis mars 2020 et un pic de 20 334 en décembre 2022.

**Ce qui a freiné.** Un lancement sous-dimensionné (14 mini-jeux, 2 plateaux, 4 joueurs, anglais seul ; pic de 267 joueurs le premier mois). Des parties longues par défaut : environ 1 h 40 à 4 joueurs humains et 2 h 45 à 8 pour 25 tours. Un jeu inutilisable sans groupe d’amis constitué (pas d’appariement, pas de crossplay). Une lisibilité difficile à 8 joueurs, sans mode daltonien. Des mini-jeux à carte unique, un audio plat, et 20 mois de silence en 2021-2022. Aucune couverture critique notable : le succès vient des joueurs, des fêtes de fin d’année, du confinement de 2020 et des créateurs vidéo.

**Durée des mini-jeux.** Le cycle complet d’un mini-jeu (explication, jeu, résultats) dure 85,9 s en moyenne et 79,5 s en médiane, mesures sur 60 parties filmées. On estime 25 à 35 s d’habillage, soit environ 56 s de jeu actif. Une seule limite de temps est chiffrée officiellement (Bullet Barrage, 2 min). Le mini-jeu ne représente qu’environ 23 à 38 % de la durée d’un tour : la phase plateau domine.

**Ce que Blink Party devrait en retenir.** Reprendre l’interaction directe, les 2 à 8 joueurs, les mini-jeux courts et le contrôle des règles par l’hôte. Éviter les parties longues par défaut, le lancement maigre, les égalités et les mini-jeux statiques. Occuper les places laissées libres : crossplay, sessions de 20 à 40 minutes, fonctions pour streamers, accessibilité, version familiale. Détail et cibles chiffrées dans [14-enseignements-pour-blink-party.md](14-enseignements-pour-blink-party.md).

## Chiffres clés

| Indicateur | Valeur | Source |
|---|---|---|
| Sortie Steam (Windows) | 20 septembre 2018 | [Steam] |
| Sorties consoles | PS4 et Xbox One/Series : 18 avril 2024 ; Switch : 9 mai 2024 | [PS-Store], [Xbox-Store], [Nintendo-UK] |
| Studio | Rebuilt Games, Newcastle (Australie) ; 2 personnes au lancement ; Framework Games depuis 2022 | [Rebuilt-About], [Gamespark], [Framework-2022] |
| Prix | 14,99 $ / 14,79 € sur Steam ; plus bas historique −50 % | [Steam-API], [Steam], [DekuDeals] |
| Joueurs | 1 à 8 en local et en ligne sur PC ; 1 à 4 en local et 8 en ligne sur consoles | [Steam-API], [PS-Store] |
| Mini-jeux | 54 (14 au lancement, déduction) | [PN], [SRC], [D4] |
| Plateaux | 8 | [SRC], [Namu] |
| Objets | 15 | [Fandom], [Namu] |
| Avis Steam en anglais | 87 % positifs sur 14 560 | [Steam] |
| Avis Steam, toutes langues | 88,9 % positifs sur 46 511 (calcul) | [SteamSpy] |
| Note presse agrégée | Aucune (Metacritic : 0 critique ; OpenCritic : 1) | [Metacritic], [OpenCritic] |
| Propriétaires et ventes Steam | 2 à 5 M (SteamSpy) ; 2,1 M (Raijin) ; 0,81 M (SteamData.AI) ; 1,4 à 2,8 M (estimation de l’analyste) | [SteamSpy], [Raijin], [SteamDataAI] |
| Pic historique de joueurs simultanés | 20 334 (décembre 2022) | [SteamCharts] |
| Joueurs simultanés, moyenne de novembre 2026 | 1 545 | [SteamCharts] |
| Pic d’audience Twitch | 185 707 spectateurs (31 janvier 2021) | [TwitchTracker] |
| Créations sur le Workshop | 3 004 (1 828 mini-jeux, 1 176 plateaux) | [Workshop] |
| Cycle moyen d’un mini-jeu | 85,9 s (médiane 79,5 s) ; ≈ 56 s de jeu actif (estimation) | [YT-P1], [YT-P2], voir [durees.md](04-mini-jeux/durees.md) |
| Tour de plateau | 157 s (speedrun, 4 joueurs) ; ≈ 6,8 min (8 joueurs réels) | [SRC], [YT-VT] |
| Partie de 25 tours (défaut) | 62 à 66 min (speedrun, 4 joueurs) ; ≈ 2 h 45 (8 joueurs réels) | [SRC], [YT-VT] |
| Temps de jeu par propriétaire | Moyenne 11,9 h, médiane 7,2 h | [SteamSpy] |
| Dernière mise à jour | 1.14.1j, 25 septembre 2024 | [PN 2024-09-25] |
