# Recherche : Claude (Claude Code) et Godot 4, pratiques et outils

18 décembre 2026. Pour le plateau 3D de Blink Party (Godot 4.8, export web sans threads, rendu Compatibility, iframe pilotée par Next.js, serveur Colyseus). Contexte : `docs/superpowers/specs/2026-12-18-refonte-plateau-godot-design.md`.

**Méthode et limites.** Recherche web du 18/12/2026 : pages de dépôts GitHub, documentation Godot 4.8, forum Godot, billets de blog, un résumé d’un fil r/ClaudeAI. Chaque chiffre vient de la page citée (lue le jour même) ; les nombres d’étoiles bougent. **Rien n’a été installé ni testé** : les capacités des serveurs MCP sont celles que leurs README annoncent, pas des mesures. Pas trouvé : retours détaillés sur X et en vidéo (les moteurs de recherche n’ont rien remonté de fiable), post-mortem de jeu fini et publié avec Claude et Godot. Tout ce qui est marqué « non vérifié » doit être testé dans la maquette. Vérifié en local : Godot 4.8.stable, `xvfb-run`, `Xvfb`, `ffmpeg` et Node sont présents ; `godot --help` liste `--write-movie`, `--fixed-fps`, `--quit-after`, `--check-only`, `--headless`, `--rendering-driver`.

---

## 1. Résumé d’une page

**Ce que font les meilleurs.**
- Ils ne se contentent pas de faire écrire du code à Claude : ils lui donnent **les yeux et les mains** sur le jeu en marche (capture d’écran de la caméra du joueur, entrées simulées, lecture des erreurs, exécution de GDScript dans le jeu), puis exigent une preuve visuelle avant de valider. Exemples : le tower defense « Crystal Keep » (boucle construire, capturer, corriger, tester, répétée des centaines de fois), le jeu de pêche (seules les captures prises depuis la vraie caméra du joueur comptent).
- Ils travaillent sur des **fichiers texte** (`.tscn`, `.gd`) en ligne de commande, parfois sans ouvrir l’éditeur, avec un exécuteur de tests par étapes qui sort des traces lisibles par la machine et des captures horodatées.
- Ils écrivent un **document de conception** comme source de vérité, des **règles partagées** (`CLAUDE.md`, `.claude/rules/`), des **critères de réussite chiffrés avant** de retoucher le visuel, et ils découpent le travail en sessions distinctes (références, modèles, intégration).
- Les échecs documentés : décider sur des vues du dessus qui ne ressemblent pas au jeu, copier des images générées telles quelles, laisser l’IA produire des visuels sans œil humain, perdre la maîtrise du code en déléguant tout.

**Les 10 recommandations, classées.**

| # | Recommandation | Pourquoi | Comment | Risque |
|---|---|---|---|---|
| 1 | Garder `Coding-Solo/godot-mcp` pour l’édition de scènes **et ajouter un serveur à capacités d’exécution** (premier choix à tester : `Erodenn/godot-mcp-runtime`, MIT ; solution de repli : `tugcantopaloglu/godot-mcp`, MIT, annonce cibler 4.8) | Coding-Solo n’annonce ni capture d’écran ni inspection en direct ; sans cela Claude est aveugle sur le rendu | `claude mcp add` avec `npx -y godot-mcp-runtime` et `GODOT_PATH=~/.local/bin/godot` (Node 20 et Godot 4.5+ requis) ; premier test : `check_project`, puis une capture de la maquette | `run_script` exécute du GDScript avec les droits de l’utilisateur ; nécessite confirmation par session ; garder la liste des outils activés courte |
| 2 | Créer un `CLAUDE.md` + `.claude/rules/godot.md` dans `apps/plateau-godot/` : typage statique, pas de syntaxe Godot 3, vérification obligatoire après chaque modification | Les erreurs typiques viennent de la syntaxe Godot 3 (`yield`, `export`, `$Tween`, `connect` par chaîne) | Voir la section 2 pour le contenu ; commande de contrôle : `godot --headless --path . --quit-after 2` et lecture des erreurs | Règles trop longues = contexte gaspillé ; rester sous une page |
| 3 | Boucle visuelle obligatoire : capture 1920 × 1080 depuis la caméra du jeu à chaque étape, plus `--write-movie` pour le rythme | C’est la pratique commune des meilleurs et notre critère de qualité (spec §10) | `xvfb-run -a godot --path apps/plateau-godot --rendering-driver opengl3 --write-movie /tmp/x.png --fixed-fps 30 --quit-after 120` puis relire quelques images ; **pas `--headless`** (moteur de rendu factice) | Rendu logiciel (llvmpipe) plus lent et un peu différent du GPU ; à tester ici, non vérifié |
| 4 | **Spike du pont `postMessage` dès la maquette** (iframe, `JavaScriptBridge`, `pret` / `fini`) | Le point le plus risqué de l’architecture, et peu documenté pour Godot 4 | `get_interface("window")`, `create_callback` conservé dans une variable, `window.parent.postMessage(JSON, origine)` ; voir section 7 | Exemples trouvés pour Godot 3 ou non confirmés ; ne pas supposer qu’ils marchent en 4.8 |
| 5 | Mesurer tôt le poids et le temps de chargement, servir en Brotli ou gzip | Anti-objectif : plus de 20 s de chargement ; la doc dit que le wasm descend vers un quart en gzip | Export de la maquette, relever `.wasm` et `.pck`, config du serveur (types MIME `application/wasm`, `application/octet-stream`) | Les chiffres ne sont pas connus d’avance ; la spec annonce environ 40 Mo, non revérifié |
| 6 | Style « toon » : contour par coque inversée (`next_pass`) ou contour stencil intégré, **pas** d’effets d’écran basés sur les normales | Les effets plein écran sur normales exigent Forward+ ; les contours échouent parfois sans erreur en Compatibility | Valider un cube, un pion et une case en export web dès la maquette ; garder le réglage « basse » sans contours | Normales à plat ou personnalisées déchirent la coque ; échecs silencieux |
| 7 | Tests : GUT pour la logique pure (analyse des messages du pont, file d’événements) en `--headless` ; le visuel par captures | GUT se lance en ligne de commande sans option spéciale ; gdUnit4 refuse le mode headless par défaut pour les entrées simulées | `addons/gut` + `godot --headless -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit_on_complete` ; fixer la version de GUT à celle de Godot 4.8 | Compatibilité de GUT avec 4.8 non vérifiée (la doc lue mentionne 4.6 et 4.7) |
| 8 | Skills communautaires : n’en prendre qu’un, relu, par exemple `jame581/godotprompter` (MIT), ou piocher ses règles dans notre `CLAUDE.md` | Contient un contrôle d’API inventées et un skill Phantom Camera ; mais 59 skills pèsent dans le contexte | N’installer que les skills utiles (GDScript, scènes, caméras, export web), pas le plugin entier | Qualité non évaluée ; mises à jour fréquentes ; charge de contexte |
| 9 | Décor : Kenney et Quaternius en GLB, importés tels quels ; Blender MCP (`ahujasid/blender-mcp`, MIT) seulement pour les 8 pions sur mesure | Les modèles scriptés restent modifiables et cohérents ; les maillages générés demandent beaucoup de nettoyage (retour d’un utilisateur) | `claude mcp add blender uvx mcp-for-blender` (nom actuel du paquet) avec la télémétrie désactivée ; exporter en GLB, importer dans Godot | `execute_blender_code` exécute du Python arbitraire ; télémétrie par défaut à vérifier dans le README |
| 10 | Caméra et déplacement faits maison : un `Camera3D` suiveur amorti et un `Tween` par case ; n’ajouter Phantom Camera (MIT) que si les besoins grandissent | Aucun addon « plateau façon Mario Party » trouvé ; peu de dépendances = moins de risque web | `create_tween()` par saut, machine à états de tour en script ; tester Phantom Camera en web avant de l’adopter (non documenté) | Réinventer ce qu’un addon offrirait ; Phantom Camera non testé sur le web |

---

## 2. Skills, plugins, agents et `CLAUDE.md` pour Godot

**Ce qui existe (lu sur les pages ; contenu non audité en détail).**
- `jame581/godotprompter` (MIT, environ 1,1 k étoiles) : 59 skills (architecture, machines à états, caméras, interface, export web, addons dont Phantom Camera). Son validateur contient un contrôle `gdscript-nonexistent-api` qui signale des API inventées ou périmées (exemples cités : `Signal.any()`, `ToSignal()`, `rset()`) ; c’est une liste noire, il ne prouve pas qu’une API existe. Installation indiquée pour Claude Code : `claude plugins marketplace add jame581/skillsmith` puis `claude plugins install godot-prompter@skillsmith`.
- `htdt/godogen` (MIT, environ 7,8 k étoiles) : skills pour Claude Code et d’autres agents ; son skill « engine-guide » couvre Godot, la capture sans interface graphique (headless) vers captures et vidéo, et des « pièges qui échouent sans erreur ». Les images 3D et sons locaux demandent un GPU NVIDIA. Les démos datent de mars 2026 et l’auteur les juge dépassées.
- `Randroids-Dojo/Godot-Claude-Skills` : marqué obsolète par son README au profit d’un marketplace.
- `PooDoge/godot-mcp-skills` : skills qui s’appuient sur un serveur MCP ; lit les conventions du `CLAUDE.md` du projet.
- Des fiches isolées (`jwynia/agent-skills` godot-best-practices, `awesome-gamedev-agent-skills` godot-gdscript, migration Godot 3 vers 4) listées sur des annuaires : non lues.

**Erreurs typiques à interdire dans notre `CLAUDE.md`** (changements Godot 3 vers 4 confirmés par les guides de migration trouvés ; je n’ai trouvé **aucune mesure** de la fréquence de ces erreurs chez Claude) :
- `yield` remplacé par `await` ; `export` et `onready` remplacés par `@export` et `@onready` ; `setget` remplacé par des accesseurs en ligne ; nœud `Tween` remplacé par `create_tween()` ; connexions de signaux par chaîne remplacées par des `Callable`.
- Typer partout (`Array[Node]`, `var x: int`), un fichier = une responsabilité.
- Pour le web : toute fonction appelée par `create_callback` prend **un seul paramètre `Array`** ; toujours garder une référence au callback ; protéger tout accès au pont par `OS.has_feature("web")`.
- Après chaque modification : lancer le projet, lire les erreurs, capturer l’image. Les erreurs d’exécution d’une scène n’apparaissent que quand elle est ouverte (retour du billet « Claude Code as a Godot Editor ») : prévoir un test qui charge chaque scène.
- Ne pas modifier les identifiants `uid://` à la main ; ne pas committer `.godot/`.

**Pratiques de fichiers qui reviennent.** Document de conception comme source de vérité (retour du projet RTS : quand le code contredit la conception, Claude suit le code) ; `.claude/rules/` partagé entre agents parallèles ; un hook `PostToolUse` pour recharger la scène après une édition (suggestion de l’auteur du billet).

---

## 3. Boucles de vérification visuelle et tests

**Constats vérifiés.**
- `godot --write-movie <fichier>` existe en 4.8 (vu dans `godot --help`) : `--fixed-fps` est forcé, `--quit-after` fixe le nombre d’images, la sortie `.png` produit une suite d’images (doc « Creating movies »). Le chemin relatif part du dossier du projet. Ne pas tuer le processus pendant l’écriture d’un `.avi`.
- `--headless` utilise un moteur de rendu factice : pas d’image (fil Godot « Godot 4’s --headless is not the same as Godot 3’s --no-window »). Une réponse du fil précise que la lecture des textures est impossible dans ce mode. **Conséquence** : `--headless` convient aux tests de logique, pas à la capture.
- `xvfb-run`, `Xvfb` et `ffmpeg` sont installés ici. Que Godot rende correctement sous Xvfb avec `--rendering-driver opengl3` n’est confirmé par aucune source lue : **à tester** (étape 1 de la maquette).
- Export web puis navigateur automatisé : le web exige WebGL 2. Chromium sans GPU n’active SwiftShader que sur demande (options de lancement `--enable-unsafe-swiftshader` d’après un guide ; ne pas combiner avec `--disable-gpu`). Attendre un signal « prêt » de l’application plutôt qu’un délai. Source non officielle : à valider.

**Ce que font les autres.**
- Captures depuis la vraie caméra du joueur seulement (fil du jeu de pêche, résumé secondaire d’un message r/ClaudeAI du 18/08/2026).
- Exécuteur d’étapes en GDScript, manifeste JSON de macros, étapes « rapides » par raccourcis d’API et étapes « interface » par vrais clics, traces JSONL et Markdown avec captures, grille de coordonnées partagée pour décrire les positions, file de commandes par fichier (`.cmd-queue` / `.cmd-result`) lue par un autoload, rechargement par fichier témoin (billet « Claude Code as a Godot Editor »).
- Serveurs MCP qui prennent des captures en jeu (voir le tableau, section 8) ; `render_movie` du serveur runtime pour détecter un rendu vide.
- Beckett (Full, 15 $) annonce des tests de jeu rejouables image par image, lançables en headless pour l’intégration continue ; non testé.

**Tests automatisés.**
- GUT : ligne de commande standard `godot --headless -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit_on_complete` (d’après des guides) ; export JUnit XML annoncé par une fiche tierce. Branches de versions : la doc lue cite 4.6 (branche principale) et 4.7 ; 4.8 non vérifié.
- gdUnit4 : tests de scènes et simulation d’entrées, mais son exécuteur refuse le mode headless par défaut (option `--ignoreHeadlessMode` d’après un guide) car les entrées simulées n’y fonctionnent pas.
- Choix proposé : GUT pour la logique ; captures et vidéo pour le visuel ; rien de plus tant que la maquette n’est pas validée.

---

## 4. Chaîne d’assets

- **Kenney et Quaternius** : déjà validés par Rocma (spec §13). Un exemple trouvé : un tower defense complet fait avec le Kenney Tower Defense Kit (CC0). Import GLB direct dans Godot ; je n’ai pas lu de guide d’import pour 4.8.
- **Blender MCP** (`ahujasid/blender-mcp`, MIT, 12 à 17 k étoiles selon les annuaires) : outil principal `execute_blender_code` (Python arbitraire dans Blender). Le paquet s’appelle désormais `mcp-for-blender`. Le README distingue télémétrie activée (l’auteur obtient une licence sur invites, captures et code) et désactivée (aucune licence accordée) : **désactiver la télémétrie**. Un projet distinct, `ricky-yosh/blender-mcp`, se décrit comme conçu pour Godot ; non lu.
- Retours d’usage : modèles scriptés dans Blender plus cohérents et modifiables que des maillages générés par Rodin (fil du jeu de pêche) ; un agent a fait des poissons animés avec une IA de vision qui contrôle les captures (billet DEV, non lu en entier). Un commentaire Hacker News cité par la recherche juge qu’un RPG avec ressources libres a échoué ; les ressources sont signalées comme le point dur. Tripo (génération de modèles) apparaît dans un tutoriel ; la page était inaccessible (403), donc non vérifiée.
- **Toon et contours en Compatibility** :
  - Contour par coque inversée (copie agrandie, faces avant éliminées) : repose sur des normales propres ; sur des modèles low-poly à plat ou aux normales personnalisées, les faces se disjoignent. Un pack MIT (forum Godot, juillet 2026) corrige cela par un terme « corner fix » et déclare un test en Compatibility avec démo web.
  - Effets plein écran : l’un exige la texture de normales, disponible seulement en Forward+ ; un autre auteur signale que la profondeur en Compatibility est en [-1, 1] au lieu de [0, 1] (à remapper).
  - Le contour stencil du `StandardMaterial3D` a été proposé sur le forum ; sa disponibilité exacte en Compatibility reste à confirmer sur 4.8.
  - Un cas rapporté : le contour « ne fait rien » après passage en Compatibility. **Tester en export web, pas seulement dans l’éditeur.**
- **Effets** : la doc annonce le web uniquement en Compatibility. Le glow en Compatibility est contesté (tableau de la doc contre réponse du forum) ; un rapport 4.7 décrit un export web entièrement noir avec un `WorldEnvironment` (glow et brouillard volumétrique), cause non confirmée. Les particules ont un retard de compilation au premier tir sur le web ; précharger les particules au démarrage est une piste, pas toujours efficace selon un autre message. **Éviter glow et brouillard volumétrique tant qu’un test web ne les valide pas.**

---

## 5. Addons utiles pour notre cas

| Besoin | Candidat | Licence | Web | Avis |
|---|---|---|---|---|
| Caméra suiveuse, groupes, fondus | Phantom Camera (`ramokz/phantom-camera`) | MIT | Non documenté (rien trouvé) ; 4.2+ requis, une page évoque 4.4+ | Utile (suivi 3D amorti) ; à tester en export web avant adoption |
| Déplacement des pions | Aucun addon trouvé | n/a | n/a | `Tween` par case ou `PathFollow3D` (fils du forum Godot) |
| Machine à états de tour | Aucun addon trouvé | n/a | n/a | Script maison (roll, move, event, end) |
| Contours toon | Pack de shaders MIT (forum Godot) | MIT | Démo web annoncée | À essayer ; sinon shader maison |
| Interface (cartes joueurs) | Contrôles `Control` natifs | MPL/MIT (Godot) | Oui | Pas d’addon nécessaire |
| Tests | GUT, gdUnit4 | non vérifiée ici | Éditeur et CLI seulement | Voir section 3 |

Les licences de GUT et gdUnit4 n’ont pas été lues ici. Un addon qui passe en GDExtension impose l’option « Extension Support » et des en-têtes d’isolation que notre réseau n’offre pas (doc d’export web) : **éviter toute extension native**.

---

## 6. Projets marquants

Aucun n’est une preuve d’un jeu fini et publié ; ce sont des retours d’expérience.
- **Crystal Keep** (tower defense 3D, billet DEV de salvo10f) : projet vide plus document de conception plus Kenney ; l’auteur dit 1 460 tests automatisés et 20 vagues. L’auteur est aussi vendeur du serveur MCP utilisé (GodotIQ, 22 outils gratuits et 14 « Pro » à 19 $) : source intéressée. Aucun échec décrit.
- **Jeu de cartes, interface sans éditeur** (billet « Claude Code as a Godot Editor ») : boucle test et captures, grille de coordonnées. Limites : enchaînements longs parfois instables, erreurs cachées dans les scènes non ouvertes.
- **RTS pixel-art** (billet DEV de datadeer, Claude Sonnet de l’époque) : documents de conception précieux, prompts précis ; l’auteur a **abandonné l’expérience** parce qu’il ne comprenait plus son code. Un commentateur note des scripts trop complexes quand une solution par scènes suffisait.
- **Jeu de pêche** (r/ClaudeAI, 18/08/2026, via un résumé secondaire) : sessions séparées par rôle, critiques avec barème écrit à l’avance (note minimale 8/10, comparaison A/B à l’aveugle), preuve par la caméra du joueur, étiquettes « décision humaine ou IA ». Échecs : validation en vue du dessus (îles « en crêpes » en jeu), copie 1 pour 1 d’images conceptuelles, art non supervisé incohérent.
- **Tutoriel Tripo** (Red Scarf) : page inaccessible, non lu.
- **Conseils concrets à reprendre** : écrire le barème avant de retoucher ; ne valider que sur captures de la caméra du jeu à 1920 × 1080 ; garder l’interface (HUD) pour la fin ; relire chaque modification importante pour garder la maîtrise du code (leçon du RTS).

---

## 7. Export web de Godot 4

Tout ce qui suit vient de la documentation 4.8 (« Exporting for the Web », « The JavaScriptBridge singleton ») sauf mention contraire.
- **Sans threads** : défaut depuis 4.3, pas d’en-têtes COOP/COEP, moins rapide. L’option PWA ajoute un contournement par service worker mais **force des en-têtes d’isolation** tant qu’on ne la désactive pas : ne pas l’activer.
- **Rendu** : WebGL 2 seulement (Compatibility). Safari a des problèmes WebGL 2 propres ; la doc recommande Chromium ou Firefox.
- **Iframe** : la page remplit la fenêtre, donc l’iframe prend la taille voulue ; pour contrôler la taille en JavaScript, régler « Canvas Resize Policy » sur None. Dans une iframe, les cookies tiers doivent être autorisés pour que `user://` persiste (inutile chez nous). La doc dit de ne pas modifier le HTML généré (écrasé à chaque export) : utiliser un gabarit HTML personnalisé.
- **Audio** : mode « Sample » par défaut (API Web Audio), sans effets audio ni reverb ; le mode « Stream » ajoute de la latence, surtout sans threads. Le navigateur peut bloquer la lecture automatique : prévoir un clic avant le son.
- **Poids** : servir `.wasm` en `application/wasm` et `.pck` en `application/octet-stream` ; compresser les deux (gzip : le wasm descend vers un quart ; Brotli fait mieux). Activer « VRAM Texture Compression » pour les plateformes visées. Un modèle d’export personnalisé sans les fonctions inutiles réduit le wasm (doc « Optimizing a build for size ») : la doc cite environ 15 % pour `disable_3d`, qui ne nous concerne pas puisque nous faisons de la 3D ; désactiver la physique, la navigation ou des modules inutilisés est possible mais **nous obligerait à compiler le moteur** : à garder en dernier recours.
- **Pont JavaScript** :
  - `JavaScriptBridge.get_interface("window")` donne l’objet `window` ; `create_callback(méthode)` crée un rappel appelable depuis JavaScript.
  - La méthode appelée reçoit **un seul paramètre `Array`** (les arguments JavaScript), sinon elle n’est pas appelée ; **conserver une référence** au callback (comptage de références côté Godot).
  - `eval` renvoie `null` si le singleton est absent du modèle d’export ou hors web ; tester `OS.has_feature("web")`.
  - Esquisse proposée par la recherche (non testée en 4.8) : brancher le callback sur `window.onmessage`, lire `event.data`, répondre par `window.parent.postMessage(texte, origine)`. Un message du forum 4.3 signale qu’un `postMessage` par `eval` n’atteignait pas l’écouteur du parent, sans solution confirmée : préférer `get_interface` à `eval`, et **tester les deux sens dans la vraie iframe** avant de figer le protocole. Utiliser une origine précise plutôt que `"*"`.
- **Autres limites** : pas de C# en web pour Godot 4 ; réseau limité (client HTTP, client WebSocket, WebRTC) ; plein écran et capture du curseur seulement depuis un événement d’entrée ; onglet en arrière-plan en pause ; beaucoup de fonctions exigent un contexte sécurisé (localhost est en général exempté, mais pas notre réseau local en HTTP : **vérifier presse-papiers et fonctions concernées**, nous n’en avons pas besoin pour le plateau).
- **Retard au premier tir** des particules et des shaders : précharger au démarrage derrière l’écran de chargement (pistes de forum, efficacité non garantie).

---

## 8. Tableau comparatif des serveurs MCP Godot

Données : README et pages de dépôts lues le 18/12/2026. « Non vu » = la page lue ne le dit pas. Étoiles approximatives. Aucun n’a été testé ici.

| Serveur | Architecture | Édition de scène/nœuds | Capture du jeu en cours | Exécuter du GDScript | Lecture des erreurs | Licence | Compat. Godot | Maturité (page) | Risques |
|---|---|---|---|---|---|---|---|---|---|
| **Coding-Solo/godot-mcp** (déjà installé) | Node, ligne de commande Godot | Créer scène, ajouter nœud, sprite, maillage, UID | Non vu | Non vu | `get_debug_output` | MIT | Godot 4.x ; UID : 4.4+ ; Node 18+ | environ 7,2 k étoiles, 38 tickets ouverts | Pas de vue en direct ; 37 PR ouvertes |
| **ee0pdt/Godot-MCP** | Node + plugin d’éditeur | Arbre de scène, propriétés, création/modification de nœuds et de scripts | Non vu | Non | Non vu | MIT | Non précisé | environ 626 étoiles, 53 commits | Configuré surtout pour Claude Desktop ; version non dite |
| **tugcantopaloglu/godot-mcp** | Node + pont d’exécution | Oui (162 ou 170 outils, la page se contredit) | `game_screenshot` | `game_eval` | Oui (selon la page) | MIT | 4.4+ ; testé 4.7 ; cible 4.8 | environ 565 étoiles, 67 commits | Évaluation arbitraire avec les droits du processus ; dossiers limitables par `GODOT_MCP_ALLOWED_DIRS` |
| **Godot-MCP-Native** (`yurineko73`) | Natif dans Godot (HTTP, stdio) | Oui (155 outils annoncés) | `get-runtime-screenshot`, comparaison de captures | `execute-script`, `evaluate-runtime-expression` | Oui (débogueur, points d’arrêt) | MIT | 4.x, 4.5+ conseillé | environ 899 étoiles | Authentification optionnelle seulement ; surface très large |
| **GDAI MCP** (`3ddelano`) | Plugin Godot + client | Scènes, nœuds, scripts, propriétés | Oui (« NEW ») | Non vu | Oui (journaux, erreurs de script) | **Tous droits réservés**, usage commercial permis, ne pas committer le plugin dans un dépôt public | 4.1+ | environ 104 étoiles | Licence propriétaire ; installation via gdaimcp.com (non lu) |
| **godot-mcp-pro** (`youichi-uda`) | Plugin MIT + serveur PolyForm Shield | Oui (63 outils gratuits, 207 payants) | `get_editor_screenshot`, `get_game_screenshot` | `execute_game_script` | Non vu | Plugin MIT, serveur PolyForm Shield 1.0.0 | 4.4+, testé jusqu’à 4.8 | environ 657 étoiles | Payant (15 $ une fois), serveur à licence restrictive |
| **IvanMurzak/Godot-MCP** | Addon C#, serveur local ou relais hébergé | Oui (requêtes `rql-*`, scripts) | `screenshot-viewport` et variantes | `csharp-exec` (C# dans l’éditeur) | Oui, erreurs d’exécution (optionnel) | Apache-2.0 (dépendances PolyForm Shield) | 4.3+, **édition .NET** obligatoire | environ 450 étoiles, 717 commits | Nécessite .NET même pour un projet en GDScript ; relais hébergé (ai-game.dev) |
| **Beckett** | Un seul plugin GDScript, HTTP local | Oui (56 outils gratuits, 92 en version complète) | Oui (version gratuite) | Contrôles avant écriture (validation) ; tests de jeu en version complète | Journaux du jeu | Lite MIT ; Full 15 $ | 4.2+, essais jusqu’à 4.7.2 | fil de forum, v1.17.0 (01/11/2026), auteur = vendeur | Peu de recul indépendant ; version complète payante |
| **Erodenn/godot-mcp-runtime** | Node, édition sans interface et pont d’exécution localhost | Oui (43 outils) | Oui + `render_movie` + détection d’image vide | `run_script` (confirmation par session) | `get_debug_output` | MIT | 4.5+ | README détaillé ; développé avec Claude Code selon le résultat de recherche (non confirmé par la page) | Pas de bac à sable ; droits utilisateur |
| **hi-godot/godot-ai** | Plugin + serveur Python (`uv`) | Oui (nombre d’outils non indiqué) | Non vu | « Exécuter du code du projet dans l’éditeur » | Non vu | MIT | **4.7+** | environ 4,2 k étoiles | Exécution de code avec les droits du compte |

Autres noms rencontrés, non examinés : `yanhuifair/Godot-MCP` (annonce 386 outils), `gregario/godot-forge` (capture du jeu, lance GUT et gdUnit4), `tomyud1/godot-mcp`, `n24q02m/better-godot-mcp`, `vberai/godot-mcp`. « GDMCP » et d’autres figurent dans la bibliothèque d’assets de Godot. Je n’ai pas vérifié « Godot-MCP-Native » d’une autre origine que le dépôt `yurineko73`.

**Lecture pour notre cas.** Il nous faut : capture de la vraie caméra, entrées simulées, lecture des erreurs, sans dépendance à .NET ni compte hébergé, avec Godot 4.8. Candidats les plus proches sur le papier : `godot-mcp-runtime` (MIT, 4.5+, capture, film, entrées, sans addon), `tugcantopaloglu/godot-mcp` (MIT, cible 4.8) et `Godot-MCP-Native`. À éviter par défaut : tout ce qui est payant ou à licence restrictive tant qu’un serveur MIT suffit, et IvanMurzak (.NET). **Principe de sécurité** : tous exécutent du code avec nos droits ; lancer Claude et Godot dans un dossier de travail dédié, ne jamais exposer le port d’un pont hors de localhost.

---

## 9. Sources

Les dates sont celles affichées par les pages quand je les ai vues ; « 2026-12-18 » = lue le jour du rapport sans date de publication visible.

| URL | Date | Ce qu’on en a tiré |
|---|---|---|
| https://github.com/Coding-Solo/godot-mcp | 2026-12-18 | Liste d’outils, MIT, absence de capture |
| https://github.com/ee0pdt/Godot-MCP | 2026-12-18 | Outils de nœuds et scripts, MIT |
| https://github.com/tugcantopaloglu/godot-mcp | 2026-12-18 | `game_screenshot`, `game_eval`, compat. 4.8, avertissement de sécurité |
| https://github.com/IvanMurzak/Godot-MCP | 2026-12-18 | Addon C#, Apache-2.0, .NET requis, captures |
| https://github.com/youichi-uda/godot-mcp-pro | 2026-12-18 | 63 outils gratuits, 207 payants, licences mixtes, captures |
| https://github.com/3ddelano/gdai-mcp-plugin-godot | 2026-12-18 | Licence « tous droits réservés », 4.1+, captures |
| https://github.com/yurineko73/Godot-MCP-Native | 2026-12-18 | 155 outils annoncés, exécution, captures, HTTP |
| https://github.com/hi-godot/godot-ai | 2026-12-18 | Plugin + Python, 4.7+, MIT |
| https://raw.githubusercontent.com/Erodenn/godot-mcp-runtime/main/README.md | 2026-12-18 | 43 outils, `render_movie`, `run_script`, MIT, 4.5+ |
| https://forum.godotengine.org/t/beckett-zero-sidecar-mcp-server-for-godot-4-2-the-ai-sees-and-optionally-playtests-your-game/141177 | 2026-07-03 à 2026-11-01 | Beckett Lite/Full, tests rejouables |
| https://raw.githubusercontent.com/gregario/godot-forge/main/README.md | 2026-12-18 (résultat de recherche, non lu) | Existence de godot-forge |
| https://github.com/jame581/godotprompter | 2026-12-18 | 59 skills, contrôle d’API inexistantes, MIT |
| https://github.com/htdt/godogen | 2026-12-18 | Skills Godot, capture sans interface, MIT |
| https://github.com/PooDoge/godot-mcp-skills et https://github.com/Randroids-Dojo/Godot-Claude-Skills | 2026-12-18 (résultats de recherche) | Existence, statut obsolète pour le second |
| https://vivecuervo7.github.io/dev-blog/p/claude-code-godot | 2026-12-18 | Boucle de tests, grille, file de commandes, limites |
| https://dev.to/salvo10f/an-ai-agent-built-a-complete-3d-tower-defense-in-godot-heres-how-lpd | 2026-12-18 | Boucle de capture, 1 460 tests, Kenney, auteur du MCP utilisé |
| https://dev.to/datadeer/part-1-building-an-rts-in-godot-what-if-claude-writes-all-code-49f9 | 2026-12-18 | Documents de conception, abandon de l’expérience |
| https://explainx.ai/blog/r-claudeai-fishing-game-godot-blender-mcp-week-3-august-2026 | 2026-08 (message du 18/08/2026) | Résumé secondaire du fil du jeu de pêche |
| https://thebrandonwu.substack.com/p/building-a-visual-novel-with-claude | 2026-12-18 (recherche seule, page non lue) | Existence d’un retour sur Godot sans interface et CI |
| https://github.com/ahujasid/blender-mcp | 2026-12-18 (résultats de recherche) | MIT, `execute_blender_code`, télémétrie, renommage du paquet |
| https://docs.godotengine.org/en/4.8/tutorials/export/exporting_for_web.html | doc 4.8 | Sans threads, iframe, audio, compression, limites |
| https://docs.godotengine.org/en/4.8/tutorials/platform/web/javascript_bridge.html | doc 4.8 | `get_interface`, `create_callback` à un `Array`, `eval` |
| https://docs.godotengine.org/en/4.8/engine_details/development/compiling/optimizing_for_size.html | doc 4.8 (résultat de recherche) | Réduction de poids, compression |
| https://docs.godotengine.org/en/stable/tutorials/animation/creating_movies.html | doc stable | `--write-movie`, `--quit-after`, `--fixed-fps` |
| https://ask.godotengine.org/150510/godot-headless-not-same-godot-window-cant-render-the-backend | ancienne (Godot 4.0) | `--headless` = rendu factice, pas de lecture de texture |
| https://forum.godotengine.org/t/free-halftone-paper-finish-and-mesh-outline-shaders-for-godot-4-mit-compatibility-2d-and-3d-web-demo/145189 | 2026 | Contours MIT testés en Compatibility et démo web (annoncé) |
| https://forum.godotengine.org/t/inverse-hull-outlines-on-meshes-with-custom-normals/145554 | 2026 | Problème des normales personnalisées |
| https://github.com/ramokz/phantom-camera | 2026-12-18 (résultat de recherche) | MIT, suivi 3D |
| https://github.com/bitwes/Gut et https://github.com/MikeSchulze/gdUnit4 | 2026-12-18 (résultats de recherche) | CLI de GUT ; gdUnit4 refuse le mode headless par défaut |
| https://forum.godotengine.org/t/javascriptbridge-post-a-message-to-a-parent-window/96927 | 2024-2025 | `postMessage` par `eval` non confirmé |
| https://forum.godotengine.org/t/handling-particle-shader-compilation-lag-in-godot-4-web-compatibility-renderer/36170 | ancienne | Retard au premier tir des particules |
| https://forum.godotengine.org/t/game-is-completely-pitch-black-except-canvas-objects-on-mobile-web-export/146352 | 2026 | Export web noir avec `WorldEnvironment`, cause non confirmée |

Non consultés ou non concluants : Reddit directement (seulement un résumé tiers), X, vidéos YouTube, tutoriel Tripo (403), GDAI (site gdaimcp.com), tickets GitHub individuels.
