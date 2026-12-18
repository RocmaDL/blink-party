# 10. Technique

Plato ne publie pas de document d’architecture. Cette page distingue ce que l’éditeur affirme, ce que montrent des indices publics (dépôts GitHub, sponsoring open source, analyse de SDK par un outil tiers) et ce qui reste inconnu.

## Ce que l’éditeur affirme

| Sujet | Affirmation | Source |
|---|---|---|
| Autorité serveur | Mélanges, donnes, dés et minuteurs sont calculés sur les serveurs de Plato, pas sur l’appareil ; personne ne peut voir l’information cachée | FAQ commune des pages de jeux [S-GAMES-PAGES] |
| Plateforme propriétaire | Jeux jouables instantanément dans l’application grâce à une plateforme maison, sans téléchargement séparé (2016-2017) | [S-PGB-2016], [S-PRN-2017], [S-MED-INTRO] |
| Légèreté | Application « légère », connexion rapide même sans Wi-Fi haut débit, pas de gros téléchargements ni de « patchs » | [S-DOWNLOAD] |
| Performance | « Milliseconds matter » est l’un des quatre principes de la page À propos | [S-ABOUT] |
| Hébergement | Services hébergés aux États-Unis | [S-PRIVACY] |
| Stabilité | Objectif de disponibilité supérieur à 99 % (2021) ; « 9 derniers mois » consacrés à la stabilité (juillet 2024) | [S-MED-OCT2021], [S-NEWS-12] |

Le poids réel contredit en partie le discours de légèreté : 344,6 Mo sur iPhone [S-AS-US].

## Indices publics sur la pile technique

À lire comme des indices, pas comme une description confirmée de la production.

| Indice | Ce qu’il suggère | Source |
|---|---|---|
| Version Windows écrite en Go avec la bibliothèque d’interface Gio (2023) | Compétence Go côté client ; probablement côté serveur aussi (non confirmé) | [S-MED-WIN] |
| Sponsoring de projets open source : Gio et ses extensions, exécution de JavaScript dans le moteur V8 depuis Go, Reachability (Swift), une bibliothèque Swift de téléchargement et cache d’images | Client iOS natif en Swift ; logique en JavaScript exécutée depuis Go (logique de jeu partagée ? non confirmé) | [S-ABOUT] |
| Dépôts dupliqués de l’organisation GitHub « plato-app » (créée le 2016-12-05, San Jose) : base mobile Realm, framework de chat Chatto (Swift), client iOS mediasoup (WebRTC), MessagePack, proxy AMQP, cache LRU en Go, actions de déploiement Helm et AWS Lambda, configuration ESLint TypeScript | Base locale Realm, interface de chat native, voix par WebRTC (serveur SFU mediasoup), messages binaires MessagePack, file de messages AMQP, Kubernetes (Helm) et AWS | [S-GH] |
| Analyse du paquet Android par AppGoblin : Kotlin, bibliothèques Google, Square et Airbnb, Firebase Analytics, aucune régie publicitaire | Client Android natif en Kotlin ; mesure d’audience Firebase | [S-APPGOBLIN] |
| Site web : application React Router, télémétrie Datadog | Pile web moderne pour le site et l’Ocho jouable dans un navigateur | Code de la page d’accueil [S-HOME] |

## Temps réel et modes de jeu

- **Deux horloges** : Live (minuteurs courts) et Turn-Based (jusqu’à 24 h par coup), qui reposent sur le même modèle de tour par tour côté serveur [S-GAMES-PAGES].
- **Jeux simultanés** : Bounce jusqu’à 16 joueurs, Brawlbots en tours simultanés, Wordbox, Bubble Bay, Match It, Bingo jusqu’à 15 joueurs. Ces jeux demandent une synchronisation plus fine que le tour par tour.
- **Jeux à physique** : billard, bowling, mini-golf, baby-foot, carrom, cup pong. Le lieu du calcul de la physique (client ou serveur) n’est pas documenté. Le fait que cinq jeux d’adresse (Bounce, Basketball, Bowling, Darts, Cup Pong) aient été retirés du Ranked en attendant de nouvelles protections anti-triche suggère que le résultat de ces jeux dépend d’entrées envoyées par le client, plus faciles à falsifier [S-NEWS-2] (déduction).

## Multiplateforme

| Plateforme | Statut | Source |
|---|---|---|
| iOS, iPadOS | Actif ; iOS 15.6 minimum (App Store), iOS 15 selon la FAQ ; un avis signale un blocage sur iOS 16 après une mise à jour de décembre 2026 | [S-AS-US], [S-FAQ], [S-AS-RSS] |
| Android | Actif ; Android 6.0 minimum ; absent des téléphones Huawei récents sans Google Play | [S-FAQ], [S-GP] |
| macOS | Actif via l’application iPad sur Mac à puce Apple | [S-AS-US], [S-DOWNLOAD] |
| Web | Ocho seulement, sans compte, depuis juillet 2025 | [S-NEWS-8] |
| Windows | Bêta en septembre 2023, sans boutique, salons publics, tournois ni une douzaine de jeux ; arrêtée le 2025-06-30 | [S-MED-WIN], [S-NEWS-19], [S-NEWS-8] |

Les comptes, les pièces et les parties sont communs à toutes les plateformes ; le porte-monnaie iOS et Android a été fusionné après un assouplissement des règles des stores [S-NEWS-19].

## Réseau faible et reconnexion

- **Réseau faible** : l’éditeur revendique une conception « low bandwidth » [S-DOWNLOAD], sans chiffre.
- **Reconnexion** : non documentée. Indices : en Live, la partie continue si un joueur devient inactif ; certains jeux déclarent forfait après des tours manqués (Legions : 2 tours ; Bankroll : inactivité prolongée) [S-GAMES-PAGES] ; un correctif de novembre 2026 empêche la perte d’invitations acceptées ou refusées hors ligne [S-AS-US] ; les messages privés attendent sur le serveur que le destinataire se connecte [S-PRIVACY].
- **Problèmes relevés** : « Connecting to server » ou « Waiting for network » alors que le réseau fonctionne, après des mises à jour (avis App Store et Google Play de novembre et décembre 2026) ; déconnexions en pleine partie (avis du 2026-11-22) [S-AS-RSS], [S-GP].
- **Maintenance** : fenêtres annoncées le mercredi à 9 h UTC, jusqu’à 30 minutes, pendant lesquelles XP et victoires peuvent ne pas être enregistrées et le Ranked est coupé [S-NEWS-2].

## Triche et sécurité du jeu

| Menace | Réponse documentée | Source |
|---|---|---|
| Information cachée et hasard truqué | Hasard et minuteurs côté serveur | [S-GAMES-PAGES] |
| Logiciels tiers, robots, auto-clickers | Interdits par les règles ; 5 796 442 points d’Aura annulés et comptes bannis en août 2026, nouvelle purge en novembre 2026 | [S-COMMUNITY], [S-NEWS-2], [S-NEWS-1] |
| Triche en Ranked | Saison 24 retardée pour finir l’anti-triche ; jeux d’adresse retirés du Ranked | [S-NEWS-1], [S-NEWS-2] |
| Manipulation du classement (win-trading) | Interdite | [S-COMMUNITY] |
| Vol de compte | Code de connexion à usage unique, complexifié et limité à 24 h en octobre 2025 ; liste des appareils révocable ; nombre d’appareils connectés limité en juillet 2026 | [S-NEWS-6], [S-FAQ], [S-NEWS-2] |
| Fraude aux achats | Comptes bannis pour pièces achetées à des tiers puis remboursées | [S-NEWS-17] |

Perception des joueurs : environ 9 avis sur 80 depuis décembre 2025 jugent les parties « truquées » (Ludo, Bankroll, Backgammon cités), 3 parlent de tricheurs, et plusieurs se plaignent de retomber sur des tricheurs signalés [S-AS-RSS]. Le hasard calculé côté serveur ne suffit pas à convaincre : la transparence sur le tirage reste un sujet.

## Ce qui reste inconnu

Moteur des jeux, protocole réseau, région des serveurs hors États-Unis, latence visée, stratégie de reconnexion, part des jeux calculés côté serveur, taille de l’équipe technique actuelle.
