# 05b. Potager de Saturne

Le plateau de la refonte Godot est un jardin orbital parcouru de près. Sa mécanique centrale est celle des **navettes** : trois ponts suspendus relient des quartiers éloignés, mais une seule navette fonctionne par tour. Le chemin principal forme une boucle ; les détours offrent des choix de trajet sans enfermer le pion.

## Tracé et répartition

Le plateau compte **64 cases** : 40 sur la boucle, 15 sur quatre embranchements et 9 sur les trois navettes. La boucle traverse les quartiers dans l’ordre Potager → Observatoire → Port → Verger → Potager. Les coordonnées `x`, `y` et `z` sont en mètres ; chaque case fait 2 m de diamètre et les centres sont séparés d’au moins 3 m. Les niveaux de `z` donnent les terrasses, les rampes et les ponts hauts.

La répartition reprend les proportions de l’ancien plateau de 30 cases, avec des nombres entiers pour 64 cases :

| Type | Cases | Part |
|---|---:|---:|
| Bleue | 28 | 43,75 % |
| Rouge | 11 | 17,19 % |
| Boutique / Station | 13 | 20,31 % |
| Chaos | 8 | 12,50 % |
| Cadeau | 2 | 3,13 % |
| Vol de Blink | 2 | 3,13 % |
| **Total** | **64** | **100 %** |

Les 8 emplacements du Blink sont des cases bleues quand le Blink est ailleurs. Ils sont répartis deux par quartier : **P01 et P02**, **P11 et P12**, **P21 et P22**, **P31 et P32**. Le plateau n’a qu’un Blink actif à la fois, **placé sur P11 au début de la partie** ; quand un joueur l’achète en passant, il est déplacé immédiatement vers un autre emplacement.

## Les quatre quartiers

| Quartier | Ambiance et relief | Cases et embranchement |
|---|---|---|
| **Potager** | Serres en dôme, rangées de légumes géants, bassins d’irrigation et passerelles de verre. La boucle s’élève légèrement au-dessus des cultures. | Première section de la boucle, P00 à P09. À P02, choix entre la route principale et le détour B1a–B1d, qui rejoint P08. Emplacements du Blink : P01 et P02. |
| **Observatoire** | Coupoles d’observation, antennes et cadrans stellaires sur une terrasse plus haute. Une rampe relie les coupoles aux quais. | P10 à P19. À P12, détour B2a–B2d jusqu’à P18. La navette 1 quitte P03 vers le Port ; la navette 2 part de P13 vers le Verger. Emplacements du Blink : P11 et P12. |
| **Port spatial** | Quais de ravitaillement, balises lumineuses, plateformes d’atterrissage et bras de chargement au-dessus du vide. | P20 à P29. À P22, détour B3a–B3d jusqu’à P28. La navette 3 relie P23 à P04, près du Potager. Emplacements du Blink : P21 et P22. |
| **Verger d’astéroïdes** | Arbres fruitiers enracinés dans des rochers flottants, ponts étroits et plateformes à différentes altitudes. | P30 à P39. À P32, détour B4a–B4c jusqu’à P38. La navette 2 arrive à P34 depuis l’Observatoire. Emplacements du Blink : P31 et P32. |

## Embranchements et navettes

Les quatre embranchements sont des détours facultatifs : P02 → B1a–B1d → P08, P12 → B2a–B2d → P18, P22 → B3a–B3d → P28 et P32 → B4a–B4c → P38. La boucle principale reste praticable dans tous les cas.

Chaque navette comporte trois cases suspendues. Les liaisons d’entrée et de sortie portent le même identifiant : la navette est utilisable seulement quand elle est ouverte. Une navette fermée ne peut pas être empruntée ; un pion qui s’y trouve déjà poursuit sa route. La règle reste celle d’Anneau et navettes :

`navette ouverte = ((tour − 1) modulo 3) + 1`

| Navette | Trajet | Quartiers reliés |
|---|---|---|
| 1 | P03 → N1a → N1b → N1c → P24 | Potager / Observatoire vers Port |
| 2 | P13 → N2a → N2b → N2c → P34 | Observatoire vers Verger |
| 3 | P23 → N3a → N3b → N3c → P04 | Port vers Potager |

## Schéma de parcours

```text
                         POTAGER — boucle P00–P09
                  P00 → P01* → P02* → P03 → … → P09
                         │       └── B1a–B1d ──┐    ╲ navette 1
                         │                     P08    N1a–N1c
       VERGER            ↓                            ↓         OBSERVATOIRE
 P39 ← … ← P30       P04 ← N3a–N3c ← P23      P24 → … → P29
   ↑       ↑             ↑                         PORT
   │     B4a–B4c         │
 P38 ← … P32             └── navette 3
   ↑       └── détour
   │
   └── P31* → P32* → … → P39

 OBSERVATOIRE : P10 → P11* → P12* → P13 → … → P19
                         └── B2a–B2d ── P18
               P13 ── navette 2 ── N2a–N2c ── P34 (VERGER)

 PORT : P20 → P21* → P22* → P23 → … → P29
                         └── B3a–B3d ── P28

 * Emplacement possible du Blink. Les flèches représentent le sens normal.
```

Les positions exactes, liens orientés, quartiers et hauteurs se trouvent dans `packages/shared/src/plateaux/potager-saturne.json`. Le type partagé `CasePlateau` expose `z` et `quartier` facultatifs afin de conserver la compatibilité avec les plateaux existants.

## Tour par tour et économie simulée

Les joueurs jouent leurs tours **à la suite**, dans l’ordre établi. Chaque joueur peut utiliser ses objets au début de son tour, lance son dé, choisit ses embranchements et résout sa case d’arrivée. Le Blink est acheté en le traversant, puis déplacé tout de suite ; il n’attend plus la fin d’une fenêtre commune. Le **premier Blink de la partie est sur P11** (décision du 21 décembre 2026). Le mini-jeu est simulé après le passage de tous les joueurs. Les conflits simultanés et la fenêtre commune objets-dé n’existent plus et ne sont pas simulés.

La durée d’une manche est `8 + N × 25 + 200` secondes (283 s à 3 joueurs, 308 s à 4, 333 s à 5, 358 s à 6, 383 s à 7, 408 s à 8). Le calcul conserve les 420 secondes hors manches ; les nombres de tours sont arrondis au plus proche, avec un minimum de quatre :

| Durée | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
|---|---:|---:|---:|---:|
| 30 min | 5 | 4 | 4 | 4 |
| 60 min | 11 | 10 | 9 | 8 |
| 90 min | 18 | 16 | 14 | 12 |

Les résultats de la simulation du 21 décembre 2026 (2 000 parties par ligne, 0 pièce au départ, Blink à 20, +4 / −2, gains de 15 à 4, objet gratuit actif) sont dans `02-economie.md` et, avec leur configuration, dans `simulation/resultats.txt` et `resultats.json`.

### Valeurs retenues

- **Blink : 20 pièces**, prix fixe dans toutes les configurations (`prix_blink_par_tours` vide dans le moteur).
- **Revenus : 0 pièce de départ (décision du 19 décembre 2026), +4 sur une case bleue et −2 sur une rouge.** Les gains du mini-jeu sont :

| Joueurs | Gains du 1er au dernier rang |
|---:|---|
| 3 | 15, 9, 4 |
| 4 | 15, 11, 8, 4 |
| 5 | 15, 12, 10, 7, 4 |
| 6 | 15, 13, 10, 8, 6, 4 |
| 7 | 15, 13, 11, 9, 7, 6, 4 |
| 8 | 15, 14, 12, 10, 9, 7, 6, 4 |

- **Objets :** prix de 11 (dé double, bouclier, clé navette, peau de banane), 13 (main baladeuse, ancre, demi-tour), 20 (dé choisi) et 22 (échangeur) ; la Station propose les neuf objets et autorise jusqu’à trois achats par passage. Le gagnant du mini-jeu reçoit un objet gratuit à choisir parmi 3 (actif dans le moteur et, depuis le 21 décembre 2026, dans la simulation) ; les cadeaux sur les cases restent actifs.

La moyenne sur les douze configurations de durée est de **0,164 Blink par joueur et par tour** et **13,6 % des pièces gagnées dépensées en objets**. À 60 minutes : 2,55 à 3,51 changements de leader par partie, 1,21 à 2,15 Blinks par joueur avant bonus. Les parties de 30 minutes sont à 0,43 à 0,76 Blink par joueur : trop courtes avec 0 pièce au départ (voir `02-economie.md`).
