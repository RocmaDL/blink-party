# Famille 6 · Mots et lettres

Mécanique commune : trouver, écrire ou deviner des mots à partir d’une contrainte affichée sur la télé. Tous les jeux de cette famille demandent une **liste de mots française** (dictionnaire) pour valider les saisies, sauf M3 et M5.

Durées et efforts : estimations de design. Question ouverte : source du dictionnaire (licence à vérifier).

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| M1 · Fragment de mot | BombParty | JKLM.fun | B |
| M2 · Grille à mots | Wordbox | Plato | B |
| M3 · Mêmes mots | Word Spud (Pack 1) | Jackbox | B |
| M3 · Mêmes mots | MegaPals (Pack 12) | Jackbox | B |
| M4 · Mot mystère | Spelldown | Plato | B |
| M5 · Devine sans le dire | Blather ’Round (Pack 7) | Jackbox | B |

## Fiche M1 · Fragment de mot (clin d’œil à BombParty)

| Champ | Contenu |
|---|---|
| Jeux sources | BombParty (JKLM.fun) |
| Principe affiché | « Tape un mot qui contient le fragment avant que la mèche ne brûle. Trois vies. » |
| Télé | Le fragment (par exemple « ION »), une mèche qui brûle, les vies de chacun |
| Téléphone | Champ de saisie, validation, vies restantes |
| Déroulé et minutage | Explication 15 s. 8 manches simultanées de 12 s : chaque joueur tape un mot valide ; qui échoue perd une vie. Résultats 15 s. Total : 15 + 8 × 15 + 15 = **150 s (2 min 30)**. Le tour par tour de la source est abandonné (8 joueurs attendraient trop) |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Ordre d’élimination ; survivants classés par mots valides tapés. Départage : mots valides, puis plus long mot, puis tirage |
| Interactions | Peu, sauf les cris de la salle ; on peut gêner : un mot déjà tapé par un autre est refusé (« pris ») |
| Contenu | Dictionnaire français complet (source et taille à déterminer), fragments de 2 à 3 lettres générés et filtrés |
| Dépendances | Dictionnaire embarqué côté serveur, clavier mobile |
| Effort | **M** |
| Risques | Mots absents du dictionnaire (frustration, source du jeu original) ; triche par recherche en ligne ; clavier mobile et correcteur automatique |

## Fiche M2 · Grille à mots (clin d’œil à Boggle, via Wordbox)

| Champ | Contenu |
|---|---|
| Jeux sources | Wordbox (Plato) |
| Principe affiché | « Trouve le plus de mots dans la grille. Un mot trouvé par un autre ne compte pas. » |
| Télé | La grille de lettres, le compteur de mots de chacun sans les mots, puis la révélation des mots uniques |
| Téléphone | La grille, glissement du doigt pour former un mot |
| Déroulé et minutage | Explication 15 s. Deux grilles de 60 s de jeu et 15 s de révélation. Résultats 15 s. Total : 15 + 2 × 75 + 15 = **180 s (3 min)** |
| Joueurs | Minimum 3, maximum 8 (source : 2 à 4) |
| Classement | Un mot trouvé par un seul joueur rapporte sa longueur ; un mot trouvé par plusieurs ne rapporte rien. Départage : nombre de mots uniques, puis tirage |
| Interactions | La révélation des mots que personne d’autre n’a trouvés |
| Contenu | Grilles générées aléatoirement (renouvelable à l’infini) |
| Dépendances | Dictionnaire, glissement tactile |
| Effort | **M** |
| Risques | Grilles pauvres en mots, glissement imprécis sur petit écran, accents |

## Fiche M3 · Mêmes mots (clin d’œil à MegaPals et Word Spud)

| Champ | Contenu |
|---|---|
| Jeux sources | MegaPals (Pack 12), Word Spud (Pack 1) |
| Principe affiché | « Écris des mots qui évoquent le mot affiché. Tu marques pour chaque mot que quelqu’un d’autre a aussi écrit. » |
| Télé | Le mot, le minuteur, puis les listes avec les coïncidences en surbrillance |
| Téléphone | Saisie de mots un par un |
| Déroulé et minutage | Explication 15 s. 4 mots : saisie 25 s, révélation 12 s, soit 37 s. Résultats 15 s. Total : 15 + 4 × 37 + 15 = **178 s (2 min 58)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | +1 par mot partagé avec au moins un autre joueur. Bonus pour la paire de joueurs qui a le plus de mots communs. Départage : mots partagés, puis tirage |
| Interactions | On découvre qui pense comme qui |
| Contenu | 80 mots de départ ; se renouvelle |
| Dépendances | Saisie de texte, normalisation (accents, pluriels) |
| Effort | **S** |
| Risques | Réponses trop génériques qui se recoupent par hasard ; orthographe |

## Fiche M4 · Mot mystère (clin d’œil à Wordle, via Spelldown)

| Champ | Contenu |
|---|---|
| Jeux sources | Spelldown (Plato) |
| Principe affiché | « Trouve le mot de 5 lettres en 6 essais. Même mot pour tous. » |
| Télé | Progression de chacun sans les lettres |
| Téléphone | Grille et clavier |
| Déroulé et minutage | 15 + 150 + 15 = **180 s (3 min)** (150 s de jeu à partir de 6 essais) |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Nombre d’essais, puis temps total, puis tirage |
| Interactions | Presque aucune ; à améliorer |
| Contenu | 200 mots à 5 lettres |
| Dépendances | Dictionnaire |
| Effort | **M** |
| Risques | Jeu solitaire côte à côte, peu social : à ne garder que pour compléter |

## Fiche M5 · Devine sans le dire (clin d’œil à Blather ’Round)

| Champ | Contenu |
|---|---|
| Jeux sources | Blather ’Round (Pack 7) |
| Principe affiché | « Fais deviner un mot en remplissant des phrases à trous. Interdit d’utiliser le mot. » |
| Télé | Phrases à trous remplies, propositions des devineurs |
| Téléphone | Descripteur : le mot et des gabarits de phrases. Devineurs : champ de texte |
| Déroulé et minutage | 15 + 3 × 45 + 15 = **165 s (2 min 45)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Devineur rapide : +2 ; descripteur : +1 par devineur. Départage : tirage |
| Interactions | Rires sur les descriptions de travers |
| Contenu | 60 mots, gabarits à écrire |
| Dépendances | Saisie de texte |
| Effort | **M à L** (gabarits) |
| Risques | Interface de phrases à trous lourde sur mobile |
