# 05. Plateaux

> **Document historique.** Le plateau du 31 est le Potager de Saturne, décrit dans `05b-plateau-potager-saturne.md` (64 cases, 8 emplacements du Blink, 13 Stations). La suite de ce fichier décrit l’ancien « Anneau et navettes » (30 cases, boucle simultanée, 6 emplacements du Blink, Blink déplacé en fin de tour) : ses valeurs ne sont plus celles du jeu et la simulation ne le lit plus. Il reste utile pour les pistes de plateaux suivants, en bas de page.

Les plateaux sont décrits **mécaniquement**, avec un nom de travail. La direction artistique (piste « espace » envisagée) les habillera sans changer le graphe.

Enseignement suivi : un plateau de Jamboree a **une mécanique centrale forte** qui transforme la carte (`analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md`, R5 ; `05a-plateaux.md`). Ici : les navettes.

## Plateau du 31 : « Anneau et navettes » (nom de travail)

Fichier exploitable : `plateaux/anneau-navettes.json` (30 cases, 33 liens), généré par `simulation/generer_plateau.py`. La simulation lit désormais `packages/shared/src/plateaux/potager-saturne.json`.

### Mécanique centrale : les navettes

Un anneau de 24 cases tourne dans le sens horaire. Trois **navettes** le traversent : chacune est un raccourci de 2 cases qui relie deux points éloignés de l’anneau.

| Navette | Départ (fourche) | Cases | Arrivée | Gain en cases |
| --- | --- | --- | --- | --- |
| 1 | A3 | N1a (Bleue), N1b (Rouge) | A14 | 11 cases d’anneau contre 3 |
| 2 | A11 | N2a (Chaos), N2b (Bleue) | A22 | 11 contre 3 |
| 3 | A19 | N3a (Vol de Blink), N3b (Bleue) | A6 | 11 contre 3 |

**Une seule navette est ouverte par tour**, dans l’ordre 1, 2, 3, 1… : `ouverte(t) = ((t − 1) mod 3) + 1`. La télé montre la navette ouverte et annonce celle du tour suivant, donc chaque joueur peut anticiper. Une navette fermée est coupée : on ne peut ni y entrer ni en sortir (un joueur déjà posé dessus par un déplacement forcé y continue son chemin).

Pourquoi ce choix :

- Chaque tour a un « bon » endroit et l’anticiper rend le jeu lisible.
- La navette 3 porte la case Vol de Blink : elle se mérite.
- Objets liés : la **Clé de navette** et le **Demi-tour** s’appuient sur la mécanique. Le Demi-tour est un contre-jeu au sens unique.
- Les navettes ne sont pas des « raccourcis gratuits » : elles contiennent une case Rouge, un Chaos et une case Vol, donc un risque.

### Schéma

```mermaid
flowchart LR
  subgraph Anneau
    A0([A0 Boutique]) --> A1[A1 Bleue*]
    A1 --> A2[A2 Rouge] --> A3[A3 Bleue, fourche 1]
    A3 --> A4[A4 Chaos] --> A5[A5 Bleue*] --> A6[A6 Bleue, arrivée 3]
    A6 --> A7[A7 Rouge] --> A8([A8 Boutique]) --> A9[A9 Bleue*] --> A10([A10 Boutique]) --> A11[A11 Bleue, fourche 2]
    A11 --> A12[A12 Chaos] --> A13[A13 Bleue*] --> A14([A14 Boutique, arrivée 1]) --> A15[A15 Rouge] --> A16[A16 Bleue*] --> A17[A17 Cadeau] --> A18[A18 Rouge] --> A19[A19 Bleue, fourche 3]
    A19 --> A20([A20 Boutique]) --> A21[A21 Bleue*] --> A22([A22 Boutique, arrivée 2]) --> A23[A23 Chaos] --> A0
  end
  A3 -. navette 1 .-> N1a[N1a Bleue] -.-> N1b[N1b Rouge] -.-> A14
  A11 -. navette 2 .-> N2a[N2a Chaos] -.-> N2b[N2b Bleue] -.-> A22
  A19 -. navette 3 .-> N3a[N3a Vol de Blink] -.-> N3b[N3b Bleue] -.-> A6
```

(`*` = emplacement possible du Blink.)

Vue en anneau (sens horaire, 24 cases ; `B` Bleue, `R` Rouge, `C` Chaos, `S` Boutique, `K` Cadeau ; `[ ]` emplacement du Blink) :

```
 A0 S  A1 [B] A2 R   A3 B* A4 C   A5 [B] A6 B   A7 R   A8 S   A9 [B] A10 S  A11 B* A12 C
 A13 [B] A14 S A15 R  A16 [B] A17 K A18 R  A19 B* A20 S A21 [B] A22 S A23 C  -> A0
 * = fourche de navette (A3, A11, A19)
```

### Répartition par type

| Type | Cases | Part |
| --- | --- | --- |
| Bleue | 13 | 43 % |
| Rouge | 5 | 17 % |
| Boutique | 6 | 20 % |
| Chaos | 4 | 13 % |
| Cadeau | 1 | 3 % |
| Vol de Blink | 1 | 3 % |

### Embranchements
3 fourches (A3, A11, A19), chacune avec un choix à 2 voies quand la navette est ouverte. Comme une seule navette est ouverte par tour, un déplacement a au plus 1 embranchement actif sur la plupart des tours (jusqu’à 2 avec la Clé de navette ou un grand dé). Le choix se fait **en une fois**, après le dé, sur la mini-carte du téléphone (`01-boucle-de-tour.md`, étape 4).

### Emplacements possibles du Blink
6 emplacements, espacés de 3 à 5 cases sur l’anneau : **A1, A5, A9, A13, A16, A21**. Aucun sur une navette (une navette fermée rendrait le Blink inaccessible). Chacun est une case Bleue quand le Blink est ailleurs.

Règle de réapparition (`blink.reapparition`) : après un achat, le Blink repart sur l’emplacement qui minimise la distance moyenne aux joueurs **qui n’ont pas acheté** ce tour. Cela garde la course serrée et donne un coup de pouce aux joueurs en retard. L’emplacement est annoncé dès la fin du tour. Si elle semble trop prévisible en test, passer `parmi` à 2 (tirage entre les 2 meilleurs).

### Longueur et rythme
- Anneau : 24 cases. Un dé moyen de 3,5 donne un tour d’anneau en 7 tours environ.
- En 12 tours, un joueur parcourt environ 42 cases d’anneau, moins s’il prend des navettes (chacune économise 8 cases).
- Distance moyenne entre une case de l’anneau et un emplacement du Blink, navettes comptées ouvertes : 9,2 cases, soit 2 à 3 tours (calcul sur le graphe). Après un achat, les joueurs à moins de 2 tours sont favoris pour le suivant.
- Mesure de simulation : environ 2,2 Blinks par joueur à 4 joueurs en 12 tours (`02-economie.md`).

### Points de test
- Les 6 Boutiques sont à l’arrêt seulement ; la simulation dit 11 à 13 % des pièces en objets. Si trop peu de joueurs passent par la boutique, ajouter une Boutique ou l’ouvrir au passage.
- La navette 3 porte la case Vol : à surveiller si trop de joueurs la visent.

## Deux idées de plateaux suivants (non faits pour le 31)

### « Archipel et ponts » (nom de travail)
Mécanique centrale : trois îles reliées par des **ponts à financer en commun**. Chaque tour, chaque joueur peut verser des pièces dans un pont ; quand la somme atteint le seuil (par exemple 12 pièces, valeur à tester), le pont s’ouvre pour tous pour 2 tours. Le joueur qui a versé le plus gagne 1 pièce de bonus par pion passant. Le Blink n’est que sur une île à la fois, donc ouvrir un pont vers lui est un pari de coopération dans la compétition (R7 de `analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md`, ennemi commun et score individuel).
- Intérêt : social et visible, crée des négociations à voix haute, très bien avec 6 à 8 joueurs.
- Risque : demande une interface de mise de plus. Coût moyen à fort.

### « Carrousel » (nom de travail)
Mécanique centrale : deux anneaux concentriques liés par 4 passerelles. À la fin de chaque tour, l’anneau intérieur **tourne d’un cran** : les passerelles connectent d’autres cases. Le Blink n’est que sur l’anneau intérieur.
- Intérêt : le plateau change de forme tout seul, sans état à gérer, et un joueur peut deviner où sera la passerelle au tour suivant.
- Risque : le joueur qui est sur l’anneau intérieur peut être emporté par la rotation ; à cadrer par une règle claire (le pion tourne avec l’anneau).
- Coût : faible, la rotation est un décalage d’index, mais l’animation est plus longue à habiller.
