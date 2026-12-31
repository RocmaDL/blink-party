# Audit de Blink Party, 29 décembre 2026

Deuxième audit, sur le jeu tel qu’il est après les retours de soirée du 28 décembre et le retour vocal sur la Roulette, la caméra et la carte. Cette fois, les défauts trouvés ont été corrigés dans la foulée.

## Le verdict

**Le jeu est prêt pour une vraie partie de test avant le 31.** Les règles tiennent : 520 parties simulées en entier, sans une seule anomalie. Les défauts trouvés étaient ailleurs, dans ce que les simulations ne voient pas : un téléphone qui se verrouille, une télé qu’on recharge, un joueur qui s’en va.

Les quatre plus gênants, tous corrigés :

1. **Le téléphone figé après un verrouillage.** Il avait l’air connecté, mais chaque appui se perdait.
2. **La partie à trois quand quelqu’un part.** Quatre mini-jeux joués pour rien, puis plus aucun jusqu’au podium.
3. **La reprise après une coupure.** Le premier joueur revenu faisait partir le mini-jeu sans les autres.
4. **La télé noire ou bloquée sur « Chargement »** après un rechargement en plein mini-jeu.

Ce que personne ne sait encore : si la version actuelle est amusante et claire. **Aucune partie entre humains n’a été jouée dessus.** Les dernières datent des 26 et 27 décembre.

## Ce que j’ai fait, et ce que ça vaut

| Source | Ce qu’elle prouve | Sa limite |
|---|---|---|
| 520 parties simulées de 90 minutes, de 3 à 8 joueurs | Règles, durées, équilibre | Des bots, pas des gens. Jouées avant les derniers correctifs, puis 6 autres après, sans anomalie non plus |
| Cinq relectures du code, chaque point vérifié ensuite dans le code | Une trentaine de défauts réels | Une relecture ne trouve pas tout |
| 2 120 essais du serveur, 592 du site, 15 du son, lint et types | Pas de régression connue | Ne disent rien du plaisir |
| 14 scénarios joués sur les vrais écrans, dans un navigateur : partie entière, pause, bots, départs, retours, paris, panne de la 3D | Les écrans s’enchaînent vraiment | Télé et téléphones simulés sur le même PC, mini-jeux sautés dans la partie entière |
| Une partie entière avec deux coupures et trois téléphones en veille | La partie se termine, sans anomalie | Accélérée 25 fois |
| 340 extraits Apple et 115 vidéos YouTube interrogés | Tous répondaient cette nuit | Ils peuvent disparaître |

Les lectures « adulte » et « jeune » plus bas restent les miennes. Personne n’a été observé.

---

# 1. Ce qui a été corrigé

## Quand un joueur part, revient ou verrouille son téléphone

- **Connexion morte au réveil.** Le téléphone demande maintenant au serveur s’il est toujours là. Sans réponse en 2,5 secondes, il se reconnecte seul.
- **Son coupé après un verrouillage sur iPhone.** Il doit revenir au premier appui. Corrigé dans le code, pas essayé sur un vrai iPhone.
- **Partie à trois.** Si un joueur manque depuis un tour entier, le mini-jeu est sauté et la télé dit pourquoi. Au bout de 4 tours, un bot prend sa place.
- **Quitter, puis panne du serveur.** Le joueur parti ressuscitait, et redevenait Capitaine.
- **Quitter avant d’avoir choisi son prénom.** Un « Joueur 4 » automatique entrait dans la partie, impossible à retirer.
- **Bot de remplacement.** Il finissait dernier du mini-jeu, même en le gagnant.
- **Écran des résultats.** Il couronnait un joueur parti, puis les récompenses disaient le contraire.
- **Reprise après une coupure.** Le mini-jeu attend toute la table, 15 secondes au plus après le premier retour.

## À la télé

- L’écran de chargement ne cache plus un mini-jeu en cours. Mesuré après un rechargement : moins de 0,1 seconde, contre plus de 3 avant.
- Le rideau ne peut plus rester fermé.
- Blind test : toucher la télé relance un extrait bloqué, et la panne d’un extrait ne dévoile plus les indices du suivant.
- Balade : couper le son depuis le téléphone coupe aussi la vidéo, et la rue ne s’entend plus avant l’ouverture du rideau.
- Ça va sauter : l’explosion s’éteint sous les résultats au lieu de les couvrir.

## Sur la carte du téléphone

Elle annonçait des cases fausses dans quatre cas : après un Demi-tour, avec deux dés, avec un Dé choisi, et pendant le déplacement. Elle suit maintenant le vrai prochain dé. Elle ne promet plus de duel avant leur ouverture, ni contre un joueur en veille.

## Dans les mini-jeux et les paris

- **Blind test.** Le bon artiste compte même avec une autre de ses chansons (« Queen, We Will Rock You »). Le titre exact d’une chanson de film donne enfin son bonus.
- **Roulette à tartes.** Les gadgets étaient bloqués pendant tout l’entraînement, alors que la télé disait de les essayer.
- **Compte juste.** La télé n’attend plus un joueur parti.
- **Tout pour ma pomme.** Une manche coupée pendant la révélation compte quand même.
- **Paris.** On pouvait miser deux fois les mêmes pièces pendant que le dé roulait.

## Sécurité

Le risque est faible, tout se passe sur le Wi-Fi de la maison. Trois portes sont fermées : créer une fausse partie depuis le réseau, bloquer la sauvegarde avec un caractère invisible dans un prénom, et envoyer une couleur inventée.

---

# 2. Le rythme

| Joueurs | Durée d’une partie prévue pour 90 minutes | Temps entre deux tours, hors mini-jeu |
|---|---|---|
| 3 | 64 min | 1 min 33 |
| 4 | 69 min | non relevé |
| 6 | 80 min | non relevé |
| 8 | 86 min | 3 min 35 |

Ce sont des bots : avec des gens qui parlent, compter plus long.

**Attente dans les mini-jeux.** Le téléphone n’a rien à proposer entre la moitié et les trois quarts du temps. Regarder la télé fait partie du jeu, donc ce n’est pas forcément de l’ennui. Les attentes d’affilée les plus longues :

| Mini-jeu | Durée moyenne | Plus longue attente, à 3 | À 8 |
|---|---|---|---|
| Compte juste | 2 min 07 | 19 s | 21 s |
| Tout pour ma pomme | 1 min 54 | 22 s | 26 s |
| Mème pas peur | 4 min 10 | 28 s | 25 s |
| Roulette à tartes | 2 min 56 | 20 s | 28 s |
| Blind test | 6 min 26 | 28 s | 31 s |
| Ça va sauter | 2 min 53 | 29 s | **78 s** |
| Balade ministère | 5 min 22 | 80 s | **91 s** |
| Trait pour trait | 6 min 33 | 96 s | 119 s, surestimé : les bots devinent mal |

À huit, **Ça va sauter** reste celui où un éliminé attend le plus. Il dure deux fois moins longtemps qu’avant, ce qui limite la casse.

# 3. L’équilibre

**Les Blinks filants changent souvent le vainqueur à grande table.**

| Joueurs | Parties où ils changent le vainqueur | Blinks par joueur à la fin |
|---|---|---|
| 3 | 12 % | 2,3 |
| 4 | 18 % | 1,6 |
| 5 | 28 % | 1,3 |
| 6 | 33 % | 1,0 |
| 8 | **44 %** | 0,7 |

La limite que le projet s’était donnée était d’une partie sur trois. Le choix « toujours 3 Blinks filants » vient de toi, je n’y ai donc pas touché. À huit, passer à deux serait la correction la plus simple.

Le reste est sain : les paris ne ruinent ni n’enrichissent personne, et les événements Chaos tombent 2 à 4 fois par partie.

---

# 4. L’adulte qui joue de temps en temps

**Ce qui a changé pour lui.** Une voix explique, un film présente chaque jeu, un essai pour rien précède la vraie partie. Les règles s’ouvrent peu à peu au lieu d’arriver toutes ensemble. C’était son plus gros problème la veille.

**Ce qui peut encore le perdre.**

- **Le vocabulaire.** Blink, Blink filant, Citerne, Pousse, Tournesol, Crépuscule : beaucoup de mots propres au jeu.
- **Ça va sauter.** Chercher un mot, le taper et être regardé pendant que le son monte. C’est voulu, et ce sera trop pour certains.

**Mon pronostic.** Il peut suivre une partie sans quelqu’un qui connaît déjà le jeu. À vérifier en premier avec de vraies personnes.

# 5. Le jeune habitué aux jeux rapides

**Ce qui a changé pour lui.** La Roulette et Ça va sauter durent moins de 3 minutes, la bombe fait vraiment monter la pression, et la carte montre d’un coup d’œil les raccourcis à portée de son dé.

**Ce qui peut encore le perdre.**

- **La Balade et Trait pour trait à huit.** Plus d’une minute sans rien toucher.
- **Une fin renversée** par les Blinks filants, presque une partie sur deux à huit.
- **Les films**, dès la deuxième partie. Ils se passent quand les joueurs votent « Passer » au téléphone, il faut le leur dire.

**Mon pronostic.** Il reste dans le jeu jusqu’à cinq joueurs. À huit, l’attente redevient le risque principal.

---

# 6. Ce qui reste

## Avant le 31

| Quoi | Pourquoi |
|---|---|
| **Une vraie partie de test, à trois au moins** | Rien ne la remplace : son, lecture à 3 mètres, compréhension |
| Lancer la soirée avec `scripts/soiree.sh` | L’adresse écrite dans `.env` n’est plus la bonne, le script la recalcule |
| Réserver l’adresse du PC sur la box | Sinon le QR code peut changer d’un jour à l’autre |
| Verrouiller puis rouvrir un vrai iPhone et un vrai Android en pleine partie | La reprise et le son n’ont été essayés que dans un navigateur |
| Vérifier Internet | Le Blind test et la Balade en ont besoin. Mème pas peur aussi, avec quelques images de secours |

## À décider par toi

- **Combien de Blinks filants à huit joueurs** : toujours 3, ou 2 ?

## Laissé de côté, et pourquoi

- **Quatre alertes de sécurité** dans une bibliothèque de base de données. Elles concernent MySQL, que le jeu n’utilise pas, et la mise à jour casserait le code. Après le 31.
- **Remplir la salle d’attente de faux joueurs.** Possible pour quelqu’un déjà sur ton Wi-Fi et décidé à nuire. Le corriger toucherait à l’entrée des joueurs, trop risqué deux jours avant.
- **Les critères humains des fiches de mini-jeu.** Toujours vides, seule une vraie partie peut les remplir.
