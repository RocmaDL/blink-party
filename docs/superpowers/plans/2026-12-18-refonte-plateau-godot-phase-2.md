# Refonte du plateau en Godot : plan d’implémentation, phase 2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** passer de la maquette validée par Rocma (18/12) à une partie complète jouable de bout en bout : plateau de 64 cases en Godot piloté par le vrai serveur tour par tour, écran télé et téléphones adaptés, sound design, tests et mode production.

**Architecture:** même découpage que la phase 1. Godot (`apps/plateau-godot`) reçoit l’état et les événements du serveur par la page télé Next (iframe, `postMessage`) et acquitte chaque lot joué (`fini`), que Next relaie au serveur (`tele:fini`). Next garde le lobby, les mini-jeux, les récompenses, les Blinks filants et le podium. Les sons sont générés en Python et utilisés par Godot et par Next.

**Tech Stack:** Godot 4.8 (GDScript typé, Compatibility, export web sans threads), Next.js 16, Colyseus 0.18, TypeScript, Python 3.14 + numpy + ffmpeg (sons), Playwright (bout en bout).

**Spec:** `docs/superpowers/specs/2026-12-18-refonte-plateau-godot-design.md` ; phase 1 : `docs/superpowers/plans/2026-12-18-refonte-plateau-godot.md`.

## Global Constraints

- Toutes les contraintes globales de la phase 1 restent valables (Godot 4.8, Compatibility, sans threads, rythme de `packages/shared/src/rythme.json`, `DESIGN.md`, modèles Kenney CC0, rien de Nintendo, textes en français, pas de push, les agents ne committent pas).
- **Retour de Rocma sur la maquette : grossir les textes.** À l’écran télé (Godot et Next) : texte courant ≥ 44 px, pseudos des cartes ≥ 40 px, chiffres des cartes (Blinks, pièces) ≥ 52 px, bannières (« Au tour de … », « Tour 3 / 8 ») ≥ 72 px, en 1920 × 1080. Chiffres dans une police où « 0 » ne se confond pas avec « O ».
- Direction artistique validée : garder le style de la maquette ; adoucir la saturation du sol orange et désencombrer les zones trop chargées sans perdre la densité.
- Contrat du pont (fixé) : Next → Godot `config`, `etat`, `evenements` ; Godot → Next `pret`, `fini { ids }`, `erreur` ; enveloppe `{ type, version: 1, donnees }`. **Godot acquitte chaque lot d’événements reçu, en entier, quand il a fini de le jouer** ; un type inconnu est acquitté sans animation. Next relaie chaque `fini` au serveur par `tele:fini { ids }`.
- Événements du serveur à animer par Godot : `ordre_passage`, `tour_joueur`, `de`, `pas` (un par case parcourue), `deplacement` (déplacements forcés), `pieces`, `blink_achete`, `blink_vole`, `blink_deplace`, `objet_utilise`, `objet_gagne`, `chaos`, `rattrapage`, `scene`, `message` (`packages/shared/src/protocole.ts`).

## Review Focus

1. **Un lot d’événements reçu pendant qu’un autre se joue** : Godot les met en file et les joue dans l’ordre, un `fini` par lot, jamais de lot perdu ni acquitté deux fois. Test : tâche G2, étape 1.
2. **La télé passe du plateau à un écran Next (mini-jeu) puis revient** : l’iframe n’est jamais rechargée, Godot reprend l’état courant (positions, Blink, cartes) au retour. Test : tâche W1, étape 1.
3. **Rechargement de la page télé en plein tour d’un joueur** : Godot se recale sur l’état reçu (pions à leur case, joueur actif en avant) sans rejouer d’anciennes animations, et la partie continue. Test : tâche T1 (scénario `rechargement-tele`).
4. **Téléphone d’un joueur qui n’est pas le joueur actif** : aucune action de tour ne lui est proposée, il voit « Au tour de … » et ses propres compteurs ; son tour arrive, il vibre. Test : tâche W2, étape 1.
5. **Son sur la télé avant tout geste de l’utilisateur** : les navigateurs bloquent le son sans interaction ; un bouton « Activer le son » visible au lobby débloque l’audio pour toute la partie. Test : tâche S2, étape 3.

---

### Task S1 : sound design (génération en Python)

**Files:**
- Create: `outils/son/generer.py` (et modules dans `outils/son/`), `outils/son/README.md`, `assets-son/` (sorties `.ogg` + `manifeste.json`), copies dans `apps/plateau-godot/assets/son/` et `apps/web/public/son/`

**Interfaces:**
- Produces: `python3 outils/son/generer.py` génère tous les sons de façon déterministe (graine fixe) ; `assets-son/manifeste.json` : `{ "<cle>": { "fichier": "<cle>.ogg", "duree_s": number, "boucle": boolean, "volume": number, "usage": string } }`. Clés minimales : `clic`, `clic_retour`, `rejoindre`, `pret`, `de_roule`, `de_stop`, `saut_case`, `compteur_tic`, `case_bleue`, `case_rouge`, `case_chaos`, `case_cadeau`, `blink_apparait`, `blink_achat`, `blink_vol`, `station_ouvre`, `achat_objet`, `objet_utilise`, `piege`, `tour_joueur`, `a_toi`, `annonce_tour`, `transition`, `mini_jeu_intro`, `mini_jeu_fin`, `victoire_manche`, `podium_fanfare`, `erreur_douce`, `notification`, `ambiance_plateau` (boucle), `musique_lobby` (boucle), `musique_plateau` (boucle), `musique_podium`.
- [ ] **Step 1 :** test (`outils/son/test_generer.py`, unittest) : chaque clé du manifeste a son fichier, durée conforme (sons d’interface < 1,2 s, boucles entre 20 et 90 s, bouclage sans clic : écart d’amplitude < 1 % entre fin et début), aucun écrêtage (crête < −1 dBFS), loudness cohérente (RMS des sons d’interface dans une même fourchette de 6 dB).
- [ ] **Step 2 :** implémenter la synthèse (oscillateurs, enveloppes, filtres simples, petites mélodies dans une même tonalité et une identité sonore « Ciel de poche » : chaleureuse, ludique, spatiale, douce en soirée ; voir `direction-artistique/09-son.md`), encodage `.ogg` par ffmpeg, manifeste, copies ; tests verts.
- [ ] **Step 3 :** écouter n’est pas possible pour un agent : produire des spectrogrammes PNG (ffmpeg `showspectrumpic`) des boucles et de 6 sons d’interface, et une planche d’écoute HTML (`assets-son/ecouter.html`) qui joue chaque son, pour Rocma.

### Task G1 : plateau complet de 64 cases en Godot

**Files:**
- Create: `apps/plateau-godot/scenes/plateau/Plateau.tscn`, `apps/plateau-godot/scenes/quartiers/{Potager,Observatoire,Port,Verger}.tscn`, `apps/plateau-godot/scripts/plateau/navettes.gd`, `apps/plateau-godot/scripts/plateau/fleches_embranchement.gd`, scènes spéciales `apps/plateau-godot/scenes/scenes_speciales/{AchatBlink,VolBlink,Station}.tscn`
- Modify: scripts et scènes de la maquette (textes, saturation, pions, dé), `apps/plateau-godot/outils/exporter.sh` (copie de `packages/shared/src/plateaux/potager-saturne.json` et du manifeste son)

**Interfaces:**
- Consumes: `PLATEAU_POTAGER_SATURNE` (`packages/shared/src/plateaux/potager-saturne.json`, positions 3D en mètres, quartiers), `DonneesPlateau`, `Pion`, `De3D`, `CameraSuivi`, `CartesJoueurs`, `Rythme` (phase 1).
- Produces: scène principale `Plateau.tscn` qui construit les 64 cases depuis le JSON ; `func afficher_navette_ouverte(numero: int)`, `func placer_blink(case_id: String)`, `func montrer_choix_route(case_id: String, directions: PackedStringArray)`.
- [ ] **Step 1 :** test GUT `test_plateau_complet` : 64 cases instanciées, chaque lien du JSON a un chemin visible, 8 emplacements du Blink, 3 navettes.
- [ ] **Step 2 :** construire les quatre quartiers (Potager repris de la maquette ; Observatoire, Port spatial, Verger d’astéroïdes avec les packs Space, Platformer et Nature), relief et ponts selon le JSON, navettes en arcs (ouverte éclairée), flèches aux embranchements, survol de début de tour qui traverse les quatre quartiers.
- [ ] **Step 3 :** corrections de la maquette : tailles de texte de « Global Constraints », sol orange adouci, zones désencombrées, rosace de pions lisible à 3 pions et plus (pion actif devant, pseudo sans chevauchement), vrai dé 3D (cube aux faces lisibles), « 0 » distinct de « O ».
- [ ] **Step 4 :** scènes spéciales (achat du Blink, vol, Station), 8 s au plus, puis captures 1920 × 1080 regardées de chaque quartier en vue de suivi et en vue d’ensemble, et une vidéo de 90 s.

### Task G2 : Godot piloté par les vrais événements du serveur

**Files:**
- Create: `apps/plateau-godot/scripts/partie/lecteur_evenements.gd`, `apps/plateau-godot/scripts/partie/etat_plateau.gd`, `apps/plateau-godot/scripts/son/sons.gd`, `apps/plateau-godot/tests/test_lecteur_evenements.gd`
- Modify: `apps/plateau-godot/scripts/pont/pont.gd`

**Interfaces:**
- Consumes: messages du pont (contrat de « Global Constraints »), `EtatPublic` (`ordre`, `joueurActifId`, `etape`, `pasRestants`, `joueurs`, `plateau`), manifeste son.
- Produces: `class_name LecteurEvenements` avec `func recevoir_lot(evenements: Array) -> void` (file d’attente) et le signal `lot_joue(ids: PackedStringArray)` relié à `Pont.envoyer("fini", {"ids": ids})` ; `class_name EtatPlateau` avec `func appliquer(etat: Dictionary) -> void` (recalage sans animation : pions à leur case, Blink, cartes, joueur actif) ; autoload `Sons` avec `func jouer(cle: String) -> void` et `func musique(cle: String) -> void`.
- [ ] **Step 1 : tests GUT** `lots_dans_l_ordre` (deux lots reçus pendant une animation : joués dans l’ordre, deux `lot_joue` avec les bons ids) ; `type_inconnu_acquitte` ; `recalage_sans_rejouer` (un `etat` reçu après rechargement place les pions sans émettre d’animation) ; `pas_successifs` (5 événements `pas` → 5 sauts, un seul `lot_joue`).
- [ ] **Step 2 :** implémenter, tests verts ; associer chaque événement à son animation et à son son (`pas` → `saut_case` + `compteur_tic`, `de` → `de_roule`/`de_stop`, `tour_joueur` → `tour_joueur`, `blink_achete` → scène + `blink_achat`, etc.).
- [ ] **Step 3 :** essai réel : la pile de dev (serveur tour par tour) + la page télé de la tâche W1 + trois téléphones simulés (`outils/simulateur` ou bots) jouent une manche ; aucun lot non acquitté, aucune erreur de console, captures.

### Task W1 : page télé branchée sur Godot

**Files:**
- Modify: `apps/web/src/tele/Tele.tsx`, `apps/web/src/tele/PlateauTele.tsx` (remplacé par l’iframe Godot), `apps/web/src/tele/EcranJeu.tsx`, `apps/web/src/tele/Lobby.tsx` (bouton « Activer le son »), `apps/web/src/lib/salle.ts` (envoi `tele:fini`), `apps/web/src/lib/pont-plateau.ts`
- Create: `apps/web/src/tele/PlateauGodot.tsx`, `apps/web/src/lib/sons.ts`

**Interfaces:**
- Consumes: `creerPontPlateau` (phase 1), `useSalle`.
- Produces: `PlateauGodot` (props `{ salle: Salle; visible: boolean }`) : iframe chargée une fois dès le lobby, masquée hors des phases de plateau (`ordre_passage`, `annonce_tour`, `tour_joueur`), relaie `etat` et chaque lot `evenements`, et chaque `fini` vers `salle.envoyer("tele:fini", { ids })`.
- [ ] **Step 1 : tests** (`node --test`, comme `pont-plateau.test.ts`) : `masquee_puis_visible_sans_recharger` (même iframe, `etat` courant renvoyé au retour) ; `fini_relaye_au_serveur` ; `lots_relayes_dans_l_ordre`.
- [ ] **Step 2 :** implémenter ; adapter les écrans Next restants aux nouvelles phases (transition vers le mini-jeu, récompenses, Blinks filants, podium) ; textes télé agrandis selon « Global Constraints » ; sons Next (`apps/web/src/lib/sons.ts`, manifeste de S1).
- [ ] **Step 3 :** `npm run typecheck -w @blink/web` et `npm run lint -w @blink/web` passent sur tout le web (les erreurs du contrat partagé sont résolues ici).

### Task W2 : téléphones au tour par tour

**Files:**
- Modify: `apps/web/src/telephone/Manette.tsx`, `apps/web/src/telephone/Ecrans.tsx`, `apps/web/src/telephone/EcranTelephone.tsx`, `apps/web/src/apercu/fixtures.ts`, `apps/web/src/apercu/scenarios.ts`
- Create: `apps/web/src/telephone/MonTour.tsx`, `apps/web/src/telephone/AttenteTour.tsx`

**Interfaces:**
- Consumes: `ActionAttendue` `de_ordre`, `mon_tour`, `route`, `blink`, `station`, `cible`, `objet_gratuit` ; `EtatPublic.joueurActifId`, `etape`, `pasRestants`.
- Produces: écrans « Dé d’ordre », « À toi de jouer » (objet facultatif puis dé, vibration `navigator.vibrate(200)` si disponible), « Au tour de … » (joueur actif, ses pas restants, mes compteurs, mes objets).
- [ ] **Step 1 : tests** : `pas_d_action_hors_de_mon_tour` (un téléphone non actif n’affiche aucun bouton de tour) ; `vibre_quand_c_est_mon_tour` ; `route_affiche_prochaine_case` (le choix envoie la prochaine case, nouveau sens de `choisir_route`).
- [ ] **Step 2 :** implémenter ; scénarios `/apercu` mis à jour ; captures 390 × 844 regardées.

### Task T1 : bout en bout, mode production, ménage

**Files:**
- Modify: `tests/e2e/` (scénarios au tour par tour, dont `rechargement-tele`), `docker/web.Dockerfile` et `scripts/soiree.sh` (export Godot avant la construction de l’image web), `README.md`, `mvp/02-architecture.md`, `Blink Party — PRD.md`
- Delete: `packages/plateau3d/` (et ses références)
- [ ] **Step 1 :** adapter les 6 scénarios au tour par tour et lancer la suite avec `BLINK_TOURS_MAX=2` : 6/6, partie complète jusqu’au podium.
- [ ] **Step 2 :** mode production avec l’export Godot construit, essayé sur une pile de test (ports 3100/2667/5443), page télé qui charge le plateau.
- [ ] **Step 3 :** supprimer `packages/plateau3d`, mettre à jour architecture, PRD et README ; tout le dépôt passe `lint`, `typecheck` et `test`.

## Ordre et parallélisme

- Dès maintenant, en parallèle : **S1** (un agent), **G1 → G2** (un agent Godot qui regarde ses captures), **W1 → W2** (un agent web).
- G2 étape 3 attend W1 ; W1 utilise le manifeste son de S1 s’il existe, sinon un manifeste vide puis la vraie version.
- **T1** après G2, W2 et S1.
