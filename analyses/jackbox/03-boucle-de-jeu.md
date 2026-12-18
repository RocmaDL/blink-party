# 03. Boucle de jeu

## Soirée type (reconstitution)

1. Un joueur lance un pack sur la console ou le PC. Le menu liste cinq jeux ; le **VIP** (premier joueur connecté) choisit.
2. L’écran affiche un code de 4 lettres. Chacun ouvre jackbox.tv sur son téléphone, saisit le code et un pseudo [Support-start].
3. Les premiers connectés jouent ; les suivants deviennent public si le mode est actif (jusqu’à 10 000) [Support-start] [JG-Quiplash3].
4. Le VIP lance la partie. Un tutoriel court précède la première manche (peut être sauté selon les réglages, voir `07-controles-et-accessibilite.md`).
5. À la fin, écran de résultats, puis retour au menu pour un autre jeu ou rejouer.

Une soirée enchaîne en pratique plusieurs jeux d’un ou de plusieurs packs ; le nombre n’est pas documenté. Voir l’estimation ci-dessous.

## Structure d’une partie

La majorité des jeux d’écriture suivent la même structure : plusieurs manches de plus en plus valorisées, puis une manche finale à part. Exemple documenté : Quiplash 3 a deux manches normales puis « Thriplash », manche finale où chaque joueur donne trois réponses à un même prompt [JG-Quiplash3]. Fibbage 3 ajoute une manche finale à deux faits [W-PP].

## Manche type (écriture et vote)

1. Chaque joueur reçoit des consignes sur son téléphone et saisit une réponse avant la fin d’un minuteur.
2. L’écran partagé affiche les réponses en duel, anonymement.
3. Les autres joueurs (et le public) votent sur leur téléphone.
4. Points attribués, révélation de l’auteur, humour de l’animateur.

Les durées exactes des minuteurs varient d’un jeu à l’autre ; elles sont consignées par jeu dans `04-jeux/` quand elles ont été trouvées, sinon « non trouvé ».

## Scoring, vote, rattrapage

- Le score vient surtout du vote des pairs ; les mécanismes de rattrapage sont propres à chaque jeu (par exemple points multipliés en dernière manche, ou jeux où le dernier du classement joue avec l’hôte, comme Quiplash 3 en nombre impair [JG-Quiplash3]).
- Trivia Murder Party et ses suites éliminent les joueurs qui répondent mal ; des mini-jeux de survie peuvent les faire revenir [W-PP].
- Part de créativité contre part de hasard : forte créativité (écriture, dessin), hasard limité aux sujets tirés et à la roue de The Wheel of Enormous Proportions [W-PP]. Aucune mesure chiffrée trouvée.

## Durée (donnée prioritaire)

**Méthode.** (1) Reprendre la durée « Length » annoncée sur la page officielle de chaque jeu. (2) Quand la page indique 0 ou rien, poser une estimation étiquetée (Word Spud 12 min, Lie Swatter 10 min, trois jeux du Naughty Pack 15 min par analogie : durées de confiance faible). (3) Ajouter un temps hors jeu estimé.

**Périmètre.** 70 titres distincts : 63 jeux des packs (12 packs numérotés et Naughty Pack) plus 7 titres autonomes (Quiplash, Fibbage, Drawful 2, YDKJ Classic, Survey Scramble, TMP3, Fakin’ It XL). Quiplash 2 InterLASHional, le Party Starter et les jeux Netflix réutilisent des jeux déjà comptés.

**Résultats sur la durée annoncée d’une partie d’un jeu** (calcul : script sur les tableaux de `04-jeux/`).

| Indicateur | Valeur |
|---|---|
| Moyenne | 16,9 min |
| Médiane | 15 min |
| Mode | 15 min (38 jeux sur 70) |
| Minimum / maximum | 5 min (Dodo Re Mi) / 30 min (Tee K.O. selon sa page, 15 min sur la page du Party Starter ; Roomerang) |
| Répartition | 5 min : 1 ; 10 min : 4 ; 12 min : 1 ; 15 min : 38 ; 20 min : 21 ; 25 min : 3 ; 30 min : 2 |

**Temps hors jeu (estimation).** Connexion au salon, saisie des pseudos, tutoriel, choix du jeu : 5 à 10 minutes la première fois, 2 à 3 minutes ensuite. Aucune mesure officielle trouvée ; estimation d’analyste.

**Conclusion étiquetée.** Un jeu complet prend en moyenne environ 17 minutes annoncées, soit 20 à 25 minutes avec le temps hors jeu (estimation). Une soirée de trois jeux représente donc environ 1 h à 1 h 15 (estimation).
