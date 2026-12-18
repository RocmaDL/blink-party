# 08. UX et interface

[Sommaire du dossier](README.md)

## Flux des écrans

Flux reconstitué à partir des tests, des FAQ officielles et des chapitres vidéo ; l’auteur du dossier n’a pas eu le jeu en main.

1. **Accueil** : choix entre mode Joy-Con et mode téléphone [NL-TEST].
2. **Salle (mode téléphone)** : la console crée une salle et affiche un QR code [NL-TEST] [NIN-QA-MY].
3. **Arrivée des joueurs** : scan, ouverture dans le navigateur, saisie d’un pseudo, prise ou choix d’une photo [NTOWN-TEST] [MNN].
4. **Questions d’Horace** : type de contrôle, durée souhaitée [NIN-US-NEWS].
5. **Équipes** et **réglages d’environnement** [NTOWN-TEST] [4GAMER].
6. **Roulette** de quatre jeux [NIN-JP].
7. **Annonce, vidéo d’acteurs, entraînement** [PS-TEST] [CUBED3] [DT].
8. **Partie**, Horace en médaillon dans le coin inférieur gauche [MNN].
9. **Résultats et décompte des points** [HG].
10. **Intermède** : balles virtuelles, notes et émojis [NIN-US-NEWS].
11. Retour à la roulette jusqu’au score cible, puis **vote MVP** [NIN-JP].

Menu pause (boutons + ou -) : retirer un joueur, verrouiller la salle [NIN-QA-MY].

## Onboarding et connexion des smartphones

| Étape | Friction | Remède proposé par Nintendo ou constaté | Sources |
|---|---|---|---|
| Scanner le QR code | sans lecteur QR, impossible de rejoindre | lecteur web dédié 12qr.com | [NIN-QA-MY] |
| Ouverture du lien | si le QR code s’ouvre dans l’application qui l’a scanné (scanner du centre de contrôle iOS, Google Lens), le pseudo et la photo ne sont pas sauvegardés | utiliser l’appareil photo natif, jouer dans Safari ou Chrome | [NIN-FAQ-UK] |
| Caméra | message d’erreur si le navigateur n’a pas l’autorisation | recharger la page, vérifier les permissions | [NIN-FAQ-UK] |
| Capteurs | message d’erreur si l’appareil n’a pas accéléromètre et gyroscope | aucun ; ces jeux sont inaccessibles | [NIN-QA-MY] |
| Réglages | le jeu demande de modifier plusieurs réglages du téléphone pour de meilleures performances | aucun | [DT] |
| Mise en veille | le téléphone qui se verrouille perd la partie | reconnexion rapide ; bouton de rafraîchissement pour retrouver sa place | [DT] [NTOWN-TEST] |
| Réseau saturé | trop de téléphones sur une même borne Wi-Fi | répartir sur plusieurs bornes ou passer en données mobiles | [NIN-QA-MY] |
| Navigation privée | pseudo et photo perdus à la fermeture de l’onglet | ressaisir | [NIN-FAQ-UK] |

Ressenti de la presse : connexion rapide et sans douleur, comparable à Jackbox, sans compte [PS-TEST] ; rapide et sans décalage notable [MNN] ; simple à mettre en place [SHACK] ; stable sur toute une session avec la console en Wi-Fi et les téléphones en 4G [NTOWN-TEST]. Digital Trends a subi de nombreux problèmes lors d’une démonstration avant la sortie, puis une version commerciale surtout stable à quatre joueurs [DT].

Temps mesuré : la connexion de deux téléphones, création de salle comprise, occupe un segment de 4 min 53 s dans la vidéo de référence (3 min 00 s pour la salle et 1 min 41 s pour le lancement du tournoi selon le minutage manuel) [YT-P1] [SC]. Aucune mesure n’existe pour 100 téléphones (non trouvé).

## Explication des règles par l’animateur

Chaque épreuve s’ouvre sur une présentation d’Horace, une vidéo d’acteurs qui exécutent le geste, souvent un entraînement [PS-TEST] [CUBED3]. La qualité de production est saluée (vidéos nettes, effets stylisés, plus soignés que le premier épisode) [PS-TEST]. Le problème est la répétition :

| Source | Constat |
|---|---|
| Digital Trends [DT] | le préambule dure souvent plus que le jeu ; tutoriels répétés à chaque manche, même pour une variante déjà vue ; pas de bouton pour passer ; tutoriel en trois étapes pour Combat de hanches à chaque fois |
| Hardcore Gamer [HG] | introductions et tutoriels impossibles à passer, même pour un jeu déjà joué |
| Siliconera [SIL] | Horace n’a pas besoin de tout réexpliquer à chaque fois ; il manque une option pour sauter l’habillage |
| cubed3 [CUBED3] | tutoriel et discours de motivation impossibles à passer après un premier essai |
| Nintendo-Town [NTOWN-TEST] | certaines séquences ne peuvent pas être passées et deviennent répétitives |
| My Nintendo News [MNN] | tutoriels passables après le premier visionnage, mais mise en place et entraînement restent excessifs ; aucune option pour les couper |

Les sources se contredisent sur la possibilité de passer les tutoriels après un premier visionnage. Une hypothèse compatible avec tous les témoignages : le tutoriel vidéo devient passable, mais l’annonce, l’entraînement et le décompte ne le sont pas. Non vérifié.

## Rythme et temps morts

Temps morts relevés :

- **Préambule plus long que l’action** [DT], en particulier pour les jeux qui durent quelques secondes (duel au sabre, chaises musicales à petit effectif) [DT] [NL-TEST].
- **Décompte des points** entre deux jeux, jugé superflu [HG].
- **Redémarrage** : relancer une partie oblige à refaire la connexion ou le profil Joy-Con [DT].
- **Roulette** : la roue tourne lentement [CUBED3].
- **Joueurs inactifs** : dans les duels (sabre, hanches), les autres membres regardent.

Ce que le jeu fait pour remplir l’attente : messages, émojis et balles virtuelles entre les jeux [NIN-US-NEWS] [PS-TEST] ; moqueries en direct par l’équipe adverse pendant certaines épreuves (corde à sauter) [NTOWN-TEST].

Ordre de grandeur (estimation détaillée dans [04-mini-jeux.md](04-mini-jeux.md#durées)) : cycle complet médian de 3 min 55 s, dont 1 à 2 minutes de jeu effectif. Plus de la moitié du temps passé devant le jeu se ferait donc hors action.

## Interface et lisibilité

- Menus propres et colorés [GT].
- Bingo : nombre de joueurs en position de bingo ou à un numéro visible d’un coup d’œil [NIN-JP].
- 1-2-3 statue : des invites photo à l’écran contredisent le principe de regarder les autres [MNN].
- Glacier : chez un vidéaste, le second téléphone n’affichait pas tout l’écran, ce qui l’a empêché de jouer [YT-P1].
- Photos de profil libres, avec un risque de détournement [SHACK].
