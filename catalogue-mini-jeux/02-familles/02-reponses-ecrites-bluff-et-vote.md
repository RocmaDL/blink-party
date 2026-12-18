# Famille 2 · Réponses écrites, bluff et vote

Mécanique commune : chaque joueur écrit une réponse sur son téléphone, la télé les affiche toutes, les joueurs votent. Deux variantes : le **bluff** (une vraie réponse cachée parmi des fausses, famille Fibbage) et le **duel d’humour** (la réponse la plus drôle gagne, famille Quiplash). Cette famille tient la majorité des jeux Jackbox et c’est la plus facile à renouveler par le contenu.

Durées et efforts : estimations de design (échelle S, M, L définie dans la famille 1).

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| R1 · Faux fait | Fibbage XL (Pack 1) | Jackbox | A |
| R1 · Faux fait | Fibbage 2 (Pack 2) | Jackbox | A |
| R1 · Faux fait | Fibbage 3 (Pack 4) | Jackbox | A |
| R1 · Faux fait | Fibbage 4 (Pack 9) | Jackbox | A |
| R1 · Faux fait | Fibbage (Jeu seul) | Jackbox | A |
| R2 · Faux mot | Dictionarium (Pack 6) | Jackbox | A |
| R3 · Duel de répliques | Quiplash XL (Pack 2) | Jackbox | A |
| R3 · Duel de répliques | Quiplash 2 (Pack 3) | Jackbox | A |
| R3 · Duel de répliques | Survive the Internet (Pack 4) | Jackbox | B |
| R3 · Duel de répliques | Mad Verse City (Pack 5) | Jackbox | B |
| R3 · Duel de répliques | Joke Boat (Pack 6) | Jackbox | B |
| R3 · Duel de répliques | Quiplash 3 (Pack 7) | Jackbox | A |
| R3 · Duel de répliques | Job Job (Pack 8) | Jackbox | B |
| R3 · Duel de répliques | Junktopia (Pack 9) | Jackbox | B |
| R3 · Duel de répliques | FixyText (Pack 10) | Jackbox | B |
| R3 · Duel de répliques | Doominate (Pack 11) | Jackbox | B |
| R3 · Duel de répliques | We Forgot a Card (Pack 12) | Jackbox | B |
| R3 · Duel de répliques | Quiplash (Jeu seul) | Jackbox | A |
| R3 · Duel de répliques | Deep Thots | Plato | B |
| R4 · Le juge du rire | Rock Card | Plato | B |
| R5 · Coupe-groupe | Split the Room (Pack 5) | Jackbox | B |

## Fiche R1 · Faux fait (clin d’œil à Fibbage)

| Champ | Contenu |
|---|---|
| Jeux sources | Fibbage XL (Pack 1), Fibbage 2 (Pack 2), Fibbage 3 (Pack 4), Fibbage 4 (Pack 9), Fibbage (jeu seul) |
| Principe affiché | « Complète le fait avec un mensonge crédible. Retrouve la vraie réponse parmi toutes. » |
| Télé | Question à trou, minuteur, puis la liste mélangée des réponses (vraie incluse), puis la révélation avec l’auteur de chaque mensonge |
| Téléphone | Champ de texte pour le mensonge (refusé s’il est identique à la vérité), puis liste de boutons pour choisir |
| Déroulé et minutage | Explication 15 s. Trois questions, chacune : écriture 30 s, vote 15 s, révélation 10 s, soit 55 s. Résultats 15 s. Total : 15 + 3 × 55 + 15 = **195 s (3 min 15)** |
| Joueurs | Minimum 3, maximum 8. À 3 joueurs, 3 réponses à départager seulement ; à 8, jusqu’à 9 propositions à lire, on limite l’écriture à 25 s pour garder le rythme |
| Classement | Trouver la vérité : +2. Tromper un joueur : +1 par vote reçu. Départage : nombre de joueurs trompés, puis nombre de bonnes réponses, puis tirage |
| Interactions | On lit les réponses à voix haute, on reconnaît le style de chacun, on se vexe d’avoir été trompé |
| Contenu | Questions à trou avec la vraie réponse : 40 pour le 31 (estimation). **Chaque fait doit être vérifié par une source avant d’entrer dans la liste** (ne rien inventer). Se renouvelle |
| Dépendances | Saisie de texte et normalisation (casse, accents, pluriel) pour détecter une réponse égale à la vérité. Aucune API externe |
| Effort | **M** : surtout la logique de mélange et de détection des doublons ; la même mécanique sert à R2 |
| Risques | Vérité trouvée par hasard (deux joueurs écrivent la vraie réponse : on la fusionne et on ne la compte qu’une fois) ; fait mal vérifié ; réponses offensantes ; saisie lente au téléphone (d’où 30 s) |

## Fiche R2 · Faux mot (clin d’œil à Dictionarium)

| Champ | Contenu |
|---|---|
| Jeux sources | Dictionarium (Pack 6) |
| Principe affiché | « Un mot rare s’affiche. Invente sa définition. Retrouve la vraie. » |
| Télé | Le mot, puis les définitions mélangées, puis la révélation |
| Téléphone | Champ de définition, puis choix |
| Déroulé et minutage | Explication 15 s. Trois mots de 30 s d’écriture, 15 s de vote et 10 s de révélation. Résultats 15 s. Total **195 s (3 min 15)**, identique à R1 |
| Joueurs | Minimum 3, maximum 8, comme R1 |
| Classement | Identique à R1 ; mêmes départages |
| Interactions | Idem R1, avec en plus le plaisir d’imiter le ton d’un dictionnaire |
| Contenu | 30 mots rares avec leur définition exacte, à tirer d’une source libre à vérifier (le dictionnaire choisi doit avoir une licence compatible). Se renouvelle lentement |
| Dépendances | Les mêmes que R1 |
| Effort | **S** une fois R1 écrit (même moteur, autre habillage) |
| Risques | Droits du dictionnaire source (à vérifier) ; mots trop connus ou trop obscurs |

## Fiche R3 · Duel de répliques (clin d’œil à Quiplash)

| Champ | Contenu |
|---|---|
| Jeux sources | Quiplash XL (Pack 2), Quiplash 2 (Pack 3), Quiplash 3 (Pack 7), Quiplash (jeu seul), Survive the Internet (Pack 4), Joke Boat (Pack 6), Job Job (Pack 8), Junktopia (Pack 9), FixyText (Pack 10), Doominate (Pack 11), We Forgot a Card (Pack 12), Mad Verse City (Pack 5), Deep Thots (Plato) |
| Principe affiché | « Deux joueurs répondent à la même phrase à compléter. Les autres votent pour la plus drôle. » |
| Télé | La phrase à compléter, puis chaque duel avec les deux réponses anonymes, le résultat du vote et les auteurs |
| Téléphone | Une ou deux phrases à compléter, champ de texte ; puis deux boutons de vote (absents pour les deux auteurs du duel) |
| Déroulé et minutage | Explication 15 s. Deux manches de : écriture 35 s, puis duels (4 à 8 joueurs : 4 duels de 8 s de vote et 4 s de révélation, soit 48 s). Résultats 15 s. Total : 15 + 2 × (35 + 48) + 15 = **196 s (3 min 16)**. À 3 joueurs : 3 duels d’un seul votant chacun, plus court |
| Joueurs | Minimum 3 (à 3, un seul votant par duel : départage fragile), recommandé 4 et plus, maximum 8. Chaque joueur écrit une réponse par manche |
| Classement | Vote gagné : +2 ; réponse plébiscitée à l’unanimité : +1 de bonus. Départage : total de votes bruts reçus, puis tirage. Un joueur qui ne répond pas perd son duel par forfait |
| Interactions | Lecture à voix haute, défense de sa réplique, rivalité directe entre deux joueurs |
| Contenu | 60 phrases à compléter pour le 31 (estimation, 4 par partie, donc 15 parties sans répétition). Se renouvelle. Les variantes de sources (rimes pour Mad Verse City, entretien pour Job Job, SMS pour FixyText) deviennent des **types de phrases**, pas des jeux séparés |
| Dépendances | Saisie de texte uniquement |
| Effort | **S à M** : le moteur de duels est simple ; l’appariement pour 3 à 8 joueurs demande un peu de soin |
| Risques | Réponses offensantes (accepté entre amis, prévoir un bouton « masquer cette réponse » sur la télé pour le chef de partie) ; duels déséquilibrés ; faute de frappe qui ruine une réplique |

## Fiche R4 · Le juge du rire (clin d’œil à Rock Card)

| Champ | Contenu |
|---|---|
| Jeux sources | Rock Card (Plato) |
| Principe affiché | « Le juge lit une phrase à trous. Chacun joue la carte la plus drôle de sa main. Le juge désigne la gagnante. » |
| Télé | La phrase, les cartes jouées en anonyme, la carte choisie et son auteur |
| Téléphone | Joueur : une main de 5 cartes. Juge : l’écran de choix des cartes jouées |
| Déroulé et minutage | Explication 15 s. Trois manches, un juge par manche : phrase 5 s, choix des cartes 15 s, choix du juge 12 s, révélation 6 s, soit 38 s. Résultats 15 s. Total : 15 + 3 × 38 + 15 = **144 s (2 min 24)** |
| Joueurs | Minimum 4, maximum 8. Avec 3, un seul joueur joue chaque manche. Trois juges sur huit joueurs : on tire d’abord ceux qui n’ont pas encore jugé dans la partie |
| Classement | Carte choisie : +3. Le juge reçoit 1 point par manche pour sa décision rendue à temps. Départage : nombre de cartes gagnantes, puis tirage |
| Interactions | Les joueurs jouent pour un seul spectateur dont ils connaissent les goûts : on flatte, on provoque |
| Contenu | **Lourd** : 40 phrases et 150 cartes de réponse originales (estimation). Se renouvelle par ajout de cartes |
| Dépendances | Saisie de texte inutile (les cartes sont écrites à l’avance), distribution de mains privées |
| Effort | **M** en développement, **L** en écriture de contenu |
| Risques | Humour noir d’un paquet écrit à la va-vite ; droits : le principe de cartes à trous est très répandu, écrire un contenu entièrement original |

## Fiche R5 · Coupe-groupe (clin d’œil à Split the Room)

| Champ | Contenu |
|---|---|
| Jeux sources | Split the Room (Pack 5) |
| Principe affiché | « Écris la fin d’un scénario qui divise la salle en deux moitiés égales. » |
| Télé | Début du scénario, puis chaque fin avec la jauge des « pour » et des « contre » |
| Téléphone | Champ de texte, puis une liste de fins avec deux boutons « j’accepte » et « je refuse » |
| Déroulé et minutage | Explication 15 s. Deux scénarios : écriture 30 s, vote simultané sur toutes les fins 35 s, révélation 20 s, soit 85 s. Résultats 15 s. Total : 15 + 2 × 85 + 15 = **200 s (3 min 20)** |
| Joueurs | Minimum 4 (assez de votants pour une jauge qui veut dire quelque chose), maximum 8 |
| Classement | Points selon l’écart à 50 % de « pour » : 3 si écart nul, 2 si au plus 1 vote, 1 si au plus 2. Départage : écart cumulé le plus faible, puis tirage |
| Interactions | On voit instantanément qui a refusé quoi ; la discussion qui suit fait le jeu |
| Contenu | 25 débuts de scénario (estimation) ; se renouvelle |
| Dépendances | Saisie de texte, vote multiple |
| Effort | **S à M** |
| Risques | Un joueur vote par principe contre un autre ; échelle de points à tester ; les fins qui se ressemblent |
