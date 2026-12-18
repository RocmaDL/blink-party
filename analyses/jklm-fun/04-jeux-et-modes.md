# 04 Jeux et modes de JKLM.FUN

## Méthode de recensement
Source principale : le point d’accès `/api/games` du site, interrogé le 2026-12-18, qui alimente la liste de choix lors de la création d’une salle [S3]. Recoupement : FAQ du site [S2], titre et description de la page d’accueil [S1], observation des salles publiques via `/api/rooms` [S4]. Les listes de sites de téléchargement APK sont citées à part car non fiables.

## Décompte
- **Entrées de la liste de création de salle : 3** (Game Selector, BombParty, PopSauce) [S3].
- **Jeux réellement distincts jouables : 2** (BombParty, PopSauce) + 1 outil (sélecteur).
- **Jeux cités mais non proposés à la création : 1** (Master of the Grid) [S1], [S2].
- **Jeux retirés ou non confirmés** : voir plus bas.
- Vérification : [S3] (API) et [S4] (les salles publiques observées n’utilisent que `bombparty`, `popsauce`, `selector`) concordent ; la FAQ [S2] ajoute Master of the Grid.

## Fiche 1 : BombParty
| Champ | Contenu |
|---|---|
| Joueurs | 2 à 16 [S2] |
| Objectif | Rester le dernier joueur en vie |
| Déroulé | Voir 03. Un fragment s’affiche, on tape un mot valide qui le contient avant l’explosion |
| Contrôles | Clavier (saisie du mot, validation par Entrée) ; tactile via clavier virtuel (non testé) |
| Victoire | Dernier survivant |
| Durée | Estimation 6 à 10 min (voir 03) |
| Réglages | Vies minimum et maximum, durée minimale de tour (5 s par défaut), lettres bonus, langue et dictionnaire (anglais, français, espagnol, portugais brésilien, allemand, italien observés) [S2], [S4], [S6] |
| Mots personnalisés | Non trouvé ; les listes officielles sont privées [S2] |
| Variantes | Salle privée entraînement ; bot communautaire BirdBot (6 modes et 20 records selon [S6], non recoupé), activable avec `/b` en étant connecté via Twitch ou Discord [S2] |
| Ce qui plaît | Tension de la bombe, jeu entre amis, dictionnaires multilingues, communauté de contenu (non vérifié par des avis directs) |
| Ce qui frustre | Mots absents du dictionnaire (d’où le formulaire de suggestions de mots sur l’accueil [S1]), triche par scripts [S14] |

## Fiche 2 : PopSauce
| Champ | Contenu |
|---|---|
| Joueurs | 2 à 100 [S2] |
| Objectif | Atteindre le premier l’objectif de points en répondant vite [S13] |
| Déroulé | Défi image ou texte, réponse tapée en parallèle |
| Contrôles | Clavier |
| Victoire | Premier à l’objectif de points [S13] |
| Durée | Non trouvé |
| Réglages | Filtres de tags (union, intersection, différence), difficulté ; défaut : Mainstream sans Hard [S2] |
| Contenu | Défis proposés par la communauté via Discord [S2] |
| Triche | Scripts et bots de réponse automatique existent publiquement [S14] |
| Avis | Non trouvé en source directe |

## Fiche 3 : Game Selector (sélecteur de jeu)
Description officielle : « Vote on what to play » [S3]. Outil de salle : les joueurs votent pour le prochain jeu. 7 salles publiques utilisaient ce mode lors de l’observation [S4]. Joueurs, durée, victoire : sans objet.

## Fiche 4 : Master of the Grid (non proposé à la création de salle)
Quiz télévisé en « show » (5 à 83 joueurs) ; l’hôte se connecte avec Twitter, les salles étaient toutes publiques, pas de pack de questions personnalisé ; l’intégration Twitch est annoncée indisponible et promise pour une v2 sur Sparks.land [S2]. Absent de `/api/games` au 2026-12-18 [S3] : considéré comme retiré ou suspendu, motif non trouvé. Règles détaillées : non trouvé.

## Jeux douteux (non comptés)
Des fiches de sites de téléchargement APK citent Artefact, Scrimble et Let’s Draw comme jeux de la collection [S9]. Aucune de ces sources n’est officielle, aucune règle n’est décrite, et les titres n’apparaissent ni dans l’API ni dans les salles observées. Statut : non confirmé, non compté.

## Projets annoncés mais non livrés au 2026-12-18
Sparks.land (univers 3D avec nouvelles versions des jeux) : annoncé dans la FAQ [S2], décrit comme « n’ayant pas abouti » par le créateur en 2024 [S8].
