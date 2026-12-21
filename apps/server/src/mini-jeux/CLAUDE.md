# Mini-jeux : instructions pour les agents

Dossier des modules serveur des mini-jeux (contrat v1). Un mini-jeu joue et rend un classement ; le moteur décide des
récompenses. Lire avant d’écrire : `contrat.ts` (types commentés), `README.md` (garanties du cœur), puis
`docs/mini-jeux/README.md` (rendus, page « jouer seul », banc, erreurs fréquentes).

## Étapes, dans l’ordre

1. Créer le squelette depuis la racine du dépôt : `npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"`.
   Il crée `apps/server/src/mini-jeux/<id>.ts`, `packages/shared/src/mini-jeux/<id>.ts`,
   `apps/web/src/mini-jeux/<id>/index.tsx`, `apps/server/tests/mini-jeu-<id>.test.ts` et les déclare dans les trois
   registres. Ne pas créer ces fichiers à la main. Annuler : `npm run nouveau-mini-jeu -- --supprimer <id>`.
2. Écrire la règle dans `<id>.ts` (chercher les `TODO`) : déclaration, `creer(ctx)`, schéma `messages`, `strategieBot`.
3. Décrire les vues et le message dans `packages/shared/src/mini-jeux/<id>.ts`.
4. Écrire les écrans : React par défaut (`apps/web/src/mini-jeux/<id>/`, composants `Tele…` et `Telephone…`), ou
   iframe (protocole `docs/mini-jeux/protocole-blink-hote.md`). Godot : télé seulement.
5. Ajouter dans le test généré les cas propres à la règle (départage, bornes).
6. Lancer les vérifications ci-dessous, puis jouer le jeu sur `/dev/mini-jeu/<id>` (`npm run dev -w @blink/web`).

## Règles du contrat

- Déclaration : `contrat: 1`, `absent`, 3 ≤ `joueursMin` ≤ `joueursMax` ≤ 8, `dureeJeuSecondes` ≤ 150,
  `dureeMaxSecondes` ≤ 240 et ≥ 15 + jeu + 15, textes `fr` pour `nom`, `regleEnUnePhrase`, `rappelEnUnePhrase`,
  `regleDepartage`. Besoins couverts : `audioTele`, `saisieTexte` seulement (sinon le jeu n’est jamais tiré).
- Tout l’état vit dans la fermeture de `creer`. Hasard : `ctx.alea`. Temps : `ctx.horloge` (minuteurs annulés par le
  moteur à chaque changement de sous-phase : les reposer dans `demarrerJeu`).
- Attendre `ctx.presents()`, jamais `ctx.joueurs` ni `connecte`, pour décider que tout le monde a joué.
- Afficher `ctx.finJeuA()` dans la vue, jamais « maintenant + durée ».
- `recevoir` valide entièrement le message (même avec un schéma) et ne lève jamais d’exception. Refus : renvoyer un
  texte français ; ignorer : ne rien renvoyer.
- `terminer` rend un classement complet sans ex æquo : `ctx.classer(scores, departage)`.
- Vues sérialisables en JSON, 16 Ko au plus. Messages : 2 Ko, 10 par seconde et par joueur.
- Textes visibles en français : espace insécable (U+00A0) avant « : ; ! ? », apostrophe ’.
- Le web n’affiche que la vue : aucun score, aucune règle côté web.

## Ne jamais

- `Math.random`, `Date.now`, `new Date`, `performance.now`, `crypto.random…`, `setTimeout`, `setInterval` dans le
  fichier du jeu, même dans du code mort (le banc lit le fichier, commentaires exclus).
- Toucher aux pièces, Blinks, objets, positions, ni lire l’inventaire ; écrire hors de l’instance.
- Ouvrir une connexion réseau ou lire un fichier depuis un mini-jeu.
- Modifier `contrat.ts`, `verification.ts`, `schema.ts`, `hote-local.ts` ou le banc pour faire passer un jeu.
- Ajouter un exemple (`exemples/`) au registre de production.
- Affaiblir un test du banc ou exempter une ligne de design (`design-ok:`) sans raison écrite.

## Vérifications (depuis la racine)

```bash
npm run typecheck -w @blink/server
npm run test -w @blink/server -- mini-jeu-<id>   # test du jeu, banc compris
npm run test -w @blink/server -- conformite      # banc + règles de design pour tout le registre
npm run test -w @blink/server
npm run typecheck -w @blink/web
npm run lint -w @blink/web
npm run test -w @blink/web                       # règles de DESIGN.md, protocole iframe
```

## Références

- Pas-à-pas humain : `docs/ajouter-un-mini-jeu.md`. Règles de jeu : `game-design/08-contrat-mini-jeu.md`.
- Exemples : `compte-juste.ts` (React), `exemples/cibles.ts` (iframe HTML, page `apps/web/exemples/cibles/`),
  `exemples/cibles-godot.ts` (télé Godot, projet `outils/mini-jeu-godot/`).
- Interface : `DESIGN.md` à la racine (texte télé ≥ 36 px, cibles tactiles ≥ 48 px, `transform` et `opacity`).
