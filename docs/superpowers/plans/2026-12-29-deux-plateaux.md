# Deux plateaux : plan de réalisation

> **Pour les agents :** ce plan se réalise tâche par tâche (superpowers:subagent-driven-development). Chaque tâche est confiée à un
> sous-agent, puis relue par un autre. Les étapes se cochent (`- [ ]`).

**But :** remplacer le plateau de 78 cases par deux plateaux courts, le Potager de Saturne (29 cases) et Port-Brume (28 cases),
choisis au lobby.

**Architecture :** un plateau est un fichier JSON partagé qui dit aussi ses mécaniques et son ordre d’ouverture. Le serveur, le web
et Godot lisent ce fichier au lieu de supposer le Potager. Côté 3D, un « thème » par plateau donne ses quartiers, ses couleurs, son
ciel et son terrain.

**Outils :** TypeScript (vitest, `node --test`), Godot 4 (GUT), Blender par `outils/blender/modeler.sh`, Python 3.

**Conception :** `docs/superpowers/specs/2026-12-29-deux-plateaux-design.md` (à lire avant de commencer, elle fait foi).

## Règles pour toutes les tâches

- Dossier de travail : `/home/rocma/Dev/BlinkParty-deux-plateaux` (branche `feat/deux-plateaux`). Ne rien écrire dans
  `/home/rocma/Dev/BlinkParty`, où un autre chantier est en cours et d’où vient la partie montrée à la télé.
- Pas de commit, pas de push, pas de `npm install` (les `node_modules` sont liés à ceux de l’autre dossier). Aucun conteneur touché,
  aucun processus arrêté sauf les siens. Ne pas redéléguer.
- Commandes lourdes (vitest, `tsc`, Next, Godot, Blender, Playwright) : toujours `bash outils/lourd.sh <commande>`. Essais ciblés
  pendant l’écriture, suite complète une seule fois à la fin.
- Aucun son : `--audio-driver Dummy` pour Godot, `--mute-audio` pour Chrome.
- Ne modifier que les fichiers de sa tâche. Un besoin ailleurs se signale dans le compte rendu.
- Français soigné partout : accents, apostrophe ’, espace insécable avant « : ; ! ? ». Phrases courtes, mots de tous les jours.
- `DESIGN.md` a le dernier mot. Le jaune `#FFD23F` est réservé au Blink. Aucun élément de Nintendo. Pas de couleur en dur côté web.
- Prix du Blink 20, 30, 40 ; bleue +4, rouge −2, fermée +2 : inchangés.
- Le plateau `potager-saturne` (78 cases) reste chargeable, à l’identique, pour reprendre une partie déjà commencée.
- Une mécanique absente d’un plateau ne se voit nulle part : ni télé, ni téléphone, ni voix, ni film, ni bot, ni objet.

## Points à surveiller (chacun a son essai dans la tâche citée)

1. Une partie sauvegardée avant ce chantier (78 cases, sans les nouveaux champs) reprend sur son plateau, avec un péage de 5 (tâche 3).
2. Le Capitaine change de plateau alors que la télé a déjà construit l’autre : la télé montre le bon plateau au lancement (tâche 4).
3. « Au hasard », puis télé rechargée ou serveur relancé : le plateau tiré ne change plus (tâche 3).
4. Une vieille page reçoit un plateau qu’elle ne connaît pas : la carte se cache, le téléphone reste jouable (tâche 5).
5. À 8 joueurs sur 22 cases : jamais plus de la moitié des cases plantables prises par des Pousses (tâche 6).

## Fichiers

| Fichier | Rôle |
|---|---|
| `packages/shared/src/plateaux/{potager,port-brume}.json` | les deux cartes, leurs mécaniques, leur ordre d’ouverture |
| `packages/shared/src/plateau-{potager,port-brume}.ts` | les mêmes, générés pour TypeScript |
| `packages/shared/src/plateaux.ts` | registre : `PLATEAUX`, `plateauParId`, `PLATEAUX_PROPOSES`, `ChoixPlateau` |
| `game-design/simulation/tracer_plateaux.py` | écrit les deux JSON, les deux `.ts` et un aperçu |
| `game-design/simulation/verifier_petits_plateaux.py` | contrôle des deux cartes |
| `apps/plateau-godot/scripts/plateau/themes/{theme_plateau,theme_saturne,theme_potager,theme_port}.gd` | ce qui change d’un plateau à l’autre en 3D |
| `outils/blender/modeles/port_*.py` | modèles neufs de Port-Brume |

Ordre : tâches 1 et 2 ensemble, tout de suite (fichiers neufs seulement). Tâche 3 quand les trois améliorations en cours sont
finies et reportées dans ce dossier. Puis 4 et 5 ensemble ; 6, puis 7 ; 8 et 9 ensemble après 4 ; 10 et 11 à la fin.

---

### Tâche 1 : les deux cartes

**Crée :** `game-design/simulation/tracer_plateaux.py`, `game-design/simulation/verifier_petits_plateaux.py`, les deux JSON et les
deux `.ts` du tableau ci-dessus.

**Fournit :** même format que `potager-saturne.json`, plus ces clés :

```jsonc
"mecaniques": ["pousses", "tournesol", "citerne", "cueillette"],          // Port-Brume : ["navettes"]
"ouverture": { "rouges": 0.1, "paris": 0.2, "boutique": 0.35, "jardin": 0.45, "chaos": 0.6, "pie": 0.7, "final": 0.9 },
             // Port-Brume : { "rouges": 0.1, "paris": 0.2, "boutique": 0.35, "pie": 0.5, "chaos": 0.65, "final": 0.9 }
"ouvreCases": { "rouge": "rouges", "boutique": "boutique", "cadeau": "boutique", "chaos": "chaos", "vol_blink": "pie", "cueillette": "jardin" },
             // Port-Brume : la même sans « cueillette »
"premierBlink": "P11"                                                      // Port-Brume : "P12"
```

Chaque case porte aussi `"angle"` : 0, −90, 180 ou 90, l’angle de la caméra de suivi (0 au sud, −90 à l’est, 180 au nord, 90 à
l’ouest, la caméra étant à l’intérieur de la boucle).

**Potager** (`id` `potager`, `nom` « Potager de Saturne ») : D0 → P00 à sens unique ; boucle P00 à P21 ; Clairière
P04 → CS1 → CS2 → C0, puis C0 → CE1 → CE2 → P11 (aiguillage `est`) et C0 → CO1 → CO2 → P17 (aiguillage `ouest`).
Quartiers : `potager` P00–P10, `verger` P11–P21, `clairiere` les sept autres. Fourches : P04 et C0.

| Type | Cases |
|---|---|
| serre | P02, P12 |
| citerne / cueillette / vol_blink | C0 / P20 / P15 |
| boutique | P07, P18 |
| cadeau | P09, CO1 |
| chaos | P05, P14, CE1 |
| rouge | P03, P08, P13, P19, CS2 |
| bleue | les 12 autres |

**Port-Brume** (`id` `port-brume`, `nom` « Port-Brume ») : D0 → P00 à sens unique ; boucle P00 à P21 ; jetée
P12 → J1 → J2 → J3 → J4 → J5 → J6 → P16. Navettes 1 : P03 → P10 ; 2 : P09 → P17 ; 3 : P18 → P04. Quartiers : `grue` P00–P06,
`lanternes` P07–P13, `caisses` P14–P21, `jetee` J1–J6 ; un quai pour chacun des trois premiers. Fourches à pied : P12.

| Type | Cases |
|---|---|
| vol_blink | J4 |
| boutique | P06, P19 |
| cadeau | P08, P20, J3 |
| chaos | P05, P13, J5 |
| rouge | P02, P07, P11, P15, P21, J2 |
| bleue | les 13 autres |

- [ ] **Étape 1 : écrire le contrôle.** `verifier_petits_plateaux.py` reprend les règles de `verifier_plateau.py`, avec ces valeurs :
  types, quartiers, fourches, aiguillages et navettes exactement comme ci-dessus ; `emplacementsBlink` = toutes les bleues ;
  `premierBlink` parmi elles ; pas entre voisines de 3,0 à 5,5 m ; au moins 3,0 m entre deux cases quelconques ; marche de 0,7 m au
  plus ; au moins 6 cases d’une boutique à la suivante, navettes comprises ; jamais deux cases spéciales du même type à la suite ;
  aucun croisement de chemins vus de dessus ; huit places de départ ; chaque sortie nommée, à reculons comprise, en 24 signes au plus ;
  au Potager, C0 à 10,5 m au moins de toute case de la boucle ; à Port-Brume, chaque quai à moins de 6,5 m de ses deux cases.
- [ ] **Étape 2 : le lancer.** `python3 game-design/simulation/verifier_petits_plateaux.py` doit échouer (fichiers absents).
- [ ] **Étape 3 : écrire `tracer_plateaux.py`** et produire les cartes. La forme doit se lire d’un regard : le Potager est rond, le
  Port est anguleux (trois quais droits, une jetée qui avance dans le vide, à l’extérieur de la boucle).
- [ ] **Étape 4 : relancer le contrôle.** Attendu : `OK` pour chaque plateau, code 0.
- [ ] **Étape 5 : regarder.** `tracer_plateaux.py --apercu <dossier>` écrit une image par plateau (cases colorées par type, noms,
  flèches, navettes). Ouvrir les deux images et corriger ce qui se lit mal.

### Tâche 2 : les modèles de Port-Brume

**Crée :** `outils/blender/modeles/port_{ponton,ponton_bout,lanterne,guirlande,grue,cordage,filet,echoppe,bouee,pieux}.py` et les
`.glb` du même nom dans `apps/plateau-godot/assets/modeles/`. **Modifie :** `outils/blender/atelier.py` (couleurs seulement).

**Fournit :** couleurs `petrole` `#0C2B2E`, `brume_port` `#BFD8CF`, `bois` `#8A5A3C`, `cuivre` `#C9743A`. Le ponton mesure 4,0 m de
long (axe Y de Blender) sur 3,2 m de large, dessus à la hauteur 0, pour se poser bout à bout sous les cases. `port_lanterne` a une
ancre `Lumiere`, `port_grue` une ancre `Crochet`, `port_echoppe` une ancre `Enseigne`.

- [ ] **Étape 1 :** lire `outils/blender/atelier.py`, `modeles/quai.py`, `modeles/etal.py`, et les sections Rendu et Vérifier de
  `apps/plateau-godot/CLAUDE.md`.
- [ ] **Étape 2 :** écrire les dix modèles avec les mêmes procédés que l’existant (formes pleines, biseaux, occlusion peinte).
  Silhouettes franches, reconnaissables à trois mètres d’une télé : du bois anguleux, du cuivre, des cordages.
- [ ] **Étape 3 :** `bash outils/lourd.sh bash outils/blender/modeler.sh <noms>`. Attendu : aucun `[contrôle]`, dix `.glb` écrits,
  chacun sous 250 Ko.
- [ ] **Étape 4 :** les photographier tous dans Godot sous la lumière du jeu, avec une case et un pion pour l’échelle, et regarder
  l’image. Refaire ce qui se lit mal.

### Tâche 3 : le socle, partage et serveur

**Modifie :** `packages/shared/src/{plateau,evolution,protocole,index}.ts`, `potager-saturne.json` et son `.ts` (nouvelles clés, aux
valeurs d’aujourd’hui), `apps/server/src/moteur/`, `apps/server/src/{attractions,bots,evenements,objets,secours,salle}/`,
`outils/simulateur/src/`. **Crée :** `packages/shared/src/plateaux.ts`, `apps/server/tests/deux-plateaux.test.ts`.

**Fournit :**

```ts
export const MECANIQUES = ["pousses", "tournesol", "citerne", "cueillette", "lunette", "navettes"] as const;
export type IdMecanique = (typeof MECANIQUES)[number];
// Plateau gagne : mecaniques: readonly IdMecanique[]; ouverture: Partial<Record<IdNouveaute, number>>;
//                 ouvreCases: Partial<Record<TypeCase, IdNouveaute>>; premierBlink: IdCase. CasePlateau gagne : angle?: number.
// QuartierPlateau gagne "grue" | "lanternes" | "caisses" | "jetee" ; libellés « le quai de la Grue », « le quai des Lanternes »,
//                 « le quai aux Caisses », « la Jetée ». NOUVEAUTES gagne "jardin" et "pie".
export const PLATEAUX_PROPOSES = ["potager", "port-brume"] as const;
export type ChoixPlateau = (typeof PLATEAUX_PROPOSES)[number] | "hasard";
export function plateauParId(id: string | undefined): Plateau | null;
export function aMecanique(plateau: Plateau, id: IdMecanique): boolean;
// Le plateau devient un argument obligatoire, en dernier, pour que le compilateur montre tous les appels à revoir :
tourNouveaute(id, toursTotal, plateau)   // Infinity si le plateau n’a pas cette nouveauté
nouveautesDuTour(tour, toursTotal, plateau); nouveautesOuvertes(tour, toursTotal, plateau)
typeVisible(type, ouvertes, plateau); ouvertureDe(type, plateau)
objetsEnVente(ouvertes, plateau)         // sans « cle_navette » si le plateau n’a pas de navettes
// Partie.definirPlateau(joueurId, choix: unknown): void ; message `reglages { plateau?: ChoixPlateau }` ; EtatPublic.reglages.plateau?
```

Décisions : `PartieRoom` crée ses parties sur `potager` ; `new Partie` sans option garde `GRAPHE` (78 cases) pour les essais
existants. « Au hasard » tire **au moment du choix** et publie aussitôt `plateau.id`, pour que la télé le construise en attendant. Le
choix et le tirage sont sauvegardés, et gardés quand on rejoue. Les duels s’ouvrent avec `pie` là où cette nouveauté existe, sinon
avec `attractions` ; le Tournesol payant avec `jardin`, sinon `attractions`. Sans la mécanique, l’état public n’a ni `tournesol`, ni
`citerne`, ni `pousses`, ni `peage`, et `navettesOuvertes` vaut `[]`. L’événement `grand_depart` ne se tire qu’avec des navettes, le
bonus « voyageur » n’est proposé qu’avec des navettes.

- [ ] **Étape 1 : essais d’abord**, dans `deux-plateaux.test.ts` :
  - « le Capitaine choisit le plateau au lobby, et lui seul » : refus d’un autre joueur, d’un choix inconnu (`plateau_invalide`), et une
    fois la partie lancée ;
  - « au hasard : le plateau tiré survit à une sauvegarde et à une restauration » ;
  - « une partie d’avant reprend sur ses 78 cases » : instantané sans les nouveaux champs, `plateau.id` égal à `potager-saturne` ;
  - « au Potager : ni navette, ni Clé de navette, ni Grand départ », « à Port-Brume : ni Citerne, ni Pousse, ni Tournesol, ni
    Cueillette », vérifiés sur l’état public et sur toutes les offres d’objets de 30 parties de bots ;
  - « premier tour : Serres ouvertes au Potager, navettes ouvertes à Port-Brume » ;
  - « une partie de bots se termine sur chaque plateau », à 3, 4 et 8 joueurs.
- [ ] **Étape 2 :** les voir échouer (`bash outils/lourd.sh npx vitest run tests/deux-plateaux.test.ts`, dans `apps/server`).
- [ ] **Étape 3 :** écrire le code.
- [ ] **Étape 4 :** les voir passer, puis la suite complète du serveur, `tsc` pour partagé, serveur et simulateur. Attendu : aucun échec.

### Tâche 4 : le socle 3D

**Modifie :** `apps/plateau-godot/scripts/plateau/{plateau,donnees_plateau,evolution,terrain,decor_lointain}.gd`, `scripts/son/sons.gd`,
`scripts/partie/demo_partie.gd`, `outils/exporter.sh`. **Crée :** les quatre thèmes, `tests/test_themes.gd`.

**Fournit :**

```gdscript
class_name ThemePlateau                      # classe de base, une sous-classe par plateau
static func pour(id: String) -> ThemePlateau # inconnu : le thème du Potager, avec un avertissement
var fichier: String                          # res://donnees/<id>.json
func quartiers() -> Dictionary               # nom -> chemin de la scène (chargée à la demande, jamais préchargée)
func palettes() -> Dictionary                # nom de quartier -> couleurs du sol, même forme que Terrain.PALETTES
func ciel() -> Dictionary                    # couleurs du ciel et du soleil, de jour et au Crépuscule
func nouveau_terrain() -> Terrain
func nouveau_lointain() -> DecorLointain
# DonneesPlateau.angle(case_id) -> float : l’angle de la case, sinon celui de son quartier
# Plateau.changer_plateau(id: String) -> void : vide `_racine_decor` et reconstruit par tranches ; sans effet si c’est déjà lui
```

`--plateau=<id>` choisit le plateau dans les captures et la démo. Navettes, Tournesol, Citerne, Pousses : construits seulement si le
plateau a la mécanique. `theme_port.gd` et `theme_potager.gd` réutilisent d’abord les quartiers existants : le décor vient ensuite.

- [ ] **Étape 1 : essais d’abord** (`test_themes.gd`) : chaque plateau se construit sans erreur ; `changer_plateau` pendant la
  construction puis après laisse un seul plateau et le bon ; Port-Brume n’a ni Citerne ni Tournesol, le Potager n’a pas de vaisseau ;
  toutes les cases des trois JSON ont un angle.
- [ ] **Étape 2 :** les voir échouer, écrire le code, les voir passer, puis toute la suite GUT.
- [ ] **Étape 3 :** captures d’ensemble et de suivi des trois plateaux, et les regarder. L’ancien doit être identique à avant.

### Tâche 5 : le téléphone et la télé web

**Modifie :** `apps/web/src/telephone/{Lobby,CartePartie,parcours,MonTour,EcranTelephone}.tsx/ts`, `apps/web/src/tele/Lobby.tsx`,
`apps/web/src/lib/`, `apps/web/src/composants/{carte-plateau,mini-carte}/`, `apps/web/src/apercu/`, les styles.

Au lobby, le Capitaine voit « Plateau » avec trois choix : « Potager de Saturne », « Port-Brume », « Au hasard ». Les autres voient le
choix. La télé l’affiche avec les réglages. La carte du téléphone prend `plateauParId(etat.plateau.id)` et les couleurs du plateau.

- [ ] **Étape 1 : essais d’abord** : le choix envoie `reglages { plateau }` ; un non-Capitaine n’a pas de bouton ; plateau inconnu :
  pas de carte, pas d’exception ; les routes de `parcours.ts` sont justes sur les deux plateaux.
- [ ] **Étape 2 :** écrire, puis suite web complète, `tsc`, lint. Attendu : aucun échec.
- [ ] **Étape 3 :** captures du lobby et de la carte sur téléphone, pour chaque plateau, et les regarder.

### Tâche 6 : la Pousse qui grandit

**Modifie :** `apps/server/src/moteur/{pousses-moteur,types,vues}.ts`, `reglages.json` (et sa copie), `protocole.ts`,
`apps/plateau-godot/scripts/plateau/pousses.gd`, l’affichage du péage à la télé et au téléphone.

**Fournit :** réglages `pousses.stades: [3, 5, 8]`, `pousses.par_joueur: 2`, `pousses.par_joueur_des_5: 1` ;
`PousseEtat.tour?: number` ; `PoussePublique` gagne `stade: 1 | 2 | 3` et `peage: number` ; `montantPeage(p, pousse): number`.

Une Pousse change de stade à chaque nouveau tour de table : semis (3) le tour où on la plante, pousse (5) au suivant, citrouille (8)
ensuite. Double au Crépuscule, comme avant. À 5 joueurs et plus, une seule Pousse par joueur. Sur `potager-saturne`, ou sans `tour`
(vieille sauvegarde) : péage de 5, sans croissance.

- [ ] **Étape 1 : essais d’abord** : 3, 5, 8, puis 8 ; 6, 10, 16 au Crépuscule ; 5 fixe sur l’ancien plateau ; à 8 joueurs, une
  Pousse chacun, donc 8 au plus sur 17 cases ; replanter fait faner la plus ancienne ; le propriétaire ne paie jamais.
- [ ] **Étape 2 :** écrire, faire passer, puis capture des trois stades côte à côte, à la distance de la caméra de jeu.

### Tâche 7 : l’équilibre

**Modifie :** `apps/server/outils/equilibre.ts` (`--plateau` accepte aussi un identifiant), `reglages.json`, l’ordre des types des deux
cartes si besoin (par `tracer_plateaux.py`). **Crée :** `game-design/05c-deux-plateaux.md` (mesures et valeurs retenues).

Un tour complet : le pion franchit la couture P21 → P00, à pied ou en vol, après être parti du départ.

- [ ] **Étape 1 :** ajouter trois mesures : part des joueurs ayant bouclé, usage de la mécanique principale par joueur (Graine plantée
  ou navette prise), victoires par rang de départ. Un essai sur une partie à graine fixe vérifie le compte.
- [ ] **Étape 2 :** 500 parties de 90 minutes par plateau à 4 joueurs, puis à 8. Attendu à 4 joueurs : au moins 90 % bouclent ; au
  moins un usage par joueur en moyenne, et la part de joueurs à zéro est notée. À 4 et à 8 : aucun rang à plus de 1,25 fois sa part.
- [ ] **Étape 3 :** régler ce qui n’y est pas, une valeur à la fois, et noter avant et après. Ne jamais arrondir un résultat en
  réussite : ce qui reste hors but s’écrit tel quel.

### Tâche 8 : le décor du Potager

**Modifie :** `theme_potager.gd`, `scripts/plateau/quartier_{potager,verger,clairiere}.gd`, `decor_potager.gd`.

- [ ] Même univers qu’aujourd’hui, resserré autour de 29 cases : on voit tout le plateau d’un regard. Les deux Serres sont les
  bâtiments les plus visibles de la boucle. Tournesol et Citerne au centre.
- [ ] `test_regards.gd` passe sur `potager` (rien ne cache une case ni un pion). Captures : ensemble, suivi dans chaque quartier,
  Crépuscule, huit Pousses ; les regarder, corriger, recommencer.

### Tâche 9 : le décor de Port-Brume

**Crée :** `scripts/plateau/terrain_port.gd` (`extends Terrain`), `lointain_port.gd`,
`quartier_{grue,lanternes,caisses,jetee}.gd` et leurs scènes. **Modifie :** `theme_port.gd`.

- [ ] Pontons sous les cases, rochers de lune sous les pontons, mer de nuages en dessous, lanternes le long du chemin. Un repère par
  quai : la grue, les guirlandes de lanternes, les caisses. La Pie au bout de la jetée. Les trois vaisseaux se voient de partout.
- [ ] Contrastes mesurés entre cases et pontons, à écrire dans `DESIGN.md` avec la palette. Rendu Compatibility : ni brouillard
  volumétrique, ni éblouissement ; lumières peintes plutôt que des dizaines de lampes.
- [ ] `test_regards.gd` passe sur `port-brume`. Mêmes captures que la tâche 8, plus un vol. Images par seconde et nombre d’objets
  comparés à l’ancien plateau : pas plus lourd.

### Tâche 10 : textes, voix, films, documents

**Modifie :** textes d’événements et d’introduction, `voix-regles.ts`, présentations, `DESIGN.md`, `game-design/`,
`apps/plateau-godot/CLAUDE.md`.

- [ ] Relever chaque voix et chaque film qui parle d’une mécanique absente du plateau, ou d’une règle changée. Essai : aucune réplique
  ni aucun film déclenché ne nomme une mécanique absente, sur 30 parties de bots par plateau.
- [ ] Texte à l’écran quand la voix n’est plus juste. Liste des répliques à refaire, sans les enregistrer.
- [ ] `/slop-check` sur les écrans et les textes touchés.

### Tâche 11 : relecture et vraie partie

- [ ] Deux relecteurs qui n’ont rien construit : l’un pour le code et les règles, l’autre pour l’image et la lisibilité à trois mètres.
- [ ] Toutes les suites (serveur, web, GUT, types, lint, essais de bout en bout), une fois, à la fin.
- [ ] Une partie complète de quatre bots par plateau, regardée du début au podium, captures à chaque palier.
- [ ] Demander à Rocma avant de reconstruire la version installée : cela arrête la partie en cours.
