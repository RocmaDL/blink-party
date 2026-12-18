# 10. Technique

[Sommaire du dossier](README.md)

Nintendo n’a publié ni article technique ni interview sur l’architecture du mode téléphone (non trouvé). Ce fichier distingue ce que Nintendo documente, ce que la presse a constaté, et ce qu’on peut en déduire. Les déductions sont signalées comme telles.

## Ce que Nintendo documente

| Fait | Sources |
|---|---|
| La console et chaque téléphone doivent être connectés à Internet. | [NIN-JP-SOFT] [NIN-FR] |
| Un compte Nintendo doit être associé à l’utilisateur de la console ; les invités au téléphone n’ont besoin d’aucun compte ; Nintendo Switch Online n’est pas requis. | [NIN-JP-SOFT] [NIN-FR] |
| Le téléphone peut se connecter en Wi-Fi ou en données mobiles ; Nintendo conseille de basculer de l’un à l’autre en cas de perte de connexion. | [NIN-QA-MY] |
| Le jeu tourne dans le navigateur (Safari à jour, iOS 14.8 minimum ; Chrome à jour sur Android), sans application. | [NIN-QA-MY] [NTOWN-TEST] |
| Le QR code ouvre une page ; si elle s’ouvre dans une autre application que le navigateur, le pseudo et la photo ne sont pas conservés. | [NIN-FAQ-UK] |
| Pseudo et photo sont effacés à la fermeture d’un onglet en navigation privée. | [NIN-FAQ-UK] |
| Certains jeux exigent accéléromètre et gyroscope, d’autres la caméra. | [NIN-QA-MY] [NIN-JP-SOFT] |
| Beaucoup de téléphones sur une seule borne Wi-Fi rendent la connexion instable ; il faut répartir sur plusieurs bornes ou passer une partie des appareils en données mobiles. | [NIN-QA-MY] |
| La console sert d’écran partagé : des joueurs éloignés subiraient un décalage et ne pourraient pas jouer normalement. Tous doivent être dans la même pièce. | [NIN-JP-SOFT] [NIN-US] |
| Pas de jeu en ligne entre consoles, pas de communication locale entre plusieurs consoles. | [NIN-JP-SOFT] |
| Une connexion Internet instable peut empêcher de jouer normalement. | [NIN-JP-SOFT] |
| La salle peut être verrouillée ; un joueur peut être retiré depuis le menu pause. | [NIN-QA-MY] |
| Un lecteur de QR code web (12qr.com) est fourni pour les téléphones sans lecteur. | [NIN-QA-MY] |
| Tablettes acceptées sans garantie ; une nouvelle version d’OS ou de navigateur peut ne pas être prise en charge tout de suite. | [NIN-QA-MY] |
| Capacité : 2 à 100 joueurs en mode téléphone, 2 à 8 en mode Joy-Con. | [NIN-JP-SOFT] |

## Architecture probable (déduction)

À partir des faits ci-dessus :

1. **Relais par un serveur distant.** Un téléphone en 4G et une console en Wi-Fi peuvent jouer ensemble [NTOWN-TEST] [NIN-QA-MY] : ils ne sont donc pas reliés directement sur le réseau local. Les échanges passent très probablement par un serveur de Nintendo qui héberge la salle. Press Start parle d’ailleurs d’un code de salle géré par un serveur [PS-TEST].
2. **Application web.** Le QR code encode une adresse qui ouvre une application web liée à la salle. Le pseudo et la photo sont conservés dans le stockage du navigateur, d’où leur perte en navigation privée ou dans un navigateur intégré à une autre application.
3. **Capteurs par les API du navigateur.** Accéléromètre, gyroscope et caméra sont lus dans la page web. Sur iOS, l’accès aux capteurs de mouvement demande une autorisation explicite, ce qui explique sans doute les réglages que Digital Trends juge trop nombreux [DT].
4. **Console comme seul écran de vérité.** Le rendu reste sur la console ; le téléphone envoie des entrées et affiche une interface propre au jeu en cours (carte de bingo, bloc-notes, viseur photo).
5. **Contrainte de co-présence.** L’exigence d’une même pièce n’est pas une limite du réseau (les données passent par Internet) mais une limite de design : l’action se voit sur un seul écran et le décalage d’une diffusion vidéo à distance n’est pas compensé [NIN-JP-SOFT].

Ces points restent des hypothèses : aucune source ne décrit le protocole, l’hébergement ni le format des messages.

## Latence et stabilité constatées

| Source | Conditions | Constat |
|---|---|---|
| My Nintendo News [MNN] | groupe réel | peu ou pas de décalage perceptible |
| Shacknews [SHACK] | iPhone | presque aussi agréable que les manettes natives |
| Nintendo-Town [NTOWN-TEST] | console en Wi-Fi, téléphones en 4G, Android et iOS | connexion stable toute la session ; bouton de rafraîchissement pour reprendre sa place |
| Digital Trends [DT] | démonstration avant sortie, puis version commerciale à 4 joueurs | nombreux problèmes avant la sortie ; surtout stable ensuite ; décrochages quand un téléphone se met en veille |
| Siliconera [SIL] | mode à 100 joueurs testé (effectif non précisé) | fonctionne étonnamment bien |
| GamingTrend [GT] | contournement : la console diffusée en vidéo, joueurs distants sur leur téléphone | léger décalage, négligeable sauf dans un mini-jeu |
| Nintendo [NIN-JP-SOFT] | joueurs à distance | décalage, jeu anormal ; non pris en charge |

Aucune mesure chiffrée de latence n’a été publiée (non trouvé). Aucun retour de test à 100 joueurs réels avec mesure n’a été trouvé ; la démonstration de Tokyo avec seize créateurs de contenu montrait le mode grand groupe [VGC-2023] [DENFAMI].

## Limites techniques

- **Réseau local** : une borne Wi-Fi grand public sature avec beaucoup d’appareils ; la parade officielle consiste à répartir ou à passer en données mobiles, avec des frais de données possibles [NIN-QA-MY] [NIN-US].
- **Dépendance à Internet et au service** : sans connexion, le mode téléphone est inutilisable [NIN-FR]. La durée de maintien du service n’est pas annoncée (non trouvé), ce qui pose une question de pérennité pour un jeu dont la moitié du contenu en dépend.
- **Parc de téléphones** : iOS 14.8 minimum, capteurs obligatoires pour certains jeux, tablettes sans garantie, mises à jour d’OS ou de navigateur susceptibles de casser la compatibilité [NIN-QA-MY].
- **Mise en veille** : le navigateur suspend la page quand l’écran se verrouille [DT].
- **Navigateurs intégrés** : un QR code ouvert dans une application tierce perd la persistance du profil [NIN-FAQ-UK].
- **Matériel Nintendo** : mode portable non pris en charge [NIN-JP-SOFT] ; Joy-Con 2 moins bruyants pour Cache-cache [NIN-JP-SOFT] ; Joy-Con supplémentaires nécessaires sur Switch Lite [NIN-JP-SOFT].

## Mode local et mode en ligne

| Situation | Prise en charge | Sources |
|---|---|---|
| Mode Joy-Con, une console | oui, sans Internet | [NIN-FR] [NIN-JP-SOFT] |
| Mode téléphone, même pièce | oui, avec Internet côté console et téléphones | [NIN-JP-SOFT] |
| Joueurs à distance sur téléphone | non pris en charge ; possible en bricolant une diffusion vidéo, avec décalage | [NIN-JP-SOFT] [GT] |
| Plusieurs consoles en réseau local ou en ligne | non | [NIN-JP-SOFT] |

Paradoxe à retenir : le jeu dépend d’Internet pour son mode le plus social, sans en tirer le jeu à distance. Le rapport Fanbyte de 2022 décrivait pourtant le projet comme un jeu de groupe en ligne à 100 joueurs [WIKI] [VGC-2022].
