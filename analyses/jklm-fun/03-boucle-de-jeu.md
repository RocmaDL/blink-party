# 03 Boucle de jeu

## Déroulé commun
1. Arrivée sur la page, saisie du pseudo (2 à 20 caractères) [S1].
2. Création d’une salle (publique ou privée, nom de 2 à 30 caractères) ou entrée par code à 4 lettres [S1].
3. Dans la salle, le chef de partie (« party leader ») règle les options et lance [S2].
4. Partie, puis retour à la salle d’attente, où le jeu peut être changé par vote (sélecteur) [S3], [S12].

## BombParty
- Une bombe passe de joueur en joueur. Un fragment de mot (syllabe ou suite de lettres) s’affiche ; le joueur doit taper un mot valide qui le contient avant l’explosion [S2], [S6].
- Minuterie : valeur aléatoire initiale entre 10 et 30 secondes ; après un mot valide, si le temps restant est inférieur au minimum de tour (5 secondes par défaut), il est ramené à ce minimum. Après une explosion, nouvelle valeur aléatoire [S2].
- Vies : le joueur qui fait exploser la bombe perd une vie. Utiliser toutes les lettres bonus affichées à droite fait gagner une vie. Minimum et maximum de vies réglés par le chef de partie [S2]. Un guide secondaire cite 2 à 8 vies au départ [S6].
- Victoire : dernier joueur en vie [S6].
- Hasard et habileté : le fragment est tiré au hasard (hasard fort), mais la maîtrise du vocabulaire et la vitesse de frappe dominent. Rattrapage : la minuterie courte réinitialisée à 5 s protège contre l’attente, pas contre un fragment difficile ; le gain de vie par lettres bonus est le seul mécanisme de retour.

## PopSauce
- Chaque manche présente un défi (image, texte, extrait) ; tous les joueurs tapent leur réponse en parallèle ; plus on répond vite, plus on marque ; le premier à l’objectif de points gagne [source secondaire non officielle : S13]. Barème exact : non trouvé.
- Choix du contenu par filtres de tags (union, intersection, différence) ; par défaut, défis « Mainstream » moins « Hard » [S2].

## Durée (estimation)
Aucune durée officielle n’a été trouvée. Estimation reposant sur les réglages documentés.

| Jeu | Donnée documentée | Hypothèse | Durée estimée |
|---|---|---|---|
| BombParty, tour | minuterie 10 à 30 s au départ, minimum 5 s [S2] | un tour réussi dure 3 à 8 s (hypothèse) | 3 à 30 s par tour |
| BombParty, partie | vies réglables | 6 joueurs, 3 vies, ~25 % d’échecs : environ 70 tours (hypothèse) | environ 6 à 10 min |
| PopSauce, défi | temps par défi : non trouvé | non estimé | non trouvé |
| PopSauce, partie | objectif de points réglable : non trouvé | non estimé | non trouvé |

Méthode BombParty : nombre de tours ≈ (joueurs × vies) / taux d’échec, multiplié par la durée moyenne d’un tour, plus environ une minute hors jeu (lobby, résultats). Moyenne et médiane d’une partie : non calculables sans durée par défaut ni mesure ; à mesurer en jouant 10 parties.
