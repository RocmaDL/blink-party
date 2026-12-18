# Refonte du plateau en Godot (tour par tour) : plan d’implémentation, phase 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** livrer une maquette jouable Godot du plateau (à faire valider par Rocma sur sa télé) et, en parallèle, le moteur serveur tour par tour, ainsi que le tracé de 64 cases.

**Architecture:** trois chantiers parallèles sur la branche `refonte/plateau-godot`, chacun dans ses propres dossiers. A : projet Godot `apps/plateau-godot` exporté en web sans threads, affiché dans une iframe par une page d’aperçu Next qui lui envoie des messages (`postMessage`). B : le moteur Colyseus passe du simultané au tour par tour et attend la télé (`tele:fini`). C : le tracé de 64 cases et la re-simulation de l’économie. Les plans du plateau complet, des téléphones et de l’intégration seront écrits après la validation de la maquette.

**Tech Stack:** Godot 4.8 (GDScript typé, rendu Compatibility, export web « nothreads »), GUT pour les tests GDScript, Next.js 16, Colyseus 0.18, TypeScript, Vitest, Python pour la simulation.

**Spec:** `docs/superpowers/specs/2026-12-18-refonte-plateau-godot-design.md` (validé le 18/12), avec `docs/recherche-claude-godot.md`.

## Global Constraints

- Godot 4.8 (`~/.local/bin/godot`), rendu **Compatibility**, export web **sans threads** (modèles `web_nothreads_*` déjà installés), aucune option PWA (elle impose COOP/COEP).
- Réseau local en HTTP ; la page télé Next garde la seule connexion Colyseus.
- Messages du pont versionnés : `{ type, version: 1, donnees }`.
- Rythme : annonce du joueur 1,5 s ; dé 1,5 s ; 0,45 s par case ; effet de case 1,5 s ; scène 8 s au plus ; fin 0,5 s ; début de tour 8 s ; choix objet ou dé 20 s puis dé automatique ; embranchement 8 s ; achat Blink ou Station 8 s.
- Lisibilité : une case mesure au moins 120 px de diamètre à l’écran en 1080p à la distance de suivi ; textes télé ≥ 36 px ; une seule chose en mouvement à la fois.
- Style : `DESIGN.md` fait foi (palette, 8 astres et couleurs de `@blink/shared`, Blink jaune `#FFD23F`).
- Modèles : uniquement Kenney Space Kit, Nature Kit, Platformer Kit (CC0, zips dans `~/Téléchargés/blink-assets/`), copiés avec leur `License.txt`.
- Interdit : tout élément visuel ou sonore de Nintendo ou de Mario Party.
- Textes affichés en français (accents, apostrophe ’, espace insécable avant « : », « ? », « ! »).
- Aucune `git push`. Les agents ne committent pas : la coordination committe après revue.

## Review Focus

1. **Iframe pas encore prête** quand Next reçoit les premiers messages (Godot met plusieurs secondes à charger) : Next garde le dernier `etat` et les `evenements` en attente et les rejoue dès `pret`. C’est le même défaut que celui du lobby corrigé le 18/12. Test : tâche A3, étape 1.
2. **Télé absente ou rechargée pendant le tour d’un joueur** : le serveur ne bloque jamais (délai de secours) et la télé reprend à l’étape en cours. Tests : tâche B3, étapes 1 et 3.
3. **Joueur actif déconnecté** au début de son tour ou pendant son choix : son tour se joue seul (dé et choix par défaut) après 1,5 s, sans attendre les 20 s. Test : tâche B2, étape 1.
4. **Un même déplacement qui croise un embranchement, puis le Blink, puis la Station** : les pauses s’enchaînent dans l’ordre du chemin, sans double pause ni pas sauté. Test : tâche B2, étape 1.
5. **Plusieurs pions sur la même case** pendant que la caméra suit le joueur actif : le pion actif reste devant et lisible, les autres sont décalés. Vérification visuelle : tâche A2, étape 4.

---

## Chantier A : maquette jouable Godot

### Task A0 : projet Godot, règles, export et captures

**Files:**
- Create: `apps/plateau-godot/project.godot`, `apps/plateau-godot/export_presets.cfg`, `apps/plateau-godot/CLAUDE.md`, `apps/plateau-godot/outils/exporter.sh`, `apps/plateau-godot/outils/capturer.sh`, `apps/plateau-godot/assets/tiers/kenney/{space-kit,nature-kit,platformer-kit}/` (modèles GLB utiles + `License.txt`), `apps/plateau-godot/addons/gut/` (GUT compatible 4.8)
- Modify: `package.json` racine (script `"plateau:exporter": "bash apps/plateau-godot/outils/exporter.sh"`), `.gitignore` (`apps/web/public/plateau/`, `apps/plateau-godot/.godot/`)

**Interfaces:**
- Produces: `bash apps/plateau-godot/outils/exporter.sh` → écrit `apps/web/public/plateau/index.html`, `.js`, `.wasm`, `.pck` ; `bash apps/plateau-godot/outils/capturer.sh <scene.tscn> <sortie.png> [secondes]` → capture 1920 × 1080 prise par la caméra du jeu sous `xvfb-run` (jamais `--headless`), et `--video <sortie.avi>` pour `--write-movie`.

- [ ] **Step 1 :** écrire `CLAUDE.md` du projet Godot à partir des recommandations 2, 3, 6, 7 et 10 de `docs/recherche-claude-godot.md` : GDScript 4 typé, aucune syntaxe Godot 3 (`yield`, `export var`, `$Tween`), une capture regardée après chaque modification visible, tests GUT pour la logique, pas d’effet plein écran sur les normales.
- [ ] **Step 2 :** créer `project.godot` (rendu `gl_compatibility`, fenêtre 1920 × 1080, étirement `canvas_items`, autoload `Pont` vers `res://scripts/pont/pont.gd` créé vide) et `export_presets.cfg` (préréglage « Web », `variant/thread_support=false`, sortie `../web/public/plateau/index.html`).
- [ ] **Step 3 :** copier les modèles nécessaires des trois zips Kenney (GLB et `License.txt`), installer GUT dans `addons/gut/`, lancer `godot --headless --path apps/plateau-godot --import`.
  Expected : import sans erreur.
- [ ] **Step 4 :** écrire `exporter.sh` et `capturer.sh`, puis exporter une scène vide et en capturer une image.
  Run : `npm run plateau:exporter && ls apps/web/public/plateau/` → `index.html index.js index.wasm index.pck` présents ; `bash apps/plateau-godot/outils/capturer.sh res://scenes/vide.tscn /tmp/.../vide.png` → PNG 1920 × 1080 non noir.
- [ ] **Step 5 :** relever le poids de l’export (`du -sh apps/web/public/plateau`) et le noter dans `apps/plateau-godot/CLAUDE.md`.

### Task A1 : un quartier du plateau décoré (le Potager)

**Files:**
- Create: `apps/plateau-godot/scripts/plateau/donnees_plateau.gd`, `apps/plateau-godot/scripts/plateau/case_plateau.gd`, `apps/plateau-godot/scenes/plateau/CasePlateau.tscn`, `apps/plateau-godot/scenes/maquette/Maquette.tscn`, `apps/plateau-godot/shaders/toon.gdshader`, `apps/plateau-godot/shaders/contour.gdshader`, `apps/plateau-godot/donnees/maquette-potager.json`, `apps/plateau-godot/tests/test_donnees_plateau.gd`

**Interfaces:**
- Consumes: format de plateau de `packages/shared/src/plateau.ts`, étendu par la tâche C1 (`z`, `quartier`) ; pour la maquette, un fichier local de 20 cases au même format.
- Produces: `class_name DonneesPlateau` avec `static func charger(chemin: String) -> DonneesPlateau`, `func position_case(id: String) -> Vector3`, `func suivants(id: String) -> PackedStringArray`, `func chemin(depart: String, pas: int, choix: Dictionary = {}) -> PackedStringArray` ; `class_name CasePlateau` (nœud 3D) avec `func configurer(type: String) -> void`.

- [ ] **Step 1 : tests GUT de `DonneesPlateau`**
  `test_chemin_lineaire` : sur 20 cases en ligne, `chemin("P0", 3)` vaut `["P1","P2","P3"]` ; `test_chemin_embranchement` : à l’embranchement `P5 → P6 | Q1`, `chemin("P4", 3, {"P5": "Q1"})` vaut `["P5","Q1","Q2"]` ; `test_position_case` : `position_case("P0")` vaut la position du JSON.
- [ ] **Step 2 :** lancer `godot --headless --path apps/plateau-godot -s addons/gut/gut_cmdln.gd -gdir=res://tests -gexit` → les 3 tests échouent.
- [ ] **Step 3 :** implémenter `DonneesPlateau`, puis relancer → les 3 tests passent.
- [ ] **Step 4 :** construire `Maquette.tscn` : 20 cases sur un chemin en relief (une montée, un pont), un embranchement, une case Blink, une Station, décor du Potager (serres, plantes, légumes géants avec les modèles Nature et Platformer, Saturne au loin), ciel étoilé, lumière chaude, ombrage toon et contours. Cases : disques épais, symbole du type sur le dessus.
- [ ] **Step 5 :** capture 1920 × 1080 en vue de suivi et en vue d’ensemble, regardées et corrigées jusqu’à : case ≥ 120 px de diamètre en vue de suivi, symboles lisibles, aucune ressemblance avec un plateau Nintendo.

### Task A2 : pions, dé, caméra, cartes joueurs et rythme

**Files:**
- Create: `apps/plateau-godot/scripts/pion/pion.gd`, `apps/plateau-godot/scenes/pion/Pion.tscn`, `apps/plateau-godot/scripts/de/de_3d.gd`, `apps/plateau-godot/scenes/de/De3D.tscn`, `apps/plateau-godot/scripts/camera/camera_suivi.gd`, `apps/plateau-godot/scripts/interface/cartes_joueurs.gd`, `apps/plateau-godot/scenes/interface/Interface.tscn`, `apps/plateau-godot/scripts/rythme.gd`, `apps/plateau-godot/scripts/maquette/demo.gd`, `apps/plateau-godot/tests/test_rythme.gd`

**Interfaces:**
- Consumes: `DonneesPlateau` (A1), `rythme.json` (B1 : `packages/shared/src/rythme.json`, copié par `exporter.sh` dans `res://donnees/rythme.json`).
- Produces: `class_name Pion` avec `func configurer(astre: String, couleur: Color) -> void`, `func parcourir(positions: Array[Vector3]) -> void` et le signal `parcours_fini` ; `class_name De3D` avec `func lancer(valeur: int) -> void` et le signal `fini` ; `class_name CameraSuivi` avec `func suivre(cible: Node3D) -> void` et `func survoler(points: Array[Vector3], duree: float) -> void` ; `class_name CartesJoueurs` avec `func afficher(joueurs: Array, actif_id: String) -> void` ; `class_name Rythme` avec `static func duree(cle: String) -> float`.

- [ ] **Step 1 : test GUT** `test_rythme_valeurs` : `Rythme.duree("saut_case")` vaut 0.45, `Rythme.duree("de")` 1.5, `Rythme.duree("annonce_joueur")` 1.5.
- [ ] **Step 2 :** implémenter `Rythme`, lancer les tests GUT → tout passe.
- [ ] **Step 3 :** pions des 8 astres de la DA (silhouettes distinctes, deux yeux qui clignent, couleur du joueur), saut amorti case par case (`Tween`, 0,45 s), rebond à l’arrivée ; dé 3D au-dessus du pion ; compteur de pas restants au-dessus de la tête ; caméra trois quarts arrière amortie ; cartes joueurs en bas (8 cartes : astre, pseudo, Blinks, pièces, carte active mise en avant) ; « Tour 1 / 8 » en haut ; bannière « Au tour de … ».
- [ ] **Step 4 :** `demo.gd` joue en boucle un tour de 3 joueurs avec des valeurs fixées (survol de début de tour, puis pour chacun : annonce, dé, déplacement, effet « +3 »), avec deux pions sur la même case au départ. Vidéo `--write-movie` de 60 s et 4 captures, regardées : une seule chose bouge à la fois, on suit toujours le joueur actif, le pion actif reste devant.

### Task A3 : pont avec Next et page d’aperçu

**Files:**
- Create: `apps/plateau-godot/scripts/pont/pont.gd`, `apps/web/src/lib/pont-plateau.ts`, `apps/web/src/app/apercu/plateau-godot/page.tsx`, `apps/web/src/lib/pont-plateau.test.ts` (ou test équivalent avec l’outillage de test du web s’il existe ; sinon un test Node sur le module)
- Modify: `apps/plateau-godot/scripts/maquette/demo.gd` (mode « piloté par le pont » en plus de la boucle autonome)

**Interfaces:**
- Produces côté Godot : autoload `Pont` avec les signaux `config_recue(donnees: Dictionary)`, `etat_recu(donnees: Dictionary)`, `evenements_recus(evenements: Array)` et `func envoyer(type: String, donnees: Dictionary) -> void` (via `JavaScriptBridge`, callback conservé dans une variable membre, `window.parent.postMessage`).
- Produces côté web : `creerPontPlateau(iframe: HTMLIFrameElement): { envoyerEtat(e: EtatPublic): void; envoyerEvenements(lot: Evenement[]): void; surFini(cb: (ids: string[]) => void): () => void; detruire(): void }`. Avant `pret`, il garde le dernier état et la file d’événements, puis les rejoue dans l’ordre.

- [ ] **Step 1 : tests du pont web** `rejoue_apres_pret` : deux `envoyerEvenements` et un `envoyerEtat` avant `pret`, puis `pret` reçu → l’iframe reçoit `etat` puis les deux lots, dans l’ordre ; `ignore_autres_origines` : un message d’une autre fenêtre n’est pas traité ; `fini_transmis` : `{type:"fini", version:1, donnees:{ids:["e1"]}}` appelle le rappel avec `["e1"]`.
- [ ] **Step 2 :** lancer les tests → ils échouent ; implémenter `pont-plateau.ts` → ils passent.
- [ ] **Step 3 :** implémenter `pont.gd` ; la page `/apercu/plateau-godot` affiche l’export dans une iframe plein écran et lui envoie une suite scénarisée (3 joueurs, 1 tour) ; Godot rend `fini` après chaque lot.
- [ ] **Step 4 :** exporter, ouvrir `http://localhost:3000/apercu/plateau-godot` dans Playwright (Chromium avec WebGL), mesurer le temps jusqu’à `pret` (objectif < 15 s), relever les erreurs de console, captures. La page doit aussi s’ouvrir sur `http://<IP locale>:3000/apercu/plateau-godot`, pour la validation de Rocma sur sa télé.

**Fin du chantier A : Rocma valide la maquette sur sa télé (rythme, taille, style). Pas d’étape suivante côté Godot avant sa réponse.**

---

## Chantier B : moteur serveur tour par tour

### Task B1 : contrat partagé du tour par tour

**Files:**
- Create: `packages/shared/src/rythme.json`, `packages/shared/src/rythme.ts`
- Modify: `packages/shared/src/protocole.ts`, `packages/shared/src/index.ts`, `packages/shared/CHANGELOG.md`

**Interfaces:**
- Produces :
  - `rythme.json` : `{ "annonce_joueur": 1.5, "de": 1.5, "saut_case": 0.45, "effet_case": 1.5, "scene_max": 8, "fin_joueur": 0.5, "debut_tour": 8, "choix_max": 20, "route_max": 8, "achat_max": 8, "secours_marge": 3, "auto_absent": 1.5 }` (secondes) ; `RYTHME` exporté par `rythme.ts`, typé.
  - `Phase` devient `"lobby" | "ordre_passage" | "annonce_tour" | "tour_joueur" | "transition_mini_jeu" | "mini_jeu" | "recompenses" | "bonus_fin" | "podium"`.
  - `type EtapeTourJoueur = "annonce" | "choix" | "de" | "deplacement" | "route" | "blink" | "station" | "case" | "fin"`.
  - `EtatPublic` gagne `ordre: IdJoueur[]`, `joueurActifId: IdJoueur | null`, `etape: EtapeTourJoueur | null`, `pasRestants: number | null`.
  - `ActionAttendue` : ajout de `{ type: "de_ordre" }` et `{ type: "mon_tour"; objetsUtilisables: IdObjet[]; deJaLance: boolean }` ; retrait de `"objets_de"`.
  - `MessagesClient` gagne `"tele:fini": { ids: string[] }`.
  - `Evenement` gagne `{ type: "ordre_passage"; valeurs: Record<IdJoueur, number>; ordre: IdJoueur[] }`, `{ type: "tour_joueur"; joueurId: IdJoueur }`, `{ type: "pas"; joueurId: IdJoueur; de: IdCase; vers: IdCase; restants: number }`.
- [ ] **Step 1 :** écrire ces types, `npx tsc --noEmit -p packages/shared/tsconfig.json` → passe ; noter le changement (non compatible, assumé sur la branche) dans `CHANGELOG.md`.

### Task B2 : ordre de passage et tour d’un joueur

**Files:**
- Create: `apps/server/src/moteur/ordre-passage.ts`, `apps/server/src/moteur/tour-joueur.ts`, `apps/server/tests/tour-par-tour.test.ts`
- Modify: `apps/server/src/moteur/phases.ts` (retrait de `objets_de`, `revelation`, `route`, `deplacement`, `blink`, `resolution`, `station` comme phases globales), `apps/server/src/moteur/partie.ts`, `apps/server/src/moteur/types.ts` (`ordre`, `joueurActifId`, `etape`, `pasRestants`, `indexJoueurActif`), `apps/server/src/moteur/objets-moteur.ts`, `route-moteur.ts`, `blink-moteur.ts`, `station-moteur.ts`, `resolution-moteur.ts` (logique par joueur), `apps/server/src/bots/`, `apps/server/src/moteur/vues.ts`, `apps/server/src/moteur/reglages.ts` (`dureeTourSecondes(n) = 8 + n * 25 + 200`)

**Interfaces:**
- Consumes: B1.
- Produces: `entrerOrdrePassage(p: Partie): void`, `entrerAnnonceTour(p: Partie): void`, `entrerTourJoueur(p: Partie, joueurId: IdJoueur): void`, `avancerEtape(p: Partie): void` ; l’ordre est stocké dans `p.s.ordre` et ne change plus pendant la partie.

- [ ] **Step 1 : tests** (horloge simulée, graine fixée) :
  `ordre_tire_une_fois` : après `ordre_passage`, `s.ordre` contient tous les joueurs, une égalité est relancée, l’ordre est identique au tour 2 ;
  `un_seul_joueur_actif` : pendant `tour_joueur`, seul `joueurActifId` reçoit `mon_tour`, les autres `attente` ;
  `de_auto_apres_20s` : sans action, le dé part à 20 s ;
  `absent_joue_seul` : un joueur actif déconnecté voit son tour joué après 1,5 s, avec le choix de route par défaut ;
  `pauses_dans_l_ordre` : un chemin qui croise un embranchement, le Blink puis la Station s’arrête trois fois, dans cet ordre, et l’achat du Blink déplace le Blink immédiatement ;
  `mini_jeu_une_fois_par_manche` : le mini-jeu démarre après le dernier joueur de l’ordre, une seule fois ;
  `objet_au_debut_du_tour` : un objet est utilisable pendant l’étape `choix` uniquement, par le joueur actif.
- [ ] **Step 2 :** lancer `npm run test -w @blink/server -- tour-par-tour` → échecs.
- [ ] **Step 3 :** implémenter l’ordre de passage, la machine à étapes du tour d’un joueur en réutilisant les modules existants (cases, objets, Station, Blink, rattrapage, récompenses), les bots et les vues.
- [ ] **Step 4 :** relancer → les nouveaux tests passent ; mettre à jour ou retirer les anciens tests de simultanéité (fenêtre commune, conflits d’achat simultané) ; `npm run test -w @blink/server` et `npm run typecheck -w @blink/server` passent, parties de bots à 3, 4 et 8 joueurs jusqu’au podium comprises.

### Task B3 : synchronisation avec la télé

**Files:**
- Create: `apps/server/src/moteur/synchro-tele.ts`, `apps/server/tests/synchro-tele.test.ts`
- Modify: `apps/server/src/salle/PartieRoom.ts` (message `tele:fini`, accepté seulement du rôle télé), `apps/server/src/moteur/tour-joueur.ts`

**Interfaces:**
- Produces: `attendreTele(p: Partie, ids: string[], dureePrevueMs: number, suite: () => void): void` (appelle `suite` à réception de `fini` couvrant tous les `ids`, ou au bout de `dureePrevueMs + RYTHME.secours_marge × 1000`, ou après `dureePrevueMs` si aucune télé n’est connectée) ; `recevoirFiniTele(p: Partie, ids: string[]): void`.

- [ ] **Step 1 : tests** `attend_fini_de_la_tele` (étape suivante seulement après `fini`) ; `secours_si_tele_muette` (passage à `durée + 3 s`) ; `sans_tele_duree_prevue` ; `fini_partiel_ne_suffit_pas` ; `tele_rechargee_reprend` (une télé qui se reconnecte reçoit l’état de l’étape en cours, la partie continue).
- [ ] **Step 2 :** échecs → implémenter → réussite ; test d’intégration Colyseus : une télé qui répond `tele:fini`, et une autre muette, jouent chacune un tour complet.

---

## Chantier C : tracé de 64 cases et économie

### Task C1 : le plateau du Potager de Saturne

**Files:**
- Create: `packages/shared/src/plateaux/potager-saturne.json`, `packages/shared/src/plateau-potager-saturne.ts`, `game-design/05b-plateau-potager-saturne.md`
- Modify: `packages/shared/src/plateau.ts` (`CasePlateau` gagne `z: number` et `quartier: "potager" | "observatoire" | "port" | "verger"` facultatifs), `game-design/simulation/simuler.py` (tour par tour, nouveau plateau), `game-design/simulation/reglages.json`, `apps/server/src/moteur/reglages.json` (mêmes valeurs)

**Interfaces:**
- Produces: `PLATEAU_POTAGER_SATURNE: Plateau` (64 cases ± 4, 4 quartiers, 4 ou 5 embranchements, 3 navettes, 6 à 8 emplacements du Blink répartis sur les quatre quartiers, positions 3D en mètres cohérentes avec une case de 2 m de diamètre).

- [ ] **Step 1 :** test (script de vérification du JSON) : graphe connexe, chaque case a au moins un suivant, chaque emplacement du Blink est atteignable, répartition des types proportionnelle au game design actuel, aucune case à moins de 2,5 m d’une autre.
- [ ] **Step 2 :** concevoir le tracé et le document ; le script de vérification passe.
- [ ] **Step 3 :** adapter `simuler.py` au tour par tour et au nouveau plateau ; 3 000 parties par taille (3, 4, 6, 8 joueurs) avec le nombre de tours de la nouvelle formule ; ajuster le prix du Blink et les gains pour retrouver environ 2 Blinks par joueur et 3 à 4 changements de premier ; reporter les valeurs dans les deux `reglages.json` et les résultats dans le document.

---

## Ordre et parallélisme

- En parallèle dès le départ : A0 → A1 → A2 → A3 (un agent, qui regarde ses captures) ; B1 → B2 → B3 (un agent) ; C1 (un agent ou Copilot).
- A2 attend `rythme.json` de B1 (petite tâche, faite en premier).
- Tâches de la phase 2 (après validation de la maquette, plan séparé) : plateau complet de 64 cases en Godot avec les quatre quartiers, branchement de la page télé sur le pont, écrans téléphone « À toi de jouer » et « Au tour de … », suite de bout en bout adaptée, export Godot dans le mode production.
