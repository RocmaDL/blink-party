# Famille 1 · Dessin et création visuelle

Mécanique commune : un joueur dessine ou compose quelque chose sur son téléphone, les autres le devinent, le légendent ou le notent. La télé sert de galerie. Trois mini-jeux Blink en sortent. Ils partagent une brique technique unique, le canevas de dessin tactile, à écrire une fois.

Remarque sur les durées : toutes les durées ci-dessous sont des **estimations de design**, à mesurer en partie de test. Échelle d’effort : S = un jour ou moins pour un développeur, M = un à trois jours, L = plus de trois jours, hors écriture du contenu et hors socle.

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| D1 · Légende truquée | Drawful (Pack 1) | Jackbox | A |
| D1 · Légende truquée | Drawful: Animate (Pack 8) | Jackbox | B |
| D1 · Légende truquée | Dirty Drawful (Naughty Pack) | Jackbox | B |
| D1 · Légende truquée | Drawful 2 (Jeu seul) | Jackbox | A |
| D2 · Devine mon dessin | Draw Together | Plato | B |
| D2 · Devine mon dessin | skribbl.io (Pictionary en ligne, 3 modes de mot) | skribbl.io | B |
| D3 · Atelier t-shirts | Tee K.O. (Pack 3) | Jackbox | B |
| D3 · Atelier t-shirts | Civic Doodle (Pack 4) | Jackbox | B |
| D3 · Atelier t-shirts | Champ’d Up (Pack 7) | Jackbox | B |
| D3 · Atelier t-shirts | Tee K.O. 2 (Pack 10) | Jackbox | B |
| D3 · Atelier t-shirts | Cookie Haus (Pack 11) | Jackbox | B |

## Fiche D1 · Légende truquée (clin d’œil à Drawful)

| Champ | Contenu |
|---|---|
| Jeux sources | Drawful (Pack 1), Drawful 2 (jeu seul), Drawful: Animate (Pack 8), Dirty Drawful (Naughty Pack) |
| Principe affiché | « Dessine ta consigne. Les autres inventent une fausse légende. Retrouve la vraie. » |
| Télé | Consigne de la manche, compte à rebours, puis chaque dessin en grand avec la liste mélangée des légendes, puis la révélation de l’auteur de chaque légende |
| Téléphone | Canevas tactile (trait, une couleur, annuler), puis champ de texte pour la fausse légende, puis choix de la légende qu’on croit vraie |
| Déroulé et minutage | Explication 15 s. Dessin simultané de tous, 45 s. Trois dessins sont ensuite joués (tirage parmi les joueurs) : fausse légende 20 s, vote 12 s, révélation 8 s, soit 40 s chacun. Résultats 15 s. Total : 15 + 45 + 3 × 40 + 15 = **195 s (3 min 15)** |
| Joueurs | Minimum 3, maximum 8. À 3 joueurs, chaque dessin n’a que 2 faussaires et 1 seul vote possible par légende : c’est jouable mais plat. À 8, on joue toujours 3 dessins ; les 5 autres sont montrés en galerie pendant les résultats |
| Classement | Vote pour la vraie légende : +2 au votant. Artiste : +1 par joueur qui trouve la vraie légende. Faussaire : +1 par vote reçu sur sa légende. Départage : nombre de joueurs trompés, puis nombre de bonnes légendes trouvées, puis tirage du serveur |
| Interactions | Le bluff est le jeu : on lit les légendes à voix haute, on se soupçonne, on rit des dessins |
| Contenu | Consignes absurdes à écrire : 40 pour le 31 (estimation, 3 par partie). Se renouvelle par les consignes. Version adulte (Dirty Drawful) : consignes à part, désactivées par défaut |
| Dépendances | Canevas tactile (Pointer Events), export du dessin en image légère (PNG réduit ou liste de traits), saisie de texte. Aucun audio, aucune API externe |
| Effort | **L** : le canevas, le transport des dessins et la galerie sont les points durs ; le reste est du vote |
| Risques | Dessin illisible sur petit écran (imposer un cadre carré et un trait épais) ; contenu choquant dessiné (pas de modération automatique possible, accepté en soirée privée) ; le joueur qui ne veut pas dessiner : bouton « je passe » qui lui donne un trait aléatoire |

## Fiche D2 · Devine mon dessin (clin d’œil à skribbl.io)

| Champ | Contenu |
|---|---|
| Jeux sources | skribbl.io, Draw Together (Plato) |
| Principe affiché | « Un joueur dessine un mot. Les autres le devinent en le tapant. » |
| Télé | Le dessin en direct, le nombre de lettres du mot, la liste des joueurs qui ont trouvé (sans le mot) |
| Téléphone | Dessinateur : le mot et le canevas. Devineurs : un champ de saisie, avec indice de lettres au bout de 20 s |
| Déroulé et minutage | Explication 15 s. Trois dessinateurs tirés au sort, chacun : choix du mot 3 s, dessin 35 s, révélation 5 s, soit 43 s. Résultats 15 s. Total : 15 + 3 × 43 + 15 = **159 s (2 min 39)**. On peut passer à 4 dessinateurs (3 min 25) |
| Joueurs | Minimum 3, maximum 8. À 3 joueurs, chacun dessine une fois et n’a qu’un ou deux devineurs ; à 8, trois dessinateurs sur huit, les autres devinent |
| Classement | Premier devineur +3, deuxième +2, suivants +1 (rang de réponse, pas de bonus de vitesse au dixième de seconde). Dessinateur : +1 par joueur qui trouve. Départage : nombre de mots devinés, puis rang moyen de réponse, puis tirage |
| Interactions | On commente à voix haute, on triche à voix haute (« c’est un chat »), on se moque du dessinateur |
| Contenu | Liste de mots : 150 mots en français pour le 31 (estimation) ; se renouvelle |
| Dépendances | Même canevas que D1, en plus diffusion des traits en direct vers la télé ; comparaison de texte tolérante aux accents et aux fautes légères |
| Effort | **M** si D1 existe (le canevas est réutilisé), **L** sinon |
| Risques | Réponses tapées à voix haute (triche permise par le cadre, signalée à l’écran comme un jeu) ; accents et pluriels refusés à tort ; le dessinateur écrit le mot : on peut le détecter par comparaison, la règle est connue de skribbl.io comme son point faible |

## Fiche D3 · Atelier t-shirts (clin d’œil à Tee K.O.)

| Champ | Contenu |
|---|---|
| Jeux sources | Tee K.O. (Pack 3), Tee K.O. 2 (Pack 10), Cookie Haus (Pack 11), Champ’d Up (Pack 7), Civic Doodle (Pack 4) |
| Principe affiché | « Dessine un motif, écris le slogan d’un autre. Le meilleur t-shirt gagne le duel. » |
| Télé | Silhouette de t-shirt avec motif et slogan assemblés, duels deux par deux, résultat de chaque duel |
| Téléphone | Canevas (35 s), puis champ de slogan à poser sur le dessin d’un autre (20 s), puis vote à deux boutons |
| Déroulé et minutage | Explication 15 s. Dessin 35 s. Slogan 20 s. Quatre duels (8 joueurs) de 8 s de vote et 6 s de révélation, soit 56 s. Résultats 15 s. Total : 15 + 35 + 20 + 56 + 15 = **141 s (2 min 20)**, auquel s’ajoutent 20 s de transitions : environ **2 min 40** |
| Joueurs | Minimum 4 (deux duels), maximum 8. À 3 joueurs, trop peu de votants par duel. Le nombre de duels suit le nombre de joueurs |
| Classement | Chaque duel gagné rapporte 2 points ; l’auteur du dessin et l’auteur du slogan se partagent le point. Départage : nombre de votes bruts reçus, puis tirage |
| Interactions | Voir son dessin habillé par le slogan d’un autre ; interdiction de voter pour son propre t-shirt |
| Contenu | Peu : 30 thèmes de départ (estimation), pas obligatoires. Se renouvelle surtout par les joueurs |
| Dépendances | Canevas de D1, assemblage dessin plus texte sur la télé, vote en duel |
| Effort | **L** : le croisement dessin et slogan entre joueurs et l’appariement des duels ajoutent de la logique par rapport à D1 |
| Risques | Longueur des duels à 8 joueurs (rester à 4 duels) ; slogans offensants ; groupe qui vote par amitié et non par humour |
