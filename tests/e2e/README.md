# Tests de bout en bout

Depuis la racine du dépôt, démarrer la pile de développement puis lancer tous les scénarios avec `npm run e2e`. Pour une sélection, passer les noms en arguments, par exemple `npm run e2e -- bots rechargement-tele capitaine-part`. Les scénarios sont lancés séquentiellement ; chaque échec apparaît dans le tableau final.

Le lanceur ESM charge `playwright` (devDependency de la racine : `npm install`), avec repli sur `/home/rocma/Dev/apercu` s’il n’est pas installé. Avant de lancer, il vérifie que le site et `/sante` répondent et s’arrête avec un message clair sinon. Chromium doit déjà être installé dans `~/.cache/ms-playwright`. Variables disponibles : `BASE` (défaut `http://localhost:3000`), `SORTIE` (défaut `test-results/e2e/`, ignoré par git) et `E2E_TIMEOUT_MS` pour les délais de progression.

Le site qui répond sur `BASE` doit être celui du code à essayer : les conteneurs de la soirée gardent l’image de leur dernière construction. Commande la plus sûre, sans toucher à aucun serveur en marche :

```
BASE=http://localhost:<port du site> E2E_ANGLE=gl-egl E2E_SERVEUR_PRIVE=3 bash outils/lourd.sh npm run e2e -- introduction
```

Pour servir le code actuel sans reconstruire les conteneurs, dans un autre terminal :

```
cd apps/web && PORT_SERVEUR=9 npx next dev --webpack -p 3231
```

puis `BASE=http://localhost:3231`. `PORT_SERVEUR=9` ne mène à aucun serveur : une page qui raterait le serveur privé n’ouvre pas de partie sur celui de la soirée. Reste un cas : si `/api/config` ne répond pas, le site se rabat sur 2567 (`apps/web/src/lib/config.ts`). Pendant une vraie partie, ne pas lancer ces scénarios. Ouvrir une fois la page d’accueil avant de lancer, car la première compilation prend une vingtaine de secondes et ferait échouer le premier scénario.

Pour une partie courte sans serveur privé, configurer `BLINK_TOURS_MAX=2` côté serveur avant de le démarrer. Sans ce plafond, une partie compte six tours au moins et `partie-complete` prend une heure. « bots » et « arrivee-en-retard » s’arrêtent au début du premier mini-jeu. Le script ne démarre ni ne redémarre le serveur ou les conteneurs.

Sur le plateau, la partie attend chaque réponse sans limite de temps (docs/superpowers/specs/2026-12-28-retours-soiree.md, §1). `jouerAction` (outils.mjs) doit donc savoir répondre à toute question du jeu : une nouvelle question sans réponse ici arrête les scénarios, qui échouent après trois minutes sans progrès avec la photo de chaque écran.

`E2E_SERVEUR_PRIVE=3 npm run e2e -- partie-complete` joue sur un serveur à part, en mémoire, avec des parties de trois tours : le serveur de développement et sa base ne sont pas touchés, et peuvent même être arrêtés. Ajouter `E2E_SAUTER_MINI_JEUX=1` pour passer les mini-jeux et ne vérifier que le plateau, les Blinks filants et le podium, en quelques minutes.

Chaque scénario enregistre les erreurs JavaScript de page et erreurs console, échoue si l’une survient, capture les étapes importantes dans un sous-dossier dédié de `SORTIE`, et affiche son résumé en français. Une voix ou un film introuvable compte comme une erreur. Quand un scénario échoue, tous ses écrans sont photographiés (`echec-….png`).

Le scénario « attractions » a son propre serveur de jeu (`serveur-prive.mjs`) : ports libres, parties en mémoire, quatre tours. Quatre téléphones jouent le programme écrit dans `etapes`, tour par tour, car les lieux s’ouvrent peu à peu : le Blink et la Citerne d’abord, la Station au deuxième tour, les attractions et le duel au troisième, le Crépuscule au dernier. Il se sert de l’outil de secours de ce serveur pour poser les pions devant chaque lieu, puis joue avec les téléphones : entrer ou passer, acheter le Blink ou le laisser. La télé y montre le téléphone du joueur dans son coin (`?telephone=1`) : à la Station, le scénario vérifie qu’il ne revient qu’une fois l’étal refermé. Il ne touche ni au serveur de développement ni à sa base ; le site doit seulement répondre sur `BASE`.

Le scénario « paris » a lui aussi son serveur. Trois téléphones parient sur six dés, dès que les paris s’ouvrent, au deuxième tour : rien avant sur les téléphones, puis la mise offerte à zéro pièce, le jeton « Tout », le dé qui attend les derniers paris. Il échoue si un téléphone donne le résultat avant l’arrêt du dé à la télé, ou si une bourse ne tombe pas juste.

Le scénario « souvenirs » a aussi son serveur : un tour, « Trait pour trait » d’office, un téléphone et deux bots qui dessinent. Au podium, il attend le QR code, ouvre l’album à cette adresse sur un autre téléphone, y compte les dessins et en enregistre un. Il échoue s’il en manque ou si l’image n’est pas un vrai PNG.

Le scénario « films » lance chaque film de présentation (`packages/shared/src/presentations.json`) dans une vraie partie, une par film et chacune avec son serveur : le but du jeu, la boutique à son ouverture, la règle de chaque mini-jeu. Il laisse le film aller au bout et échoue s’il ne part pas, s’arrête, reste sans voix ou se fait remplacer par la carte de repli. `E2E_FILMS=intro,blind-test` n’en regarde que certains.

Le scénario « sons » joue une partie par mini-jeu avec des bots et mesure dix fois par seconde ce que la télé fait sortir : la page, le plateau, les extraits. Il échoue si un jeu se tait plus de 4 s (`E2E_SILENCE_MAX_S`), et enregistre une image de chaque silence. Rien ne passe par les haut-parleurs. `E2E_JEUX=ca-va-sauter,blind-test` n’en écoute que certains. Dans le Chrome des essais, YouTube ne joue pas : « Balade ministère » y est mesurée avec ses indices de secours.

Le scénario « panne-3d » tue le processus graphique de Chrome en pleine partie, une fois puis deux. Il échoue si le plateau ne revient pas tout seul, si la partie s’arrête ou ralentit en attendant, ou si recharger la page ne le rend pas plus vite. Compter trois à quatre minutes : après deux pannes, Chrome refuse la 3D pendant deux minutes. Il ouvre ses propres navigateurs, car celui des autres scénarios en resterait abîmé. À lancer avec `E2E_ANGLE=gl-egl` et `E2E_SERVEUR_PRIVE=3` : le mini-jeu, où le plateau se tait, est alors passé.

Le scénario « introduction » joue le début deux fois : le film « Le but du jeu » se passe quand tous les joueurs connectés ont voté « Passer », puis le dé d’ordre attend chacun ; sans aucun vote, le film s’efface tout seul.
