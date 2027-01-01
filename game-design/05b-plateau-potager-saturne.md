# 05b. Potager de Saturne

Le plateau de la refonte Godot est un jardin en orbite, vu de près. Une boucle traverse quatre quartiers. Au milieu, la **Clairière** permet de changer de quartier ; dehors, une **route extérieure** relie les détours entre eux. Quatre **attractions** attendent à l’écart de la boucle, et trois **navettes** plongent dans la planète pour ressortir de l’autre côté. Rien ne vole au-dessus des cases : du salon, on voit toujours où l’on va.

Révisé le 22 décembre 2026, deux fois. D’abord, le plateau de 64 cases, dont 9 suspendues, est devenu une boucle de 55 cases. Ensuite, après une partie où des joueurs ont eu « l’impression de tourner en rond », il a reçu la Clairière, la route extérieure et les attractions. La conception est dans `docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md`.

## Tracé et répartition

Le plateau compte **78 cases** (40 sur la boucle, 38 à l’écart) et **une place de départ**, D0. La boucle passe par Potager → Observatoire → Port → Verger → Potager. Les coordonnées `x`, `y` et `z` sont en mètres. Une case fait 2 m de diamètre et deux centres sont séparés d’au moins 3 m. Le relief est doux : 0,7 m au plus entre deux cases qui se suivent.

| Type | Cases | Part | Lesquelles |
|---|---:|---:|---|
| Bleue | 36 | 46,2 % | P00, P01, P02, P05, P09, P11, P12, P14, P16, P20, P22, P27, P29, P30, P32, P34, P37, B1b, B2a, B2d, B3b, B3d, B4a, B4c, CS1, CN1, CN3, CE1, CE3, CO1, CO3, EA1, EA3, EB3, EC1, CV1 |
| Rouge | 14 | 17,9 % | P03, P06, P08, P19, P21, P25, P28, P33, P39, B3a, CE2, CO2, EA2, CV2 |
| Chaos | 11 | 14,1 % | P04, P10, P15, P18, P23, P31, P35, B1d, CS2, CN2, EB1 |
| Station | 6 | 7,7 % | P07, P17, P26, P36, EB2, EC3 |
| Cadeau | 6 | 7,7 % | P13, P24, P38, B1c, B2b, EC2 |
| Serre | 1 | 1,3 % | B1a |
| Lunette | 1 | 1,3 % | B2c |
| Pie (`vol_blink`) | 1 | 1,3 % | B3c |
| Cueillette | 1 | 1,3 % | B4b |
| Citerne | 1 | 1,3 % | C0 |
| **Total** | **78** | **100 %** | |

**Règle de lecture.** Sur la boucle, les Stations et les navettes ; à l’écart, les attractions. Quitter la boucle, c’est changer d’objectif.

**Stations.** Une par quartier sur la boucle (P07, P17, P26, P36) et deux sur la route extérieure (EB2, EC3). Il y a toujours au moins 8 pas de l’une à la suivante, navettes comprises ; `simulation/verifier_plateau.py` le contrôle.

**Blink.** Il n’y en a qu’un à la fois, **sur P11 au début de la partie**. Un joueur qui passe dessus avec assez de pièces l’achète ou le laisse ; acheté, le Blink part aussitôt ailleurs. Il peut se poser sur les 36 cases bleues, Clairière et route extérieure comprises, mais jamais sur la case d’un joueur ni à moins de 5 cases devant un joueur (`03-cases.md`).

Pour changer le type d’une case : `python3 simulation/repartir_types.py P07=boutique`, qui met à jour les trois copies du plateau.

## Place de départ

Les joueurs attendent sur D0, une estrade au bord du chemin, devant une arche. Chacun a son socle à sa couleur, à 1,8 m du voisin, et le garde jusqu’à son premier lancer.

- Quitter la place coûte un pas : avec un 1, on arrive sur P00.
- On n’y revient jamais, ni en faisant le tour, ni en reculant (derrière P00, il y a P39). La téléportation l’évite. L’échange de places peut y envoyer quelqu’un au premier tour, sans le bloquer.
- D0 n’a pas d’effet et n’est pas comptée dans les 78 cases.
- La caméra montre toute la rangée tant que le joueur n’est pas parti, puis l’accompagne.

## Les quatre quartiers et la Clairière

| Quartier | Décor | Cases et détour | Attraction | Quai |
|---|---|---|---|---|
| **Potager** | Terre labourée, serres vitrées, citrouilles, choux, moulin | P00 à P09. À P02, détour B1a–B1d jusqu’à P08 | La Serre, B1a | Départ de la navette 1, arrivée de la 3 |
| **Observatoire** | Sol lilas, coupole, paraboles, cristaux | P10 à P19. À P12, détour B2a–B2d jusqu’à P18 | La Lunette, B2c | Départ de la navette 2 |
| **Port spatial** | Sol bleu, kiosques, fusées, caisses et barils | P20 à P29. À P22, détour B3a–B3d jusqu’à P28 | La Pie, B3c | Départ de la navette 3, arrivée de la 1 |
| **Verger d’astéroïdes** | Herbe, arbres fruitiers, rochers moussus | P30 à P39. À P32, détour B4a–B4c jusqu’à P38 | La Cueillette, B4b | Arrivée de la navette 2 |
| **Clairière** | Au centre, autour de la Citerne et du Grand Tournesol | CS1, CS2, CN1, CN2, CN3, C0, CE1 à CE3, CO1 à CO3 | La Citerne, C0 | aucun |

On entre dans la Clairière par le Potager (B1b → CS1) ou par le Port (P25 → CN1). On en sort vers l’Observatoire (CE3 → P16) ou vers le Verger (CO3 → P36), selon le côté que regarde le Tournesol.

La route extérieure relie les détours sans repasser par la boucle :

| Liaison | De | Vers | Cases |
|---|---|---|---|
| EA | P09, Potager | B2a, Observatoire | EA1, EA2, EA3 |
| EB | B2d, Observatoire | B3a, Port | EB1, EB2, EB3 |
| EC | B3d, Port | B4a, Verger | EC1, EC2, EC3 |
| CV | P37, Verger | B1a, Potager | CV1, CV2 |

Tous les détours sont facultatifs. La boucle reste praticable dans tous les cas.

Il y a onze fourches : P02, P09, P12, P22, P25, P32, P37, B1b, B2d, B3d et C0, sans compter les trois quais. Le nom de chaque route, dans les deux sens de marche, est dans `nomsRoutes` ; le téléphone y ajoute ce qu’on trouve en chemin avec le dé du tour (`libelleChemin`, `apps/server/src/moteur/route-moteur.ts`).

## Le Grand Tournesol et la Citerne

- Le Tournesol regarde **l’Observatoire (est)** ou **le Verger (ouest)** et n’ouvre que cette route. Il change de côté au début de chaque tour, et la télé l’annonce.
- Un joueur arrivé à C0 avec des pas à faire prend la route ouverte sans rien payer, ou paie 5 pièces (`attractions.tournesol.prix`) pour tourner la fleur. Elle reste ainsi jusqu’à la fin du tour, pour tout le monde.
- Sans assez de pièces, aucune question : le pion suit la route ouverte. Sans réponse, le serveur ne paie jamais.
- À reculons, avec un Demi-tour, le Tournesol ne compte pas.
- La Citerne reçoit les pièces perdues sur le plateau, et les prix payés au Tournesol, à la Serre et à la Lunette. Elle commence à 10 pièces et ne dépasse pas 40. **S’arrêter pile sur C0 donne tout**, puis elle repart de 5. Passer dessus ne donne rien.
- Ce qui passe d’un joueur à l’autre (vol, péage, duel), l’achat d’un Blink et les achats à la Station n’y coulent pas.

Les quatre autres attractions, les Pousses et le duel sont décrits dans `03-cases.md`.

## Le Crépuscule

Pendant le dernier quart de la partie, et au moins les deux derniers tours, le soir tombe sur le plateau : cases bleues, cases rouges, péages et duels comptent double (`attractions.crepuscule`). Le quart est arrondi au tour supérieur : 3 tours sur 10 à 4 joueurs en 90 minutes, 2 sur 8 à 8. La télé l’annonce une fois, en plein écran, et les cases bleues et rouges du plateau se retournent pour montrer +8 et −4. La petite case ne double pas (il n’y en a plus à ce stade).

## Navettes

Une navette est un lien direct entre deux cases. Son vaisseau attend sur un quai, au sol, à côté du chemin.

| Navette | Vaisseau | De | Vers | Avance |
|---|---|---|---|---:|
| 1 | Arrosoir | P03 (Potager) | P24 (Port) | 21 cases |
| 2 | Longue-vue | P13 (Observatoire) | P34 (Verger) | 21 cases |
| 3 | Boîte de conserve | P23 (Port) | P04 (Potager) | 21 cases |

Règles :

- Le trajet coûte **un pas**. Le pion continue ensuite avec les pas qui lui restent.
- On choisit la navette comme une route, sur son téléphone, en passant sur la case de départ. Le dé ne s’arrête jamais pendant le trajet.
- Un pion qui finit son lancer sur la case de départ subit la case, comme d’habitude. Il pourra embarquer au tour suivant si la navette est ouverte.
- Sens unique : le Demi-tour et le recul passent par la boucle.
- **Deux navettes sur trois sont ouvertes à chaque tour** (`navettes_ouvertes`, dans `reglages.json`). La première est `((tour − 1) modulo 3) + 1`, la seconde est la suivante. Chaque navette est donc ouverte deux tours, puis fermée un tour.
- La Clé de navette ouvre les trois pour le joueur qui l’utilise.

Ce que voit le salon :

- Navette ouverte : le vaisseau est posé, son feu est allumé, un anneau turquoise entoure la case où l’on embarque. Navette fermée : le quai est vide, son feu est éteint. Au changement de tour, les vaisseaux sortent d’une trappe ou s’y enfoncent.
- Trajet : le pion saute à bord, la trappe s’ouvre, le vaisseau s’enfonce, la caméra glisse jusqu’au quai d’arrivée, le vaisseau ressort et le pion saute sur sa case. L’ensemble dure 5,6 s (`vol_navette` dans `rythme.json`, somme des cinq durées `navette_*`), et le serveur attend cette durée.

Ce que montre le téléphone (retour du 28 décembre 2026 : les raccourcis ne se voyaient pas) :

- Chaque navette ouverte est une courbe fléchée. Le chemin le plus court jusqu’au Blink est en jaune, et passe par la navette si elle fait gagner.
- Sous la carte, un bouton par raccourci : « −16 cases », « Pas plus court » ou « À 12 cases ». Le toucher cadre le départ et l’arrivée, et dit le dé qu’il faut.
- Seules comptent les navettes que le prochain dé peut atteindre : plus loin, le quai aura changé. Quand le joueur a déjà joué, la carte montre les navettes et le Tournesol de la manche suivante.
- À une fourche, chaque route dit à combien de cases est le Blink, et laquelle est la plus courte. Avant de lancer, une ligne annonce le raccourci à portée.

## Schéma de parcours

```text
        ┌─ EB3 ◄─ EB2 ◄─ EB1 ◄──────────────────────────────┐        route extérieure
        ▼                                                    │
       B3a … B3d ─► EC1 ─► EC2 ─► EC3 ─► B4a                B2d
        ▲                                                    ▲
 PORT  P22 … P25 … P28 … P30 ─► VERGER P32 … P36 … P37       B2a ◄─ EA3 ◄─ EA2 ◄─ EA1 ◄─ P09
              │                          ▲      │            ▲
             CN1 ─ CN2 ─ CN3             │     CV1          P12
                          ▼              │      │
                          C0 ─► CO1 ─ CO2 ─ CO3 │
                          │ └► CE1 ─ CE2 ─ CE3 ─┼─► P16 OBSERVATOIRE
                          ▲                    CV2
             CS2 ◄─ CS1 ◄─ B1b ◄─ B1a ◄─────────┘
                                  ▲
                          POTAGER P02

 Boucle : P00 → … → P39 → P00        Navettes : P03 ⇒ P24 (1)    P13 ⇒ P34 (2)    P23 ⇒ P04 (3)
```

Positions exactes, liens, quais et places de départ : `packages/shared/src/plateaux/potager-saturne.json`, copié dans `apps/plateau-godot/donnees/`. `python3 simulation/verifier_plateau.py` contrôle le fichier.

## Tour par tour

Les joueurs jouent **à la suite**, dans l’ordre établi. Chacun peut utiliser ses objets, lance son dé, choisit ses routes et subit sa case d’arrivée. Le Blink et la Station se jouent en passant : le pion s’arrête, le joueur dit s’il achète le Blink ou s’il entre dans la Station, puis le pion finit ses pas. Tout le plateau n’est pas ouvert dès le premier tour : les cases encore fermées donnent 2 pièces (`01-boucle-de-tour.md`). Le mini-jeu vient quand tout le monde a joué.

Une manche dure environ `18 + N × 35 + 330` secondes (488 s à 4 joueurs, 628 s à 8, 698 s à 10), plus 420 secondes d’ouverture et de fin. Une partie compte de 6 à 12 tours :

| Durée | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs | 10 joueurs |
|---|---:|---:|---:|---:|---:|
| 60 min | 7 | 7 | 6 | 6 | 6 |
| **90 min** | 11 | 10 | 9 | 8 | 7 |
| 120 min | 12 | 12 | 12 | 11 | 10 |

Prix, gains, objets et mesures dans le vrai moteur : `02-economie.md`.
