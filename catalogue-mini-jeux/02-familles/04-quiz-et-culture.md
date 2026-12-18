# Famille 4 · Quiz et culture

Mécanique commune : la télé pose une question ou un défi, chaque téléphone répond en un geste (choix, nombre, texte court). C’est la famille qui se renouvelle le plus par son contenu et celle qui coûte le moins à développer.

Règle de design pour tous les mini-jeux de la famille : le bonus de rapidité est **plafonné** (un seul point de bonus pour une réponse dans la première moitié du temps) pour ne pas en faire un jeu de réflexes. Durées et efforts : estimations de design.

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| Q1 · Quiz éclair | Quiz télévisé de Wario (Wario’s Buzzer Beater) | Super Mario Party Jamboree | B |
| Q1 · Quiz éclair | Quiz Show (Quiz Show) | Everybody 1-2-Switch! | B |
| Q1 · Quiz éclair | You Don’t Know Jack 2015 (Pack 1) | Jackbox | B |
| Q1 · Quiz éclair | Lie Swatter (Pack 1) | Jackbox | A |
| Q1 · Quiz éclair | You Don’t Know Jack: Full Stream (Pack 5) | Jackbox | B |
| Q1 · Quiz éclair | YDKJ Classic (Jeu seul) | Jackbox | B |
| Q1 · Quiz éclair | PopSauce | JKLM.fun | B |
| Q1 · Quiz éclair | Kculture | K-Games | B |
| Q2 · Tour du monde | Géoquizz | K-Games | B |
| Q3 · Frise et classement | Quixort (Pack 9) | Jackbox | B |
| Q3 · Frise et classement | Timejinx (Pack 10) | Jackbox | B |
| Q4 · Quiz à vies | Trivia Murder Party (Pack 3) | Jackbox | B |
| Q4 · Quiz à vies | Trivia Murder Party 2 (Pack 6) | Jackbox | B |
| Q4 · Quiz à vies | Trivia Murder Party 3 (Jeu seul) | Jackbox | B |
| Q5 · Blind test | aucun (piste du PRD) | PRD | B |

## Fiche Q1 · Quiz éclair (clin d’œil à You Don’t Know Jack)

| Champ | Contenu |
|---|---|
| Jeux sources | You Don’t Know Jack 2015 (Pack 1), You Don’t Know Jack: Full Stream (Pack 5), YDKJ Classic (jeu seul), Lie Swatter (Pack 1), Quiz Show (Everybody 1-2-Switch!), Quiz télévisé de Wario (Jamboree), PopSauce (JKLM.fun), Kculture (K-Games) |
| Principe affiché | « Réponds juste. Un coup bas peut raccourcir le temps d’un adversaire. » |
| Télé | La question, un décompte, les 4 choix, puis la bonne réponse et les scores |
| Téléphone | 4 boutons (ou vrai/faux pour la variante Lie Swatter) ; un bouton « coup bas » utilisable une fois par partie |
| Déroulé et minutage | Explication 15 s. 10 questions de 12 s de réponse et 4 s de correction, soit 16 s chacune. Résultats 15 s. Total : 15 + 10 × 16 + 15 = **190 s (3 min 10)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Bonne réponse : +2, +1 de bonus si donnée dans les 6 premières secondes. Coup bas reçu : temps ramené à 6 s pour la victime sur cette question. Départage : nombre de bonnes réponses, puis temps cumulé de réponse, puis tirage |
| Interactions | Le coup bas, les commentaires sur les mauvaises réponses, les divergences sur les questions litigieuses |
| Contenu | 120 questions pour le 31 (estimation, 10 par partie). Se renouvelle. **Chaque réponse doit être vérifiée** ; mélanger culture générale, cinéma, géographie, bêtises |
| Dépendances | Aucune API externe (la variante « image » de PopSauce demande des images libres) |
| Effort | **S** : le meilleur candidat pour valider le contrat de mini-jeu |
| Risques | Questions mal écrites ou à réponse contestable ; quiz perçu comme un test de connaissances : mélanger les niveaux ; les joueurs qui dominent par culture |

## Fiche Q2 · Tour du monde (clin d’œil à Géoquizz)

| Champ | Contenu |
|---|---|
| Jeux sources | Géoquizz (K-Games) |
| Principe affiché | « Un drapeau, une capitale ou un pays à placer sur la carte. » |
| Télé | Drapeau ou nom, puis la carte avec les réponses de chacun |
| Téléphone | Carte tactile pour placer un point, ou choix de réponse |
| Déroulé et minutage | 15 + 8 × (15 + 5) + 15 = **190 s (3 min 10)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Distance au bon pays pour les cartes (proximité), bonne réponse pour les autres. Départage : distance cumulée, puis tirage |
| Interactions | Chamailleries sur les frontières |
| Contenu | Fonds de carte, drapeaux et capitales à rassembler : 100 pays, assets libres à vérifier |
| Dépendances | Fond de carte vectoriel libre de droits, hit-test des pays |
| Effort | **L** pour la carte tactile ; **S** en version choix simple |
| Risques | Sensibilité politique de certaines frontières, carte tactile peu précise sur petit écran |

## Fiche Q3 · Frise et classement (clin d’œil à Timejinx et Quixort)

| Champ | Contenu |
|---|---|
| Jeux sources | Timejinx (Pack 10), Quixort (Pack 9) |
| Principe affiché | « Place cet événement dans le temps, ou classe ces quatre choses de la plus petite à la plus grande. » |
| Télé | L’événement ou les quatre éléments, puis la bonne réponse avec les estimations de tous |
| Téléphone | Curseur d’année ou liste à ordonner par glisser-déposer |
| Déroulé et minutage | Explication 15 s. 6 manches de 20 s de réponse et 8 s de révélation. Résultats 15 s. Total : 15 + 6 × 28 + 15 = **198 s (3 min 18)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Écart à la bonne année ou nombre d’éléments bien placés ; plus c’est proche, plus on marque. Départage : écart cumulé, puis tirage |
| Interactions | Débats sur « c’était avant ou après ? » ; la télé montre toutes les estimations d’un coup |
| Contenu | 60 événements datés ou 40 listes à classer (estimation), tous vérifiés |
| Dépendances | Curseur tactile, glisser-déposer |
| Effort | **S à M** |
| Risques | Faits à dater avec précision ; le classement par glisser sur mobile est fragile (prévoir des flèches) |

## Fiche Q4 · Quiz à vies (clin d’œil à Trivia Murder Party)

| Champ | Contenu |
|---|---|
| Jeux sources | Trivia Murder Party (Pack 3), Trivia Murder Party 2 (Pack 6), Trivia Murder Party 3 (jeu seul) |
| Principe affiché | « Une mauvaise réponse coûte une vie. Les éliminés pourrissent la vie des survivants. » |
| Télé | Question, vies de chacun, nuisances envoyées |
| Téléphone | 4 boutons ; une fois éliminé, choix d’une nuisance (réduire le temps, brouiller les choix) à envoyer à un survivant |
| Déroulé et minutage | Explication 15 s. 8 questions de 10 s et 5 s de correction. Résultats 15 s. Total : 15 + 8 × 15 + 15 = **150 s (2 min 30)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Ordre d’élimination ; ceux qui restent à la fin sont classés par bonnes réponses. Départage : bonnes réponses, puis temps cumulé, puis tirage |
| Interactions | Les éliminés ne s’ennuient pas : ils agissent sur les autres |
| Contenu | Mêmes questions que Q1 (mutualisation) |
| Dépendances | Aucune |
| Effort | **M** |
| Risques | Nuisances qui rendent injouable ; les mini-jeux d’élimination de la source sont volontairement absents (action) |

## Fiche Q5 · Blind test (piste du PRD, sans jeu source)

| Champ | Contenu |
|---|---|
| Jeux sources | **Aucun dans les huit dossiers.** Piste du PRD ; la réponse sur téléphone ressemble à Quiz Show et PopSauce |
| Principe affiché | « La télé joue un extrait. Retrouve le titre. » |
| Télé | Extrait audio de 10 à 15 s, 4 propositions, puis la réponse et la pochette |
| Téléphone | 4 boutons de choix |
| Déroulé et minutage | Explication 15 s. 7 extraits de 15 s d’écoute et de réponse, 5 s de révélation. Résultats 15 s. Total : 15 + 7 × 20 + 15 = **170 s (2 min 50)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Comme Q1 |
| Interactions | On chante, on proteste, on devine par la voix |
| Contenu | 80 extraits via une source d’extraits autorisée (**à vérifier**, par exemple l’API Deezer : disponibilité, conditions d’utilisation et accès depuis un navigateur ne sont pas vérifiés dans ce dossier) |
| Dépendances | **Audio sur la télé** (la lecture automatique exige un geste préalable de l’utilisateur sur le navigateur de la télé), API externe d’extraits, connexion Internet stable |
| Effort | **M**, avec risque élevé sur la source des extraits |
| Risques | Droits et conditions d’utilisation de l’API ; extraits indisponibles ou non lisibles sur le navigateur de la télé ; musiques mal connues du groupe ; coupure du réseau |
