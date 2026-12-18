# 03. Boucle de jeu

[Sommaire du dossier](README.md)

Le mode principal, « Tournois par équipe » (Team Contest), remplace le plateau des party games classiques par une course aux victoires entre deux équipes, rythmée par une roulette et pilotée par l’animateur Horace. Les autres modes (quiz, bingo) sont décrits dans [05-modes-et-contenu.md](05-modes-et-contenu.md).

## Déroulé d’une partie

| Étape | Ce qui se passe | Sources |
|---|---|---|
| 1. Choix du mode de contrôle | Mode Joy-Con (2 à 8) ou mode téléphone (2 à 100), choisi dès l’écran d’accueil. En mode téléphone, un QR code s’affiche et chaque joueur rejoint la salle depuis son navigateur avec un pseudo et une photo. | [NL-TEST] [NTOWN-TEST] [PS-TEST] |
| 2. Questions d’Horace | L’animateur demande le type de contrôle et la durée souhaitée, puis prépare la sélection de jeux. | [NIN-US-NEWS] [NIN-JP] |
| 3. Durée | Courte (20 min, 3 victoires), moyenne (40 min, 5 victoires), longue (60 min, 7 victoires). | [NL-TEST] [NTOWN-TEST] [MNN] |
| 4. Équipes | Deux équipes, Gauche et Droite, composées au choix ou au hasard. | [NTOWN-TEST] [GAMESPEW] |
| 5. Réglages d’environnement | Exclure les jeux qui font du bruit de pas ou vibrer, exclure les jeux qui obligent à changer de place, activer des points de compensation pour l’équipe la moins nombreuse. | [4GAMER] [GT] [MNN] [NIN-JP] |
| 6. Roulette | Quatre mini-jeux sont proposés sur une roue. Le premier est tiré au hasard ; ensuite, l’équipe qui vient de perdre arrête la roue. | [NIN-JP] [NTOWN-TEST] [MNN] [GT] |
| 7. Présentation | Horace annonce l’épreuve, une vidéo d’acteurs montre les gestes, un entraînement peut suivre. | [PS-TEST] [CUBED3] [DT] |
| 8. Partie | Le mini-jeu se joue en équipe, en duels ou en performances individuelles additionnées. | [04-mini-jeux.md](04-mini-jeux.md) |
| 9. Résultats | L’équipe gagnante marque un point ; un écran fait le décompte. | [MUMS] [HG] |
| 10. Entre deux jeux | Les joueurs Joy-Con peuvent lancer des balles virtuelles sur les autres, les joueurs au téléphone envoient une note ou un émoji visible de tous. | [NIN-US-NEWS] [NIN-CA-FR] [PS-TEST] |
| 11. Rattrapage | Si une équipe est très en retard, une « Chance Time » (carte chance) peut lui donner des points ou lui faire voler ceux de l’adversaire. | [4GAMER] [NIN-JP] |
| 12. Fin | La première équipe à atteindre le nombre de victoires cible gagne. Un vote désigne ensuite le joueur le plus brillant (MVP), adversaires compris. | [NIN-JP] [NTOWN-TEST] |

Après la partie, chaque mini-jeu joué devient disponible en jeu libre [PS-TEST] [MNN]. Un niveau « Pro » propose des variantes plus difficiles [DT] [YT-P2].

## Équipes et scoring

- **Deux niveaux de points.** À l’intérieur d’un mini-jeu, le score dépend de la performance (surface photographiée, bonnes réponses, temps) [NTOWN-TEST]. Au niveau du tournoi, seul compte le gain du mini-jeu : un point par victoire [MUMS] [MNN].
- **Cible fixe.** 3, 5 ou 7 points. Une partie dure donc au moins N mini-jeux et au plus 2N-1, sans compter les points accordés par la carte chance.
- **Taille des équipes.** Le jeu accepte des équipes déséquilibrées et propose des points de compensation au départ [MNN] [4GAMER]. My Nintendo News observe qu’un effectif plus grand donne rarement un avantage [MNN].
- **Responsabilité individuelle.** Dans le quiz, le classement final montre qui a fait perdre des points à son équipe [NTOWN-TEST] ; le vote MVP récompense un individu dans un jeu d’équipe [NIN-JP].

## Rôle de l’animateur

Horace Showpony (ホーレス・ショーポニー), homme en costume coiffé d’une tête de cheval, tient le rôle d’un présentateur de jeu télévisé [NIN-JP] [SHACK]. Le site japonais lui attribue six fonctions [NIN-JP] :

1. préparer une sélection de jeux adaptée au temps disponible ;
2. lancer la roulette des quatre jeux ;
3. faire intervenir la carte chance ;
4. organiser le vote MVP ;
5. animer la communication propre au mode téléphone ;
6. adapter les jeux proposés à l’environnement (bruit, place).

En pratique, il fait aussi office de tutoriel : il explique chaque épreuve, souvent à chaque passage [SIL] [MNN]. C’est la principale source de lenteur relevée par la presse (voir [08-ux-ui.md](08-ux-ui.md)). Il apparaît dans le coin inférieur gauche de l’écran pendant les épreuves [MNN].

## Enjeu final

Le jeu n’a ni plateau, ni objet à collectionner, ni épreuve finale spéciale documentée. L’enjeu tient à trois éléments :

- la course au score cible, lisible à tout moment ;
- la carte chance, qui maintient l’incertitude quand l’écart se creuse ;
- le vote MVP, qui donne une conclusion personnelle à une compétition collective.

Nintendo-Town signale qu’une épreuve déjà jouée (Photo couleur) revient en fin de partie dans une version plus difficile [NTOWN-TEST]. Il n’est pas établi qu’il s’agisse d’une règle générale.

Nintendo Life regrette l’absence d’un mode à objectifs comparable à l’île plateau de Wii Party ou au mode « Team Battle » du premier 1-2-Switch, ce qui pèse sur la rejouabilité [NL-TEST]. Aucune source ne mentionne de score cumulé ou de classement conservé d’une partie à l’autre ; seuls le pseudo et la photo des joueurs au téléphone sont mémorisés par leur navigateur [NIN-FAQ-UK]. La seule progression durable est l’accès aux mini-jeux déjà joués (voir [06-economie-et-progression.md](06-economie-et-progression.md)).

## Hasard et habileté

| Facteur | Nature | Effet |
|---|---|---|
| Choix du mini-jeu | hasard (premier tirage), puis choix de l’équipe perdante sur une roue en mouvement | Siliconera estime qu’on peut en partie manipuler la roue [SIL] ; la roue tourne lentement selon cubed3 [CUBED3]. |
| Carte chance | hasard conditionnel (déclenchée par un écart important) | Peut renverser une partie. |
| Mini-jeux de réaction et de timing | habileté individuelle simple (réflexe, estimation du temps) | Peu de marge de progression d’une partie à l’autre. |
| Mini-jeux de groupe synchronisés | coordination | L’habileté collective compte plus que l’individuelle. |
| Enchères | stratégie et bluff | Seule épreuve où la réflexion domine ; s’use une fois la méthode trouvée [PS-TEST]. |
| Taille du groupe | dilution | Dans un grand groupe, la contribution individuelle pèse peu, ce qui protège les joueurs faibles. |

Le jeu se range du côté du hasard et du ridicule partagé plutôt que de la maîtrise. GamingTrend lui reproche une forte dépendance à la chance, y compris pour accéder aux mini-jeux [GT].

## Mécaniques de rattrapage

1. **Choix du jeu suivant par l’équipe perdante** [NTOWN-TEST] [MNN] [CUBED3].
2. **Carte chance / Chance Time** quand une équipe est très en retard : points offerts ou volés [4GAMER] [NIN-JP].
3. **Points de compensation** pour l’équipe la moins nombreuse, réglés au départ [MNN] [4GAMER] [GT].

Aucune mécanique de rattrapage individuel n’est documentée.

## Durée d’une session

| Format | Durée annoncée | Durée observée | Sources |
|---|---|---|---|
| Tournoi court | 20 min (3 victoires) | jusqu’à environ 40 min (Nintendo-Town) ; 26 min 33 s en mode téléphone à deux joueurs, connexion comprise (4 épreuves) | [NTOWN-TEST] [YT-P1] |
| Tournoi moyen | 40 min (5 victoires) | 29 min 11 s en mode Joy-Con à deux joueurs, installation comprise (7 épreuves) | [YT-P1] |
| Tournoi long | 60 min (7 victoires) | non trouvé | |
| Fête du quiz, Bingo pour tous | non annoncée | non trouvé | |
| Session à 100 joueurs | non annoncée | non trouvé | |

Estimation pour un groupe réel, à partir du cycle médian de 3 min 55 s ([méthode](04-mini-jeux.md#durées)) : un tournoi court (3 à 5 épreuves) prend 12 à 20 minutes de cycles, plus 3 à 5 minutes de mise en place et de connexion. Les transitions réelles (passer une manette, se cacher, débattre) allongent ce total ; l’écart rapporté par Nintendo-Town (environ 40 min pour un tournoi annoncé à 20) suggère qu’il peut doubler.

Durée d’intérêt rapportée par la presse : environ 20 minutes avant lassitude pour Shacknews et Hardcore Gamer (ce dernier à deux joueurs) [SHACK] [HG] ; une à deux heures pour Digital Trends [DT] ; quelques heures avec un grand groupe enthousiaste pour My Nintendo News [MNN].
