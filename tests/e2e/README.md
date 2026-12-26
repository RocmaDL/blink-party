# Tests de bout en bout

Depuis la racine du dépôt, démarrer la pile de développement puis lancer tous les scénarios avec `npm run e2e`. Pour une sélection, passer les noms en arguments, par exemple `npm run e2e -- bots rechargement-tele capitaine-part`. Les scénarios sont lancés séquentiellement ; chaque échec apparaît dans le tableau final.

Le lanceur ESM charge `playwright` (devDependency de la racine : `npm install`), avec repli sur `/home/rocma/Dev/apercu` s’il n’est pas installé. Avant de lancer, il vérifie que le site et `/sante` répondent et s’arrête avec un message clair sinon. Chromium doit déjà être installé dans `~/.cache/ms-playwright`. Variables disponibles : `BASE` (défaut `http://localhost:3000`), `SORTIE` (défaut `test-results/e2e/`, ignoré par git) et `E2E_TIMEOUT_MS` pour les délais de progression.

Pour une partie courte, configurer `BLINK_TOURS_MAX=2` côté serveur avant de le démarrer. Sans ce plafond, le calcul du jeu peut annoncer une partie longue ; `partie-complete` affiche alors un avertissement et peut prendre plusieurs dizaines de minutes. Un mini-jeu dure de 5 à 7 minutes à lui seul, donc un tour de jeu complet 8 à 10 minutes : « bots » et « arrivée-en-retard » s’arrêtent au mini-jeu s’il s’agit de Compte juste, sinon après lui. Une partie complète plafonnée à deux tours prend 15 à 20 minutes. Le script ne démarre ni ne redémarre le serveur ou les conteneurs.

`E2E_SERVEUR_PRIVE=3 npm run e2e -- partie-complete` joue sur un serveur à part, en mémoire, avec des parties de trois tours : le serveur de développement et sa base ne sont pas touchés, et peuvent même être arrêtés. Ajouter `E2E_SAUTER_MINI_JEUX=1` pour passer les mini-jeux et ne vérifier que le plateau, les Blinks filants et le podium, en quelques minutes.

Chaque scénario enregistre les erreurs JavaScript de page et erreurs console, échoue si l’une survient, capture les étapes importantes dans un sous-dossier dédié de `SORTIE`, et affiche son résumé en français.

Le scénario « attractions » a son propre serveur de jeu (`serveur-prive.mjs`) : ports libres, parties en mémoire, trois tours. Il se sert de l’outil de secours de ce serveur pour poser les pions devant la Serre, la Lunette, la Pie, la Cueillette, le Tournesol, un joueur à défier, la Citerne et la Station, puis joue avec les téléphones. La télé y montre le téléphone du joueur dans son coin (`?telephone=1`) : à la Station, le scénario vérifie qu’il ne revient qu’une fois l’étal refermé. Il ne touche ni au serveur de développement ni à sa base ; le site doit seulement répondre sur `BASE`.

Le scénario « paris » a lui aussi son serveur. Trois téléphones parient sur six dés : règle à la télé d’abord, mise offerte à zéro pièce, « Tout miser », dé qui attend les derniers paris. Il échoue si un téléphone donne le résultat avant l’arrêt du dé à la télé, ou si une bourse ne tombe pas juste.

Le scénario « panne-3d » tue le processus graphique de Chrome en pleine partie, une fois puis deux. Il échoue si le plateau ne revient pas tout seul, si la partie s’arrête en attendant, ou si recharger la page ne le rend pas plus vite. Compter trois à quatre minutes : après deux pannes, Chrome refuse la 3D pendant deux minutes. Il ouvre ses propres navigateurs, car celui des autres scénarios en resterait abîmé. À lancer avec `E2E_ANGLE=gl-egl`.
