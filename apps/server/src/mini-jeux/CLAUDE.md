# Mini-jeux : instructions pour les agents

Dossier des modules serveur des mini-jeux (contrat v1). Un mini-jeu joue et rend un classement ; le moteur décide des
récompenses. Lire avant d’écrire : `docs/mini-jeux/normes.md` (ce qui est exigé pour livrer, le bot, les essais),
`contrat.ts` (types commentés), `README.md` (garanties du cœur), puis `docs/mini-jeux/README.md` (rendus, page « jouer
seul », banc, erreurs fréquentes). Pour les écrans :
`apps/web/src/composants/REGISTRE.md` (les composants qui existent) et `apps/web/src/composants/CLAUDE.md` (la règle).

## Étapes, dans l’ordre

1. Créer le squelette depuis la racine du dépôt : `npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"`.
   Il crée `apps/server/src/mini-jeux/<id>.ts`, `packages/shared/src/mini-jeux/<id>.ts`,
   `apps/web/src/mini-jeux/<id>/index.tsx`, `apps/server/tests/mini-jeu-<id>.test.ts`, `docs/mini-jeux/fiches/<id>.md`
   et les déclare dans les trois registres. Ne pas créer ces fichiers à la main. Annuler : `npm run nouveau-mini-jeu -- --supprimer <id>`.
2. Écrire la règle dans `<id>.ts` (chercher les `TODO`) : déclaration, `creer(ctx)`, schéma `messages`, `bot`. Le
   comportement du bot est à écrire ici, jamais dans le serveur : sans lui, le module est refusé.
3. Décrire les vues et le message dans `packages/shared/src/mini-jeux/<id>.ts`.
4. Écrire les écrans avec la bibliothèque de composants (section suivante) : React par défaut
   (`apps/web/src/mini-jeux/<id>/`, composants `Tele…` et `Telephone…`), ou iframe (protocole
   `docs/mini-jeux/protocole-blink-hote.md`). Godot : télé seulement.
5. Réécrire les essais du test généré, famille par famille. Un essai qui réussit encore sur un jeu cassé est refusé.
6. Lancer `npm run composants`, puis `npm run verifier-mini-jeu -- <id>` jusqu’à ce que tous les critères vérifiés par une
   machine passent. Relire ses captures une par une, puis jouer sur `/dev/mini-jeu/<id>` (`npm run dev -w @blink/web`).
7. Remplir dans la fiche ce qui a été vraiment constaté, avec la date. Laisser « À REMPLIR » ce qui demande une vraie télé,
   un vrai téléphone ou une tablée, et le dire dans le compte rendu.

## Interface : la bibliothèque partagée

Tous les mini-jeux partagent `apps/web/src/composants`. Avant d’écrire un élément d’interface, dans l’ordre :

1. **Chercher** : `npm run composants -- --chercher <mot>`, puis `REGISTRE.md`.
2. **Il existe** : l’importer (`import { Bouton } from "../../composants";`).
3. **Il manque peu de chose, utile à d’autres jeux** : l’améliorer dans la bibliothèque, par une prop facultative, sans
   rien changer chez ceux qui s’en servent (`npm run composants -- --usages <Nom>`).
4. **Même composant, autre aspect** : lui ajouter une variante nommée, dans la bibliothèque.
5. **Rien ne convient** : créer le composant dans la bibliothèque, `npm run composants -- --nouveau <nom-en-kebab>`.

Dans le dossier du jeu : seulement le dessin propre à ce jeu. Un bouton, un champ, un minuteur, une liste de joueurs, un
classement, un message, un cadre n’y sont jamais écrits, même « en attendant ». Couleurs, polices, ombres et rayons
viennent de `apps/web/src/styles/tokens.css`. En iframe : `/mini-jeux/sdk/blink.css` et `hote.jeton()`.

## Vitrine

Tout asset ou élément d’interface visible par les joueurs (modèle 3D, image, son, icône, jeton, état d’écran, modale,
alerte) apparaît dans `/dev/vitrine` avec sa fiche (`DESIGN.md`, section 10) : fiche dans
`apps/web/src/dev/vitrine/fiches.ts` (un son : son `usage` dans `apps/web/public/son/manifeste.json`), un scénario `/apercu`
pour chaque nouvel écran, la procédure de la bibliothèque pour un composant. `apps/web/src/dev/vitrine/vitrine.test.ts`
échoue pour un fichier ou un jeton sans fiche.

## Règles du contrat

- Déclaration : `contrat: 1`, `absent`, 3 ≤ `joueursMin` ≤ `joueursMax` ≤ 10, `manches` de 1 à 12, `dureeJeuSecondes` de 30 à
  900 (garde-fou), `dureeMaxSecondes` ≤ 930 et ≥ 15 + jeu + 15, textes `fr` pour `nom`, `regleEnUnePhrase`, `rappelEnUnePhrase`,
  `regleDepartage`. Besoins couverts : `audioTele`, `saisieTexte` seulement (sinon le jeu n’est jamais tiré).
- Tout l’état vit dans la fermeture de `creer`. Hasard : `ctx.alea`. Temps : `ctx.horloge` (minuteurs annulés par le
  moteur à chaque changement de sous-phase : les reposer dans `demarrerJeu`).
- **Peu de manches, chacune prend son temps.** `declaration.manches` en fixe le nombre, `ctx.manches` le rend (1 à
  l’entraînement). Le jeu s’arrête de lui-même après la dernière. Prendre `./manches.ts` : `derniereManche(ctx, numero)`,
  `avancementManche(ctx, numero)` pour les corser, `dureeJeuManches(manches, mancheMaxMs)` pour la déclaration.
- **60 s au moins par action laissée au joueur** (`ACTION_MIN_MS`), et la manche s’arrête dès que tout le monde a répondu.
  Le compte à rebours ne se montre que dans les 10 dernières secondes (`<Minuteur discret>`). Seule exception : le temps
  EST le jeu (mèche, extrait, bocal), avec sa raison dans `delaisCourts`. « Balade ministère » le montre aussi du début à la
  fin, à la demande de Rocma (29/12/2026).
- **Entraînement** : la première fois, le moteur joue le film du jeu, puis une instance avec `ctx.entrainement === true`.
  Une seule manche, facile, en moins de 90 s, puis `ctx.signaler.jeuTermine()`. Son résultat, ses souvenirs et ses départs
  sont jetés, l’instance est détruite, et une instance neuve joue le vrai jeu. Rien n’y compte double.
- **À qui c’est de jouer** se lit à tout moment : sur chaque téléphone avec `BandeauTour` ; sur la télé avec `Colline` quand
  tout le monde joue, avec le pion et le nom du joueur quand il joue seul.
- **Voix** : un texte dit à voix haute part de la page télé, `direVoix(id)` (`apps/web/src/lib/voix.ts`). Les ids et les
  textes viennent de `outils/voix/repliques.json` : ne pas en inventer. Le jeu doit rester jouable sans elle.
- **Souvenirs** (dessins, mèmes) : `terminer` les rend dans `souvenirs`, 64 Ko au plus chacun, 200 par partie.
- Attendre `ctx.presents()`, jamais `ctx.joueurs` ni `connecte`, pour décider que tout le monde a joué.
- Borner toute fin affichée par `ctx.finJeuA()`, jamais « maintenant + durée déclarée ».
- `recevoir` valide entièrement le message (même avec un schéma) et ne lève jamais d’exception. Refus : renvoyer un
  texte français ; ignorer : ne rien renvoyer.
- `terminer` rend un classement complet sans ex æquo : `ctx.classer(scores, departage)`.
- Vues sérialisables en JSON, 16 Ko au plus. Messages : 2 Ko, 10 par seconde et par joueur.
- Textes visibles en français : espace insécable (U+00A0) avant « : ; ! ? », apostrophe ’.
- Le web n’affiche que la vue : aucun score, aucune règle côté web.

## Ne jamais

- `Math.random`, `Date.now`, `new Date`, `performance.now`, `crypto.random…`, `setTimeout`, `setInterval` dans le
  fichier du jeu, même dans du code mort (le banc lit le fichier, commentaires exclus).
- Toucher aux pièces, Blinks, objets, positions, ni lire l’inventaire ; écrire hors de l’instance.
- Ouvrir une connexion réseau ou lire un fichier depuis un mini-jeu.
- Modifier `contrat.ts`, `verification.ts`, `schema.ts`, `pilote-bots.ts`, `hote-local.ts`, `apps/server/tests/conformite/`,
  `scripts/mini-jeu/` ou une borne pour faire passer un jeu.
- Écrire dans la fiche un constat qu’on n’a pas fait.
- Ajouter un exemple (`exemples/`) au registre de production.
- Affaiblir un test du banc ou exempter une ligne (`design-ok:`, `biblio-ok:`) sans raison écrite.
- Copier un composant de la bibliothèque, ses classes `bp-…` ou le code d’un autre mini-jeu.

## Vérifications (depuis la racine)

```bash
npm run verifier-mini-jeu -- <id> --rapide       # pendant l’écriture
npm run verifier-mini-jeu -- <id>                # avant de livrer : essais, types, lint, écrans, fiche
npm run test -w @blink/server && npm run test -w @blink/web   # rien d’autre n’est cassé
```

## Références

- Pas-à-pas humain : `docs/ajouter-un-mini-jeu.md`. Règles de jeu : `game-design/08-contrat-mini-jeu.md`.
- Exemples : `compte-juste.ts` (React), `exemples/cibles.ts` (iframe HTML, page `apps/web/exemples/cibles/`),
  `exemples/cibles-godot.ts` (télé Godot, projet `outils/mini-jeu-godot/`).
- Composants : `apps/web/src/composants/REGISTRE.md`, à voir sur `/dev/composants`.
- Interface : `DESIGN.md` à la racine.
