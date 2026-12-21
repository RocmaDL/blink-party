# Tests de bout en bout

Depuis la racine du dépôt, démarrer la pile de développement puis lancer tous les scénarios avec `npm run e2e`. Pour une sélection, passer les noms en arguments, par exemple `npm run e2e -- bots rechargement-tele capitaine-part`. Les scénarios sont lancés séquentiellement ; chaque échec apparaît dans le tableau final.

Le lanceur ESM charge `playwright` (devDependency de la racine : `npm install`), avec repli sur `/home/rocma/Dev/apercu` s’il n’est pas installé. Avant de lancer, il vérifie que le site et `/sante` répondent et s’arrête avec un message clair sinon. Chromium doit déjà être installé dans `~/.cache/ms-playwright`. Variables disponibles : `BASE` (défaut `http://localhost:3000`), `SORTIE` (défaut `test-results/e2e/`, ignoré par git) et `E2E_TIMEOUT_MS` pour les délais de progression.

Pour une partie courte, configurer `BLINK_TOURS_MAX=2` côté serveur avant de le démarrer. Sans ce plafond, le calcul du jeu peut annoncer une partie longue ; `partie-complete` affiche alors un avertissement et peut prendre plusieurs dizaines de minutes. Un tour de jeu complet prend typiquement autour de 5 minutes, selon les scènes et le rythme des actions ; « bots » et « arrivée-en-retard » peuvent donc prendre 5 à 10 minutes. Une partie complète plafonnée à deux tours prend généralement 10 à 20 minutes. Le script ne démarre ni ne redémarre le serveur ou les conteneurs.

Chaque scénario enregistre les erreurs JavaScript de page et erreurs console, échoue si l’une survient, capture les étapes importantes dans un sous-dossier dédié de `SORTIE`, et affiche son résumé en français.
