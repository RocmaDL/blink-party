# Parier sur le dé des autres, et un dé qui ralentit

Conception du 23/12/2026, validée par Rocma et codée le 25/12/2026. Maquettes : `2026-12-23-paris-sur-le-de.jpg` (chiffres d’exemple).

## Pourquoi

Retour de Rocma après la partie du 22/12 : on s’ennuie pendant les lancers des autres. Au tour 4 de cette partie, à quatre, Rocma a attendu près d’une minute trente entre la fin de son tour et le mini-jeu.

But : chacun a quelque chose à gagner ou à perdre à chaque dé. À éviter : regarder deux écrans à la fois, allonger les tours, laisser les paris décider de la partie.

## Ce que Rocma a demandé

- Plusieurs niveaux de risque, dont un presque sûr qui rapporte peu.
- La mise que l’on veut, et un « tout miser ».
- Une série de bonnes réponses.
- Les pièces de la partie, celles du joueur. Pas de cagnotte à part.
- Un dé plus nerveux.

## Les règles

On parie sur le dé des autres, jamais sur le sien. Un appui sur un choix suffit, avec la mise affichée.

| Pari | Chances | Gain | Avec 5 pièces | Série |
| --- | --- | --- | --- | --- |
| Presque sûr : 2 ou plus | 5 sur 6 | 1 pièce par tranche de 5 misées | +1 | la garde, sans l’allonger |
| Une chance sur deux : 1, 2, 3 ou 4, 5, 6 | 3 sur 6 | la mise | +5 | l’allonge de 1 |
| Le bon chiffre | 1 sur 6 | 5 fois la mise | +25 | l’allonge de 1 |

- **Mise** : de 1 pièce à tout ce qu’on a. Elle reste réglée d’un dé à l’autre ; « Tout miser » revient à la mise d’avant au dé suivant.
- **Perdu** : la mise part. Elle coule dans la Citerne, jusqu’à son maximum de 40.
- **Série** : dès la troisième bonne réponse d’affilée, +3 pièces à chaque nouvelle. Une erreur remet la série à zéro. Ne pas parier ne la casse pas.
- **Presque sûr** : il faut miser au moins 5 pièces.
- **Zéro pièce** : une mise de 1 pièce est offerte, pour les deux autres paris. On ne reste jamais sans rien à faire.

## Le déroulé : un écran à la fois

1. **Téléphone.** « Au tour de Léa » : les paris s’ouvrent. Ils se ferment au lancer de Léa.
2. Les autres ont au moins 5 s pour parier. Si Léa lance avant, le dé attend la fin de ces 5 s, ou moins si tout le monde a parié ou passé.
3. **Télé.** « Regarde la télé » sur les téléphones. Le dé roule, ralentit et hésite sur les dernières faces. Si quelqu’un a tout misé, la carte en bas à gauche le dit.
4. Le dé s’arrête : gains et pertes s’affichent à côté de chaque joueur, dans la colonne de gauche.
5. **Téléphone.** Le résultat n’y apparaît qu’après l’arrêt du dé à la télé. Rien à faire, l’écran d’attente revient seul.

Le lancer garde sa durée de 3 s : le dé roule un peu plus longtemps et reste immobile un peu moins.

## Cas particuliers

| Cas | Règle |
| --- | --- |
| Dé double, second dé d’un événement | le pari compte sur le premier dé, encadré à la télé |
| Ancre | le pari compte sur la face du dé, pas sur le total divisé |
| Dé choisi | mises rendues, séries gardées |
| « Un dé pour tous » | pas de pari pendant ce tour, la valeur est connue |
| Dé d’ordre, duel | pas de pari |
| Pièces volées entre le pari et le lancer | la mise est ramenée à ce qui reste |
| Joueur absent, bot | ne parie pas |
| Pause | les paris restent ouverts et le dé attend la reprise |
| Serveur relancé, retour en arrière | le tour recommence : paris de ce dé à refaire, séries et pièces gardées ; une vieille partie reprend sans série |

## Pourquoi ces chiffres

Parties entières simulées avec le vrai moteur, des bots de même force et un seul parieur. À quatre, 300 parties par ligne : une part normale est de 25 %, à 5 points près.

| Façon de parier | Gagne | Finit dernier |
| --- | --- | --- |
| Ne parie pas | 24 % | 23 % |
| 5 pièces, une chance sur deux | 31 % | 23 % |
| Un peu de tout | 21 % | 28 % |
| Tout miser une fois que doubler paie un Blink | 30 % | 25 % |
| Tout miser au dernier tour si l’on n’est pas premier | 27 % | 37 % |
| Toujours tout, une chance sur deux (sans bonus de série) | 5 % | 67 % |
| Toujours tout sur le bon chiffre (sans bonus de série) | 1 % | 74 % |

À huit, 150 parties : 17 % de victoires pour « 5 pièces, une chance sur deux », pour une part normale de 12,5 %, à 6 points près.

**Écarté : une série qui multiplie les gains** (×1,5 puis ×2). Avec des mises libres, le parieur finissait avec plus de 1 300 pièces en moyenne dans deux des essais, à cause de quelques parties qui explosent. Le bonus fixe donne la même envie de continuer sans ce risque.

Limite : des bots ne disent pas si c’est amusant. Les gains et le bonus vont dans `reglages.json`, pour les changer après une vraie partie.

## Autres solutions regardées

- **Un dé plus nerveux seulement** : simple, mais n’occupe que celui qui joue. Repris ici en complément.
- **Un mini-jeu à part sur le téléphone** : occupe bien, mais détourne du plateau et crée le problème des deux écrans.

## Ce qui change dans le code

- **Contrat** : `packages/shared/src/paris.ts` (gains, choix, ce que voit le téléphone).
- **Serveur** : un module `paris-moteur.ts` (ouvrir, parier, fermer, régler), appelé par `tour-joueur.ts` ; une action `parier` ; champs facultatifs dans l’état public (qui a parié, résultats, « tout miser ») et privé (mon pari, ma série).
- **Téléphone** : l’écran d’attente devient l’écran de pari pendant l’annonce et le choix du joueur actif.
- **Télé (Godot)** : ralenti du dé, gains dans la colonne, phrase « mise tout ».
- **Choix faits en codant** : « mise tout » ne s’annonce qu’à partir de 5 pièces ; la toute première fois, la télé explique la règle et les paris n’ouvrent qu’après ; un bouton « Je passe » libère le dé plus tôt ; une vibration courte prévient quand les paris ouvrent.
- **Le reste** : une page de règle à la première ouverture des paris, le PRD, `DESIGN.md` et l’outil de secours.

## Essais prévus

Gains de chaque pari, mises limites (0, 1, tout), série, chaque cas particulier, secret des paris avant le lancer, résultat jamais au téléphone avant la télé, sauvegarde et reprise, partie complète avec des téléphones simulés.
