# Plateau : place de départ, navettes et cases (22/12/2026)

## État au 22/12/2026, 11 h

Construit et dans le projet : 55 cases et la place de départ D0, relief adouci, quais et vaisseaux, réglage `navettes_ouvertes` (2),
cadrage du départ, trajet en navette. Règles et tracé à jour : `game-design/05b-plateau-potager-saturne.md`.

**Changement de cap de Rocma** : plus rien ne vole au-dessus du plateau. Le vol prévu plus bas (§ 4 et § 6, étape 7) est remplacé
par une **plongée dans la planète**. Les règles ne changent pas : un lien direct, un pas.

| Sujet | Où | Ce qui est fait |
|---|---|---|
| Vaisseaux et trappes | `scripts/plateau/navettes.gd` | `poser(num, quai, u)` place un vaisseau : u = 0, il est posé ; u = 1, il est sous la trappe. Il rétrécit à 46 % pour passer (il fait jusqu’à 5 m, le quai 3,4 m). La trappe est un disque posé sur le quai, sans percer le modèle |
| Trajet | `scripts/partie/trajet_navette.gd` | Cinq étapes : embarquement 1,2 s, plongée 1 s, caméra 1,6 s, sortie 1 s, dépose 0,8 s. Tout est dans ce fichier pour pouvoir changer d’idée |
| Durées | `rythme.json` | Cinq clés `navette_*` ; `vol_navette` (5,6 s) est leur somme, et le serveur attend cette durée. Un test le vérifie |
| Sol sous les quais | `scripts/plateau/terrain.gd` | L’île avance sous chaque quai. Au Potager et au Port, le centre du quai était au-dessus du vide |
| Cadrage | `scripts/plateau/plateau.gd` | `cadrer_depart` et `cadrer_quai` centrent l’action dans `ZoneEcran.action`, à droite des scores et au-dessus de la carte du joueur |
| Tests | `test_relief.gd`, `test_trajet_navette.gd`, `test_depart_navettes.gd` | Sol sous les 55 cases, hauteur pendant un trajet, trappe, vaisseau qui ne cache rien, trajet complet et interrompu, rangée de départ cadrée |

Écarts avec la conception d’origine :
- le quai se cadre à 17 m, mais pas « à 70 % du trajet case → quai » : 74 % si le quai est derrière le chemin (Potager), 36 % s’il est devant ;
- à 8 joueurs, le départ se cadre à 16,5 m et non 15,5 m, à cause de la colonne des scores.

Équilibre avec les nouveaux prix (1 500 parties par configuration, sans les événements aléatoires) : 0,109 Blink par joueur et par tour
sur l’ancien plateau, 0,114 avec une navette ouverte, 0,116 avec deux.

La suite du document est la conception d’origine, gardée pour ses mesures. Elle a été écrite avant la construction : « Actuel » et
« Proposé » datent de ce moment-là, et ses fichiers étaient dans un dossier temporaire.

---

Trois états mesurés, à ne pas confondre :
- **HEAD** : commit 924132e, ce que Rocma a vu à la télé.
- **Actuel** : copie du projet à 9 h 45, avec les cases Blender, la nouvelle caméra (16 m, écarts) et le nouveau rythme des autres agents.
- **Proposé** : l’état actuel, plus les données et le code ci-dessous.

## 1. Décisions à prendre

| Décision | Recommandation | Pourquoi |
|---|---|---|
| 55 ou 64 cases | **55 + la place de départ** | Détours aérés, répartition presque identique. 64 donne environ 8 % de Blinks en moins, mais le prix règle mieux la rareté |
| Vaisseaux ouverts par tour | **2 sur 3** (aujourd’hui 1) | Avec 1, un vol tous les 40 tours de joueur environ : le vaisseau ne se verrait presque jamais |
| Coût du vol | **1 pas** | 1, 3 ou « fin du trajet » donnent le même résultat à la simulation |
| Relief | **L’adoucir** (4,2 m → 0,7 m entre voisines au plus) | C’est lui, avec les navettes, qui cache les cases et fait tourner la caméra |

## 2. Mesures

### Départ, 8 joueurs
| | HEAD | Proposé (prototype sur HEAD) |
|---|---|---|
| Distance entre voisins | 0,47 à 0,58 m pour sept pions | 1,80 m |
| Taille des pions | sept pions à 57 % | huit à 100 % |
| Part visible, moyenne | 42 % | 98 % |
| Part visible, pire cas | 0 % (Samir, derrière la colline) | 92 % |

P39 est 4,2 m plus haut que P00, à 3 m : c’est la « colline ».

### Plateau entier (une vue par case suivie)
| | HEAD | Actuel | Proposé |
|---|---|---|---|
| Vues où une navette cache une case à plus de 15 % | 22/55 (30/55 sans le bras) | 30/55 | **0/56** |
| Symbole tourné de plus de 10° sur la case suivie | 43/55 | 15/55, jusqu’à 38° | **0/56** |
| Élévation modifiée par la caméra | sans objet | 19/55 | **0/56** |
| Case suivie cachée à plus de 15 % | P20 100 %, B2c 71 %, B4c 59 % | 15/55, B2c 70 % | **aucune** |

La nouvelle caméra protège le pion, mais en tournant (jusqu’à 38°) elle refait lire « × » au lieu de « + » : P17, P18, P19, P23, P34.
Avec le nouveau plateau, elle n’a plus besoin de tourner.

Limites : seuils de 15 % et 10° choisis par moi ; aucune lecture testée avec de vraies personnes à 3 m.

## 3. Place de départ
- Case `D0`, type `depart`, **première** de la liste (`ids[0]` : `partie.ts` et `phases.ts` n’ont alors rien à changer).
- Lien `D0 → P00`, `sensUnique: true`.
- Places (x, y ; z 1,3) : −7,3/−5,0 ; −5,5/−5,2 ; −3,7/−5,33 ; −1,9/−5,39 ; −0,1/−5,39 ; 1,7/−5,33 ; 3,5/−5,2 ; 5,3/−5,0.
- Caméra : lacet 0, distance 15,5, élévation 38°, regard (−1 ; −3,4 ; z 1,7).
- Place fixe par joueur. Pseudos sur deux hauteurs alternées. Aucun décor haut dans le rectangle x −9,5 à 7,5, y −9 à 8.

Règles :
- Quitter la place coûte 1 pas : un 1 mène sur P00. Aujourd’hui un 1 mène sur P01.
- On n’y revient jamais, ni en faisant le tour, ni en reculant (P00 recule vers P39).
- Demi-tour au premier tour : P00 puis P39, P38.
- Téléportation : D0 exclue. Échange de places : peut y envoyer quelqu’un pendant le premier tour, sans blocage.
- P00 passe de rouge à bleue et P06 de bleue à rouge, pour qu’un 1 au premier lancer ne coûte rien.

## 4. Vaisseau à quai

| Vaisseau | Embarquement | Dépose | Gain |
|---|---|---|---|
| 1 | P03 (Potager) | P24 (Port) | 21 cases en 1 pas |
| 2 | P13 (Observatoire) | P34 (Verger) | 21 cases en 1 pas |
| 3 | P23 (Port) | P04 (Potager) | 21 cases en 1 pas |

Règles :
- Le vol est un pas. Le pion continue ensuite avec les pas qui lui restent.
- Le dé ne s’arrête jamais en vol. S’il s’arrête sur la case d’embarquement, la case s’applique ; on embarque au tour suivant si le vaisseau est là.
- Jamais à l’envers. Demi-tour et recul passent par la boucle.
- Ouvert = vaisseau posé et feu allumé. Fermé = quai vide.
- Clé de navette : les trois vaisseaux arrivent à quai pour ce joueur.
- Bonus Voyageur : un vol compte pour une navette empruntée.

Quais (x, y, z) :

| Quai | Centre | Rôle |
|---|---|---|
| Potager | 10,5 ; −4,9 ; 1,5 | départ 1, arrivée 3 |
| Observatoire | 25,4 ; 10,6 ; 3,7 | départ 2 |
| Port | 19,5 ; 25,2 ; 1,3 | départ 3, arrivée 1 |
| Verger | 4,6 ; 18 ; 4,0 | arrivée 2 |

**À corriger au cadrage** : à l’Observatoire, au Port et au Verger, le quai est entre la caméra et le chemin. En suivi normal, les cartes des
joueurs coupent le vaisseau en deux (`cases/planche-cases.png`). Pendant le choix de route et l’embarquement, regarder le point situé à
70 % du trajet case → quai, à 17 m : le bord du quai tombe à y ≈ 840 px, au-dessus des cartes (≈ 880 px). Calculé, non filmé.

Modèle Blender :
- `quai.glb` existe déjà (3,4 × 4,6 × 2,2 m), ancres `Navette` (0 ; 0,42 ; 0), `Embarquement` (0 ; 0,05 ; 2,75), `Feu`. Le garder.
  Tourner sa rampe vers le chemin, puis deux bouts d’allée jusqu’aux cases de départ et d’arrivée.
- `vaisseau.glb` manque : 2,6 m de long, 1,9 m de large, 1,6 m de haut au plus, cockpit ouvert pour voir le pion, avant vers +Z.
  Ancres `Siege` (0 ; 0,55 ; 0,1) et `Reacteur`. L’aire de pose du quai fait 2,3 m de diamètre intérieur.
- Vol : embarquement 0,8 s, vol 2,9 s, dépose 0,8 s, soit `vol_navette` = 4,5 s (proposition à juger à l’écran).

### Sort des neuf cases suspendues
| Type | 64 actuel | 55 proposé |
|---|---|---|
| Bleue | 28 (43,8 %) | 23 (41,8 %) |
| Boutique | 13 (20,3 %) | 11 (20,0 %) |
| Rouge | 11 (17,2 %) | 9 (16,4 %) |
| Chaos | 8 (12,5 %) | 8 (14,5 %) |
| Cadeau | 2 (3,1 %) | 2 (3,6 %) |
| Vol de Blink | 2 (3,1 %) | 2 (3,6 %) |

B2b passe de bleue à cadeau pour remplacer celui de N2b. Variante à 64 prête : `propose-64.json` (quatre détours de 6 cases).

### Simulation (1 000 parties par ligne, moyenne de 12 durées × nombres de joueurs)
Réglages de HEAD : **Blink à 20 pièces**, avant la hausse des prix. À relancer avec les nouveaux prix ; seules les différences comptent.

| Plateau | Blinks par joueur et par tour | Tours avec navette |
|---|---|---|
| Actuel, 64 cases | 0,164 | 2,4 % |
| 55, 1 vaisseau ouvert, 1 pas | 0,168 | 2,6 % |
| 55, vol à 3 pas | 0,168 | 1,0 % |
| 55, le vol termine le trajet | 0,165 | 2,3 % |
| 55, 2 vaisseaux ouverts | 0,170 | 6,0 % |
| 55, 3 vaisseaux ouverts | 0,173 | 9,1 % |
| 55, sans navette | 0,155 | 0 |
| 64 au sol, 1 pas | 0,154 | 2,6 % |

Les lignes « 3 pas », « 2 ouverts », « 3 ouverts » et « sans navette » datent d’avant l’échange P00/P06 (effet mesuré sur la ligne à 1 pas : 0,169 → 0,168).
À 4 joueurs et 8 tours (32 tours de joueur), cela fait environ 1, 2 ou 3 vols par partie avec 1, 2 ou 3 vaisseaux ouverts.

## 5. Cases
Les cases Blender déjà dans le projet donnent forme, couleur et symbole en relief. Il manque :

1. **Un symbole droit partout.** Aujourd’hui, l’angle est fixé par quartier : aux frontières, la case voisine est couchée (le « − » de P39 se lit « | »).
   Séparer dans le `.glb` le socle (fixe) et le symbole (nœud `Symbole`), puis tourner ce nœud selon l’angle réel de la caméra.
   Un shader équivalent est prêt : `symbole_droit.gdshader`.
2. **La valeur écrite** sur les bleues et les rouges, lue du serveur, jamais en dur.
   Piège constaté : `TextMesh` casse le « 4 » de la police (contours superposés). Utiliser `Label3D`.
3. **Un objet debout derrière la case**, à (−0,9 ; −1,0) m vu de la caméra, 1,1 m de haut : reste lisible quand un pion couvre le symbole.

| Case | Sur la case | Objet debout |
|---|---|---|
| Bleue | « +4 » | pile de pièces argent, une pièce de face (`piece.glb`) |
| Rouge | « −2 » | bourse percée, une pièce qui tombe |
| Boutique | auvent | kiosque `station.glb`, « Boutique » écrit ; un seul kiosque pour P26-P27 et P23-P24, sinon les enseignes se chevauchent |
| Chaos | spirale | toupie qui tourne lentement |
| Cadeau | paquet à ruban | boîte à ruban |
| Vol de Blink | masque | panneau : œil du Blink et flèche |
| Blink | œil | `blink.glb` et prix écrit |

Le violet `#9670FF` du Vol de Blink est aussi une couleur de joueur : `#6D78C8` éviterait la confusion.
Dans mon prototype, les pièces se lisent mal de loin : l’objet bleu est à refaire dans Blender. La bourse, la boîte et le panneau se lisent.

## 6. Plan d’exécution

| Ordre | Fichiers | Changement | Risque |
|---|---|---|---|
| 1 | `packages/shared/src/constantes.ts`, `plateau.ts` | type `depart`, `sensUnique` | faible |
| 2 | `apps/server/src/moteur/plateau.ts`, `route-moteur.ts`, `tour-joueur.ts`, `bonus/voyageur.ts`, `cases/chaos/teleport.ts` | `serveur-vaisseau.patch` | moyen |
| 3 | `packages/shared/src/rythme.json` et sa copie Godot | `vol_navette` : 4.5 (sans elle, le patch 2 lit une durée absente) | faible |
| 4 | `plateaux/potager-saturne.json`, `plateau-potager-saturne.ts`, `apps/plateau-godot/donnees/potager-saturne.json` | `propose-55.json` dans les trois | **fort** |
| 5 | Godot : `donnees_plateau`, `terrain`, `chemins`, `quartier`, `quartier_potager`, `case_plateau`, `plateau`, nouveaux `quais`, `place_depart` | `godot-plateau.patch` | moyen |
| 6 | `plateau.gd` : `_slot`, `suivre_joueur` ; `partie.gd` | place fixe par joueur sur D0, cadrage du départ | moyen |
| 7 | `animateur_plateau.gd::_pas`, `pion.gd::parcourir` | sauts, embarquement, vol, dépose, sauts | **fort** |
| 8 | `visite_plateau.gd::case_pour("navette")`, `demo_partie.gd` | viser les quais ; D0 et P24 au lieu de P00 et N1a | faible |
| 9 | `phases.ts` (ouverture), `notions.ts`, `cle-navette.ts`, `apps/web/src/lib/libelles.ts:35`, `scenarios.ts:87`, `ApercuPlateauGodot.tsx:24` | 2 vaisseaux ouverts, textes, aperçus | moyen |
| 10 | `simuler.py`, `verifier_plateau.py` | départ `ids[0]`, `sensUnique`, vols, 56 cases, D0 sans retour | faible |
| 11 | Cases : nœud `Symbole`, valeurs, objets | § 5 | faible |

Pièges :
- **Étapes 2 et 4 ensemble.** Sans `sensUnique`, le vaisseau se prend à l’envers et D0 devient un cul-de-sac.
- **Terrain et chemins** : un lien P03 → P24 non exclu trace une route en travers du plateau.
- **Parties sauvegardées** : un pion resté sur une case N lève « Case inconnue ». Donner un nouvel identifiant au plateau ou replacer ces pions.
- `navetteOuverte` est un seul numéro dans le protocole : passer à 2 ouverts demande une liste, ou le numéro **fermé**.
- `godot-plateau.patch` est un prototype : quais et vaisseaux en formes simples et modèle Kenney, option de test `--vaisseaux=` à retirer.
  Il ne contient ni l’étape 6 ni l’étape 7 (l’étape 6 est prototypée sur HEAD dans `proto/scripts/plateau/plateau.gd`).

## 7. Tests qui cassent (constaté)
Serveur, avec le patch et les données (4 échecs, 514 réussites) :
- `economie-son-routes.test.ts` : « navette numérotée, singulier pour une case ».
- `plateau-potager.test.ts` : « utilise 64 cases, P00 comme départ… » et « permet une seule navette par tour et applique navetteRetour en arrière ».
- `fin-rattrapage.test.ts` échoue aussi sans mes changements, à cause de l’emplacement de ma copie. Pas lié au plateau.

Les parties complètes jouées par des bots (4 et 8 joueurs) passent. `audit-vaisseau.test.ts` (2 tests, réussis) couvre départ, demi-tour, recul et vol.
Compilation serveur et téléphone : aucune erreur.

Godot, prototype sur HEAD (5 échecs sur 59) :
- `test_donnees_plateau.gd` : `test_plateau_complet`, `test_navette_fermee_non_empruntable`.
- `test_camera_volumes.gd` : `test_sans_bras_la_camera_traverse_des_volumes`, `test_le_pan_vert_du_port_est_evite`.
- `test_visite_plateau.gd` : `test_chaque_arret_trouve_une_case_sur_le_vrai_plateau`.

Dans la copie du projet de 9 h 45, sans mes changements, 2 tests Godot sur 60 échouaient déjà (durées de `rythme.json` et délai du lecteur d’événements).

`verifier_plateau.py` refuse le nouveau plateau : 60 à 68 cases attendues, D0 sans retour, répartition des types.

## 8. Non vérifié
- Vol animé, embarquement, dépose : conçus, pas codés.
- Place de départ et valeurs « +4 » : prototypées sur HEAD, pas sur l’état actuel.
- Fluidité sur la télé et export Web.
- Équilibre avec les nouveaux prix du Blink.
