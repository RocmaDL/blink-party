# Catalogue des mini-jeux adaptables pour Blink Party

Catalogue établi le 18 décembre 2026 à partir des huit dossiers d’analyse de `analyses/`. Il passe en revue **341 jeux**, les classe en A, B ou C, regroupe les A et B en **11 familles de mécaniques** et propose **41 mini-jeux Blink** (fiches complètes). Il se termine par une sélection pour le 31 décembre.

## Sommaire

| Fichier | Contenu |
|---|---|
| `01-tableau-general.md` | Les 341 jeux, un par ligne : source, dossier, verdict, famille ou raison du rejet |
| `02-familles/` | Un fichier par famille, avec la liste des jeux sources et les fiches des mini-jeux Blink |
| `03-non-retenus.md` | Les 241 jeux C, regroupés par raison |
| `04-selection-31-decembre.md` | Recommandation : 6 mini-jeux, version minimale de 3, ordre de développement |
| `05-backlog.md` | Les 35 autres mini-jeux Blink, classés par intérêt et effort |

**Durée, depuis le 22 décembre 2026.** Un mini-jeu se joue pendant au moins 5 minutes. Les minutages des fiches datent d’avant cette règle : au moment de construire un jeu, prévoir plus de manches, une progression et une finale (`docs/ajouter-un-mini-jeu.md`).

## Méthode

1. Lecture du PRD et de la synthèse (`analyses/00-synthese.md`) pour fixer les contraintes : 3 à 4 minutes tout compris, aucun réflexe, 3 à 8 joueurs en individuel, classement sans ex æquo.
2. Relevé de chaque catalogue : les noms sont repris tels qu’écrits dans le dossier d’origine, avec leur type, leurs contrôles et leur objectif. Le tri a été fait par un seul relecteur, sans sous-agent, pour garder une même grille de lecture.
3. Verdict par jeu :
   - **A** : la mécanique fonctionne déjà sur écran partagé et téléphones, sans réflexes ; seuls le nombre de manches, les minuteurs ou le contenu changent, pas les règles ;
   - **B** : une règle, un support ou une durée change (téléphone, suppression des réflexes, passage en individuel, tour par tour remplacé par du simultané) ;
   - **C** : non retenu, avec une des sept raisons de `03-non-retenus.md`.
4. Regroupement des A et B par mécanique, puis une fiche par mini-jeu Blink (une fiche peut fusionner plusieurs jeux sources).
5. Minutage de chaque fiche calculé phase par phase. **Tous les minutages, durées de contenu et efforts sont des estimations de design**, à vérifier à la partie de test du 27 ou 28 décembre. Échelle d’effort : S = un jour ou moins pour un développeur, M = un à trois jours, L = plus de trois jours, hors écriture du contenu et hors socle.

## Décompte

| Dossier | Revus | A | B | C |
|---|---|---|---|---|
| Pummel Party | 54 | 0 | 7 | 47 |
| Super Mario Party Jamboree | 132 | 0 | 10 | 122 |
| Everybody 1-2-Switch! | 17 | 0 | 6 | 11 |
| Jackbox | 70 | 13 | 46 | 11 |
| Plato | 58 | 0 | 10 | 48 |
| JKLM.fun | 4 | 0 | 2 | 2 |
| skribbl.io | 1 | 0 | 1 | 0 |
| K-Games | 5 | 1 | 4 | 0 |
| **Total** | **341** | **14** | **86** | **241** |

Les 341 correspondent aux catalogues : 54, 132, 17, 70 et 58 pour les cinq grands, plus 4 lignes pour JKLM.fun (BombParty, PopSauce, l’outil Game Selector, Master of the Grid cité mais non proposé), 1 pour skribbl.io (ses trois modes de mot sont des réglages) et 5 pour K-Games. La consigne annonçait environ 340 entrées.

Les A sont presque tous Jackbox : seuls les jeux d’écriture et de bluff (Fibbage, Quiplash, Drawful, Dictionarium), Lie Swatter et l’Imposteur de K-Games se jouent sans changer de règle. Les jeux de Mario Party et de Pummel Party sont en grande majorité des jeux d’adresse ou d’action : 122 sur 132 et 47 sur 54 sont écartés.

## Familles

| Famille | Fiches | Jeux sources A et B |
|---|---|---|
| 01 · Dessin et création visuelle | D1, D2, D3 | 11 |
| 02 · Réponses écrites, bluff et vote | R1 à R5 | 21 |
| 03 · Déduction sociale et rôles cachés | S1 à S5 | 10 |
| 04 · Quiz et culture | Q1 à Q5 | 14 |
| 05 · Sondage, estimation et pari sur le groupe | P1, P2 | 6 |
| 06 · Mots et lettres | M1 à M5 | 6 |
| 07 · Mémoire, observation et comptage | O1 à O5 | 14 |
| 08 · Enchères, paris et choix secrets | E1 à E4 | 6 |
| 09 · Plaidoirie et improvisation orale | L1 | 4 |
| 10 · Photo, micro et sons | H1 à H3 | 4 |
| 11 · Cartes, bingo et indices répartis | K1 à K3 | 4 |

La fiche Q5 (blind test) n’a aucun jeu source dans les huit dossiers : elle vient du PRD.

## Recommandation

Six mini-jeux pour le 31, dans cet ordre : **Quiz éclair, Pont secret, Faux fait, Mot de travers, Vente aux enchères, Légende truquée**. Version minimale garantie : les trois premiers. Quatre des six se renouvellent par leur contenu. Aucun n’exige de caméra, de micro, d’audio sur la télé ou d’API externe. Le blind test du PRD reste une piste conditionnelle, faute de source d’extraits vérifiée. Détail dans `04-selection-31-decembre.md`.

## Points incertains

- Tous les minutages sont calculés sur le papier ; aucun n’a été chronométré.
- Les jeux Jackbox classés A le sont d’après la description du dossier ; leur adaptation à une manche unique de moins de 4 minutes reste à confirmer en test.
- Le blind test n’a pas de jeu source et sa source d’extraits (Deezer ou autre) n’est pas vérifiée ici.
- Quelques jeux sont classés d’après un résumé court du catalogue, sans règle détaillée (The Devils and the Details, Mad Verse City, Push the Button). Le classement de ces trois jeux est à relire.
- Les quantités de contenu (questions, paires, consignes) sont des ordres de grandeur, pas des mesures.
- Aucun jeu n’est écarté pour sa licence seule : le PRD tolère les clins d’œil à des jeux connus pour une soirée privée, à revoir si le jeu devient public. Les noms de travail des fiches sont originaux pour cette raison.
