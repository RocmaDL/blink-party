# Le plateau ne tourne plus en rond : Clairière, Tournesol et attractions

22 décembre 2026. Demande de Rocma, après une partie avec des joueurs : le plateau est beau, mais « ils ont l’impression de tourner en rond, que tout est trop simple ». Étudier les mécaniques des plateaux Mario Party, puis exécuter. Les mécaniques seulement : aucun nom, personnage, dessin ou texte de Nintendo.

## 1. Constat mesuré sur l’ancien plateau (200 000 tours tirés au hasard)

| Mesure | Avant | Cible |
|---|---:|---:|
| Tours avec au moins un choix de route | 40 % | 55 % ou plus |
| Tours où il se passe quelque chose en chemin (Station) | 20 % | 45 % ou plus |
| Choix de route qui changent vraiment de quartier | navettes seulement | navettes, Clairière |
| Boucles différentes, navettes exclues | 1 | 4 |

Trois causes :
1. **Un anneau et un trou.** Les quatre détours rejoignent l’anneau 5 ou 6 cases plus loin. Quel que soit le choix, on passe par les mêmes endroits dans le même ordre.
2. **Un seul but.** Tous les choix reviennent à « le plus court vers le Blink ».
3. **Rien ne reste.** Le plateau du dernier tour est celui du premier.

## 2. Ce que font les bons plateaux Mario Party

Sources : `analyses/super-mario-party-jamboree/05a-plateaux.md`, et les pages de Super Mario Wiki relues le 22 décembre (liste en fin de document).

| Principe | Où on le voit | Ce qu’on en tire |
|---|---|---|
| Une idée centrale qui change les chemins, prévisible, et qu’on peut payer pour changer | Mega Wiggler’s Tree Party, Woody Woods, King Bowser’s Keep | Le Grand Tournesol |
| Un centre où tout se croise | Space Land, King Bowser’s Keep | La Clairière |
| Des choses à faire en passant, pas seulement à l’arrivée | tous | Une attraction par quartier |
| Un pari où l’on s’arrête quand on veut | pêche de Goomba Lagoon, ruches de Mega Wiggler | La Cueillette |
| Payer pour s’en prendre à quelqu’un | Boo (Horror Land), plantes de Peach’s Birthday Cake | La Pie, les Pousses |
| Un pot qui grossit avec les pertes de tous | banques, coffre-fort de King Bowser’s Keep | La Citerne |
| La fin de partie monte en tension | colère de Wiggler, derniers tours | Le Crépuscule |

## 3. La nouvelle carte : 78 cases et la place de départ

Trois ajouts, tous au sol : rien ne vole au-dessus des cases.

1. **La Clairière** (`clairiere`), cinquième quartier, comble le trou central. Deux routes y entrent, deux en sortent.
2. **La route extérieure** relie les détours entre eux, de l’Observatoire au Verger.
3. **La traverse** Verger → Potager mène droit à la Serre.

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
```

Fourches : P02, P09, P12, P22, P25, P32, P37, B1b, B2d, B3d, C0, et les trois quais.

**Règle de lecture** : sur la boucle, les Stations et les navettes ; à l’écart, les attractions. Quitter la boucle, c’est changer d’objectif.

| Type | Nombre | Lesquelles |
|---|---:|---|
| Bleue | 36 | le Blink peut se poser sur toutes |
| Rouge | 14 | |
| Chaos | 11 | |
| Station | 6 | P07, P17, P26, P36 sur la boucle ; EB2, EC3 sur la route extérieure. Au moins 8 pas de l’une à la suivante |
| Cadeau | 6 | P13 en devient une |
| Serre | 1 | B1a |
| Lunette | 1 | B2c |
| Pie (`vol_blink`) | 1 | B3c |
| Cueillette | 1 | B4b |
| Citerne | 1 | C0 |

Mesure au hasard sur cette carte, 200 000 tours : 59 % des tours ont un choix de route, 47 % une rencontre en chemin. Les suites de quartiers différentes en 12 tours passent de 444 à 2 233.

## 4. Les règles nouvelles

Valeurs dans `apps/server/src/moteur/reglages.json`, clé `attractions`. Valeurs de départ, à régler par la mesure (section 7).

### Le Grand Tournesol (C0)
- Il regarde **l’Observatoire (est)** ou **le Verger (ouest)** et n’ouvre que cette route. Il change de côté au début de chaque tour. La télé annonce le côté du tour.
- Arrivé à C0 avec des pas à faire, un joueur prend la route ouverte sans rien payer, ou **paie 5 pièces pour tourner le Tournesol** vers l’autre. Il y reste jusqu’à la fin du tour, pour tout le monde.
- Moins de 5 pièces : pas de question, le pion suit la route ouverte.
- À reculons (Demi-tour), le Tournesol ne compte pas.
- Dans le graphe : liens `C0>CE1` (`aiguillage: "est"`) et `C0>CO1` (`aiguillage: "ouest"`). La question est celle des embranchements, avec un prix sur une des routes.

### La Citerne (C0)
- **Les pièces perdues sur le plateau y coulent** : case rouge, facture, tarte, grand arrosage, prix payés au Tournesol, à la Serre et à la Lunette. Elle commence à 10 et ne dépasse pas 40.
- **S’arrêter pile sur C0 : tout est pour toi.** Elle repart ensuite de 5. Passer ne donne rien.
- Le total est écrit sur la Citerne et sur la mini-carte.

### La Serre (Potager, B1a) et les Pousses
- En passant ou en s’arrêtant : acheter une **Graine** (5 pièces). C’est un objet (`graine`), vendu là seulement, jamais offert.
- Au début de son tour, avant le dé, le joueur la plante sur la case où il est : bleue ou rouge, sans Pousse. Elle pousse à sa couleur.
- **Passer dessus ou s’y arrêter coûte 5 pièces**, versées à son propriétaire (ce qu’on a, si on a moins). Rien pour le propriétaire.
- Deux Pousses au plus par joueur : la troisième fait faner la plus ancienne.
- Si le Blink est sur la même case, l’achat du Blink passe avant le péage.

### La Lunette (Observatoire, B2c)
- En passant ou en s’arrêtant : payer 10 pièces et **choisir le quartier où le Blink part se poser**. Seuls les quartiers où il a une place permise sont proposés (jamais sur un joueur, ni à moins de 5 cases devant). La case est tirée au hasard dans le quartier.

### La Pie (Port, B3c, case `vol_blink`)
- En passant ou en s’arrêtant, choisir une victime :
  - voler **5 pièces**, gratuitement ;
  - voler **un Blink**, au prix du prochain Blink du voleur plus 10 pièces.
- Impossible contre un joueur protégé (Bouclier, immunité de 2 tours après un vol de Blink), sans pièces ou sans Blink, en veille, ni quand le voleur a déjà 4 Blinks.
- Remplace le vol gratuit à l’arrêt. La scène de vol de Blink est gardée.

### La Cueillette (Verger, B4b)
- En passant ou en s’arrêtant : un pommier de **six pommes, dont une véreuse**. Chaque bonne pomme met 3 pièces au panier. Après chaque pomme : « Encore une » ou « Je garde ». La véreuse fait tout perdre. Après cinq bonnes pommes, le panier est gardé d’office.
- Temps écoulé : le panier est gardé.

### Le Duel de dés (partout)
- Un pion qui **finit son lancer sur une case occupée** défie l’occupant (le plus riche, s’ils sont plusieurs), après l’effet de la case. Chacun lance un dé depuis son téléphone ; le perdant donne 5 pièces, ou ce qu’il a. Égalité : rien.
- Pas de duel sur la place de départ, ni si les deux n’ont aucune pièce, ni après une téléportation, un recul ou un échange de places.

### Le Crépuscule (dernier quart de la partie)
- `ceil(tours × 0,25)` derniers tours, 2 au moins. Annoncé une fois, en plein écran : le soir tombe sur le plateau, et **bleues, rouges, péages et duels comptent double**.
- La lumière du plateau passe au couchant et y reste.

## 5. Rythme

Le tour ne doit pas s’étirer. Une attraction ne s’arrête que si le joueur peut y faire quelque chose. Durées dans `rythme.json`. Au plus une attraction de chaque sorte et une Station par tour. Un joueur absent ne fait jamais halte. Ce que le joueur choisit se voit sur la télé pendant qu’il choisit, comme à la Station.

## 6. Contrat commun

`packages/shared` fait foi : `plateaux/potager-saturne.json`, `protocole.ts`, `constantes.ts`, `rythme.json`.

- Étapes ajoutées au tour d’un joueur : `attraction` (halte en cours), `duel`.
- `EtatPublic.plateau` : `tournesol`, `citerne`, `pousses`, `crepuscule`. `EtatPublic.attraction` et `EtatPublic.duel` pendant ces étapes.
- `ActionAttendue` : `attraction`, `duel` ; `prix` et `aiguillage` sur un choix de route.
- `ActionJoueur` : `choisir_attraction` (`option`, dont toujours `passer`). Le duel se joue avec `lancer_de`.
- Événements : `tournesol`, `citerne`, `citerne_videe`, `attraction`, `cueillette`, `pie`, `pousse`, `peage`, `duel`, `duel_resultat`, `crepuscule`.
- Les gains et pertes passent toujours aussi par l’événement `pieces` ; les animations nouvelles montrent la cause.

### Entre les scripts Godot

`scripts/plateau` construit et sait bouger ; `scripts/partie` décide quand. `Plateau` offre, pour les animations :

| Fonction | Effet |
|---|---|
| `tourner_tournesol(cote: String, duree: float) -> void` | le Tournesol pivote vers « est » ou « ouest » ; la route ouverte s’allume, l’autre s’éteint. `duree` 0 : tout de suite |
| `afficher_citerne(total: int, anime: bool) -> void` | niveau d’eau et nombre |
| `planter_pousse(case_id: String, couleur: Color, anime: bool) -> void`, `faner_pousse(case_id: String, anime: bool) -> void` | Pousse au bord de la case, sans cacher son symbole |
| `poser_pousses(liste: Array) -> void` | état complet, sans animation (rechargement de la télé) |
| `crepuscule(oui: bool, duree: float) -> void` | lumière et ciel du soir |
| `ancre_attraction(id: String) -> Node3D` | où regarder, où placer le pion ou le texte (`serre`, `lunette`, `pie`, `cueillette`, `citerne`, `tournesol`) |

## 7. Vérifier

- Équilibre mesuré sur le **vrai moteur** (`apps/server/outils/equilibre.ts`, horloge simulée, bots du jeu), 3, 4, 6 et 8 joueurs, au moins 300 parties chacun. À surveiller : Blinks par joueur (cible : proche de l’ancien, 0,5 à 1,2), part des tours avec un choix, part des tours avec une rencontre, écart entre premier et dernier, fréquence de chaque attraction, durée d’un tour.
- Tests serveur pour chaque règle et chaque cas limite. Tests GUT pour la carte, les scènes et les textes. Essais de bout en bout.
- Lisibilité : aucune case cachée par le décor de la Clairière, depuis aucun angle de la caméra de suivi.

## 8. Écarté

- Un deuxième plateau : le retour vise les règles, pas le nombre de cartes.
- Des îles séparées ou un étage : cela cache du jeu (retour de Rocma du 22 décembre).
- Des routes à double sens : illisibles sans connaître la case d’avant.
- Un carnet de tampons par quartier : une information de plus à l’écran pour chaque joueur.

## Sources

- https://www.mariowiki.com/Mega_Wiggler%27s_Tree_Party
- https://www.mariowiki.com/Goomba_Lagoon
- https://www.mariowiki.com/King_Bowser%27s_Keep
- https://www.mariowiki.com/Horror_Land
- https://www.mariowiki.com/Space_Land
- https://www.mariowiki.com/Woody_Woods
- https://www.mariowiki.com/Peach%27s_Birthday_Cake
