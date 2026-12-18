# 03 Boucle de jeu

## Déroulé
1. Choix du pseudo et de l’avatar, puis « Play! » (salle publique) ou « Create Private Room » [S1].
2. Une partie compte plusieurs manches ; **à chaque manche, chaque joueur dessine une fois** [S1].
3. Tour : le dessinateur choisit un mot parmi 1 à 5 propositions (3 par défaut d’après [S2]) ; il dessine ; les autres devinent dans le chat ; des lettres sont révélées au fil du temps selon le nombre d’indices (0 à 5) [S1], [S2].
4. Fin du tour : le mot est dévoilé, les scores sont affichés.
5. Fin de partie : le plus de points gagne [S1].

## Scoring
Principe officiel : plus on devine vite, plus on marque ; le dessinateur marque selon le nombre de joueurs qui devinent [S2], [S5]. **Formule exacte du jeu : non trouvée.** Une formule publiée par un clone open source (non officielle) : 100 + 400 × temps restant / temps total, moins 25 par joueur ayant déjà trouvé, minimum 50 ; dessinateur : 50 par joueur ayant trouvé [S4]. Ne pas la présenter comme la règle de skribbl.io.

## Hasard et habileté
Hasard : choix des mots proposés, ordre de passage. Habileté : qualité de dessin, vocabulaire, vitesse de frappe. Rattrapage : le dessinateur marque aussi, donc un bon dessin rapporte même à un joueur lent en devinette ; pas de mécanisme de rattrapage explicite. Les premiers à deviner sont avantagés [S2].

## Durée (estimation)
Réglage par défaut d’une salle publique (source faible, brouillon d’utilisateur citant le wiki) : 8 joueurs, 80 s, 3 manches [S3].

Méthode : nombre de tours = joueurs × manches. Durée d’un tour = durée réelle de dessin + temps hors dessin. Hypothèses (non mesurées) : le tour s’arrête avant la limite quand tous ont deviné, durée réelle ≈ 75 % de la limite ; hors dessin ≈ 15 s (choix du mot et écran de score). Durée d’une partie = tours × (0,75 × limite + 15 s).

| Joueurs | Limite de dessin | Manches | Durée limite pure | Durée estimée |
|---|---|---|---|---|
| 4 | 80 s | 3 | 16 min | 15 min |
| 8 | 80 s | 3 | 32 min | 30 min |
| 12 | 80 s | 3 | 48 min | 45 min |
| 4 | 30 s | 3 | 6 min | 7,5 min |
| 8 | 60 s | 3 | 24 min | 24 min |
| 8 | 120 s | 3 | 48 min | 42 min |

Sur 12 scénarios (4, 8, 12 joueurs × limites 30, 60, 80, 120 s, 3 manches) : **moyenne 27,8 min, médiane 23,2 min**, plage 7,5 à 63 min. Durée d’un tour : 22 s (limite 30 s) à 105 s (limite 120 s). Ces chiffres sont des estimations calculées, pas des mesures.
