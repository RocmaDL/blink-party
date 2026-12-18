# 15. Enseignements pour Blink Party

Ce fichier traduit l’analyse de Plato en décisions pour un party game sur smartphone. Les chiffres cités viennent des fichiers précédents ; les objectifs proposés pour Blink Party sont des recommandations, à valider en test.

## 1. Ce qu’il faut reprendre

### 1.1 Des parties de 2 à 5 minutes, enchaînables

**Constat.** Partie médiane estimée à 6,3 minutes sur les 56 jeux mesurables ; les jeux les plus joués sont plus courts (Bowling 2,1 min, Bounce 1,9, Mini Golf 2,3, Table Soccer 3,4, Ocho 3,8). Les jeux en temps réel simultané (médiane 4,0 min) sont les plus courts parce que personne n’attend son tour ([07-durees](04-jeux/07-durees-de-partie.md)).

**Recommandations.**
- Viser 60 à 180 secondes par mini-jeu et 10 à 15 minutes pour une « soirée » complète enchaînant plusieurs mini-jeux.
- Privilégier le jeu simultané : tous les joueurs agissent en même temps, pas de temps mort.
- Bouton « rejouer » ou « mini-jeu suivant » en un tap, sans retour au menu ; Plato a dû revoir ce flux en 2025 pour réduire les parties annulées.
- Indicateur à suivre dès le prototype : part du temps passé hors jeu (lobby, attente, résultats), cible inférieure à 20 %.

### 1.2 Des règles connues et un geste par jeu

**Constat.** Plato reprend des classiques (Uno, Monopoly, Risk, Scrabble, Boggle, Wordle) sous des noms neutres et réutilise une dizaine de familles de gestes : glisser puis relâcher, tap de timing, sélection sur grille ([07](07-controles-et-accessibilite.md)). Les pages « Why Plato? » revendiquent des jeux compréhensibles sans wiki.

**Recommandations.**
- Un mini-jeu = un geste principal, explicable en une phrase et une animation de 3 secondes avant la première manche.
- Portrait et une main pour 80 % des mini-jeux, afin de jouer en tenant un verre, dans les transports ou en appel vidéo.
- Bibliothèque de gestes commune à tous les mini-jeux : le joueur apprend une fois.

### 1.3 Le groupe d’amis comme objet persistant

**Constat.** La rétention de Plato repose sur les conversations et les groupes, pas sur la progression ([03](03-boucle-et-retention.md)). La partie au tour par tour, qui vit dans une conversation, a fondé l’application.

**Recommandations.**
- Créer un « groupe » Blink Party persistant (nom, membres, historique des soirées, scores cumulés, chambrage) qui survit entre deux sessions.
- Proposer un défi asynchrone entre deux soirées (par exemple un mini-jeu de score à battre avant vendredi) pour garder le groupe vivant.
- Ne pas reconstruire une messagerie complète : Plato l’a fait en dix ans. Préférer un fil léger dans le groupe et l’intégration aux messageries existantes (partage de lien).

### 1.4 Entrer dans une partie en moins de 30 secondes

**Constat.** Plato ne demande pas de compte pour jouer et permet de jouer à Ocho dans un navigateur par simple lien, sans installation ([08](08-ux-ui.md), [11](11-business-et-marketing.md)). Le site présente le partage d’un lien dans WhatsApp, Telegram ou iMessage comme le geste central.

**Recommandations.**
- Lien d’invitation et QR code jouables dans le navigateur pour les invités, l’application restant le meilleur confort pour l’hôte.
- Compte facultatif au départ, mais proposition d’enregistrer un e-mail ou un identifiant de plateforme après la première soirée : Plato perd les comptes non sécurisés.
- Indicateurs : temps entre l’ouverture du lien et le premier geste de jeu ; taux d’invités qui installent l’application après une soirée.

### 1.5 Multiplateforme dès le premier jour

iOS, Android et navigateur doivent jouer ensemble. C’est l’argument que Plato répète le plus, contre la barrière des jeux réservés à iMessage ([02](02-concept-et-public.md)).

### 1.6 Monétiser l’identité, pas la victoire, et rester sans publicité

**Constat.** Plato vend des cadres, couleurs de pseudo, thèmes de table et jeux de cartes cosmétiques, et a supprimé la publicité en 2021 ([06](06-economie-et-progression.md)). Les critiques portent sur les écarts : jetons de Poker, Chat Pass, contenus de jeu achetables, multiplication des monnaies.

**Recommandations.**
- Une seule monnaie premium, des achats visibles par le groupe (avatars, célébrations de victoire, thèmes de soirée) et aucun avantage de jeu.
- Pas de publicité pendant une soirée entre amis : elle casse le rythme d’une partie de 2 minutes.
- Collections saisonnières courtes, peu coûteuses à produire, sur le modèle hebdomadaire de Plato.

### 1.7 Le hasard côté serveur, et montré

**Constat.** Plato calcule le hasard sur ses serveurs, mais environ 9 avis récents sur 80 jugent les parties truquées ([10](10-technique.md), [12](12-reception.md)).

**Recommandation.** Calcul côté serveur ou par l’hôte, plus un affichage clair du tirage (historique des dés, des tirages, des cartes en fin de manche) pour couper court au soupçon.

## 2. Ce qu’il faut éviter

| Erreur constatée chez Plato | Ce que Blink Party devrait faire | Preuves |
|---|---|---|
| Le blocage ne s’applique pas au matchmaking ni au Ranked | Blocage global, appliqué partout dès la première version | [13](13-moderation-et-securite.md) |
| Inconnus et mineurs dans les mêmes salons, rencontre par préférences de genre | Jeu entre amis par défaut ; matchmaking public optionnel, avec contrôle d’âge et sans fonction de rencontre | [13](13-moderation-et-securite.md) |
| Grands jeux de groupe impossibles à finir à cause des départs | Arrivées et départs en cours de soirée gérés par le design (un joueur qui part laisse sa place, la soirée continue) | [12](12-reception.md), [04-jeux/07-durees](04-jeux/07-durees-de-partie.md) |
| Sécurité vendue (Chat Pass) | Ne jamais faire payer une mesure de sécurité | [13](13-moderation-et-securite.md) |
| Catalogue étendu par ajouts, qualité visuelle inégale, entrées sans règles | Moins de mini-jeux, une direction artistique commune, chaque mini-jeu documenté (règle, durée, minuteur) | [09](09-direction-artistique-et-audio.md), [04-jeux/00-index.md](04-jeux/00-index.md) |
| Quatre monnaies (pièces, Pips, jetons, Hype) | Une monnaie premium, des prix lisibles | [06](06-economie-et-progression.md) |
| Mises à jour qui cassent la connexion, orientation imposée sur iPad, sons réactivés | Tests de régression réseau avant chaque version, respect de l’orientation et des réglages du joueur | [08](08-ux-ui.md) |
| Compte perdu sans e-mail | Sécurisation du compte proposée tôt et sans friction | [08](08-ux-ui.md) |
| Minuteurs non publiés | Durée et minuteurs affichés avant chaque mini-jeu | [04-jeux/07-durees](04-jeux/07-durees-de-partie.md) |

## 3. Opportunités laissées ouvertes

1. **La soirée dans la même pièce, téléphone en main.** Plato vise le jeu à distance ; Jackbox suppose un écran partagé. Un party game où chaque téléphone est à la fois manette et écran, synchronisé en quelques secondes par QR code, occupe un espace qu’aucune offre étudiée ne couvre. C’est la piste la plus distinctive pour Blink Party.
2. **Une méta-structure de soirée.** Les jeux de Plato sont isolés. Enchaîner 5 à 8 mini-jeux de 1 à 2 minutes avec un score cumulé, des retournements et un vainqueur de soirée donne un arc dramatique que Plato n’offre pas.
3. **Le vrai jeu de groupe sur mobile.** La majorité des jeux de Plato se jouent à 2, et ses jeux de groupe (Werewolf à 7, Conspiracy à 6) sont parmi les moins fréquentés selon l’indicateur `activeUsers`. Des mini-jeux simultanés de 3 à 8 joueurs, courts et sans rôle complexe, répondent à un besoin peu servi.
4. **La sécurité comme argument.** Un party game « amis seulement » par défaut, sans chat public, peut viser les familles et les adolescents là où Plato est classé 18+ sur l’App Store US.
5. **L’équité affichée.** Montrer le tirage et le calcul des scores transforme une faiblesse de Plato en promesse de marque.
6. **L’accessibilité.** Plato ne déclare aucune fonction d’accessibilité. Modes daltonien, taille de texte, mini-jeux jouables sans son et réglage de la vitesse sont des différenciateurs peu coûteux s’ils sont prévus dès la conception.

## 4. Objectifs chiffrés proposés pour les premiers tests

| Indicateur | Repère Plato | Objectif proposé pour Blink Party |
|---|---|---|
| Durée d’un mini-jeu | Médiane estimée 6,3 min par partie, 2 à 5 min pour les jeux les plus joués | 1 à 3 min |
| Durée d’une soirée | Non publiée | 10 à 15 min par défaut, prolongeable |
| Temps entre l’invitation et le premier geste | Non publié ; lien Ocho sans compte | Moins de 30 s pour un invité qui n’a pas l’application |
| Part du temps hors jeu | Non mesurée (hypothèse de 10 à 35 %) | Moins de 20 % |
| Joueurs par partie | 2 pour la majorité des jeux, jusqu’à 16 (Bounce) | 3 à 8, jouable à 2 |
| Plaintes de sécurité dans les avis | Environ 8 avis récents sur 80 | Aucune fonction de contact avec des inconnus par défaut |

Ces objectifs sont des propositions d’analyste, pas des données de marché.
