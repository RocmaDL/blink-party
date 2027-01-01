# Ajouter un mini-jeu

Un mini-jeu se branche par contrat (`game-design/08-contrat-mini-jeu.md`) : un module serveur avec son bot, des types partagés, deux écrans web, des essais. Un générateur crée tout le squelette ; vous écrivez la logique, le bot, les écrans et les essais.

**À lire d’abord : [les normes de qualité](mini-jeux/normes.md).** Un jeu qui ne les respecte pas n’est pas livré, et une commande le vérifie.

Documentation détaillée dans `docs/mini-jeux/` : [vue d’ensemble pour développeur](mini-jeux/README.md) (rendus, exemples, page « jouer seul », banc de conformité, erreurs fréquentes) et [protocole des jeux en iframe](mini-jeux/protocole-blink-hote.md). Les écrans se montent avec la [bibliothèque de composants](../apps/web/src/composants/README.md), commune à tous les jeux. Référence des types : `apps/server/src/mini-jeux/contrat.ts` et `apps/server/src/mini-jeux/README.md`.

## 1. Créer le squelette

```bash
npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"
# exemple
npm run nouveau-mini-jeu -- tape-taupe "Tape-taupe"
```

L’identifiant est en minuscules, sans accent, avec des tirets (`tape-taupe`). Le générateur refuse un identifiant invalide ou déjà pris et n’écrase jamais rien. Il crée cinq fichiers, les déclare dans les trois registres et affiche la liste des composants disponibles.

| Fichier | Rôle |
| --- | --- |
| `apps/server/src/mini-jeux/<id>.ts` | Module serveur : déclaration, règles, classement, bots |
| `packages/shared/src/mini-jeux/<id>.ts` | Types des vues et des messages (exportés par `packages/shared/src/index.ts`) |
| `apps/web/src/mini-jeux/<id>/index.tsx` | Écrans `Tele` et `Telephone` (registre `apps/web/src/mini-jeux/index.ts`) |
| `apps/server/tests/mini-jeu-<id>.test.ts` | Vos essais, rangés par famille |
| `docs/mini-jeux/fiches/<id>.md` | Fiche de qualité : ce que seule une personne peut juger |

Le jeu d’exemple se joue tout de suite : la télé montre une addition, chacun envoie le total, les plus proches marquent. Il y a six questions, précédées d’un essai qui ne compte pas. Il respecte déjà les critères vérifiés par une machine. Remplacez chaque `TODO` : tant qu’il en reste un, ou que la fiche n’est pas remplie, la vérification refuse le jeu. Pour tout retirer : `npm run nouveau-mini-jeu -- --supprimer <id>` (fichiers et déclarations, seulement ceux créés par le générateur).

## 2. Coder la logique serveur

Dans `apps/server/src/mini-jeux/<id>.ts`, dans l’ordre.

1. **Déclaration** : nom, règle et rappel en une phrase, 3 à 10 joueurs, `manches`, règle de départage écrite. **C’est le nombre de manches qui fait la longueur du jeu.** Prenez-en peu, et laissez du temps à chacune. `dureeJeuSecondes` (900 au plus) est un simple garde-fou : `dureeJeuManches(manches, mancheMaxMs)` le calcule.
2. **`creer(ctx)`** : tout l’état vit dans la fermeture. Le hasard vient de `ctx.alea` (dérivé de la graine), le temps de `ctx.horloge`, jamais de `Math.random()`, `Date.now()` ni `setTimeout`.
3. **`recevoir(joueur, message)`** : le message est de type `unknown`. Le cœur a déjà vérifié la taille, le débit et le schéma `messages` du module ; validez quand même le message entièrement. Renvoyez un texte français pour refuser, rien pour ignorer.
4. **Manches et fin** : laissez 60 s au moins pour chaque action (`ACTION_MIN_MS`), et passez à la suite dès que tous les joueurs de `ctx.presents()` ont joué (humains connectés et bots qui jouent). Après la dernière manche, appelez `ctx.signaler.jeuTermine()`. `manches.ts` donne les deux réponses utiles : `derniereManche(ctx, numero)` (annoncez-la, faites-la compter plus) et `avancementManche(ctx, numero)` (corsez les manches). Si le temps est le jeu (une mèche, un extrait), écrivez pourquoi dans `delaisCourts`, dans vos essais.
5. **L’entraînement** : la première fois dans une partie, le moteur joue le film du jeu (`apps/web/public/presentations/<id>.mp4`), puis une instance d’essai où `ctx.entrainement` vaut `true` et `ctx.manches` vaut 1. Faites-la facile et courte (90 s au plus), puis appelez `ctx.signaler.jeuTermine()`. Son résultat est jeté et une instance neuve joue le vrai jeu.
6. **`terminer()`** : classement complet, sans ex æquo : `ctx.classer(scores, departage)` le garantit (dernier recours : un tirage au sort). `issueDuClassement` (`classement.ts`) prépare ce que l’écran final doit en dire. Le moteur décide des récompenses ; le mini-jeu n’écrit jamais sur pièces, Blinks, objets ni plateau.
7. **`bonneReponse()`** : la réponse de la question en cours, pour le bot et les essais. À omettre si votre jeu n’en a pas (vote, adresse).
8. **`detruire()`** : libère minuteurs et ressources.
9. **`bot`** : comment un bot joue à votre jeu. Obligatoire, et c’est à vous de l’écrire : [Le bot](mini-jeux/normes.md#le-bot).

## 3. Écrire les vues et les messages

- **Types** : dans `packages/shared/src/mini-jeux/<id>.ts`, une vue par étape (`intro`, `jeu`, `resultats`) pour la Télé et pour le téléphone, plus le type du message. Le serveur les produit, le web les lit.
- **Écrans** : dans `apps/web/src/mini-jeux/<id>/index.tsx`. Le web n’affiche que ce que la vue contient, sans calculer de score. Le téléphone envoie avec `envoyer(message)`. La vue se lit avec `lireVue` (`src/mini-jeux/vue.ts`) et le temps restant s’affiche avec `<Minuteur discret>`, dans les 10 dernières secondes seulement.
- **La place du jeu, à la télé** : toute la zone sûre, 1728 × 972 px, sans barre au-dessus. `--bord-x` et `--bord-y` donnent ce qui manque pour toucher les bords de l’écran. À l’essai, « Entraînement » prend 96 px en haut ; pour les vues que `teleEntiere` désigne dans le registre, il se range dans la marge.
- **La place du jeu, au téléphone** : tout l’écran. Il ne reste que le menu, dans le coin haut droit. `BandeauTour` lui laisse sa place ; un élément à vous, sur cette première rangée, laisse `var(--coin, 0px)` à droite.
- **Le sol** : `sol`, dans l’entrée du registre, donne à la télé la couleur du jeu (`DESIGN.md`, section 2).
- **À qui c’est de jouer** : `BandeauTour`, en haut de chaque téléphone, du début à la fin du jeu. Sur la télé, seulement quand un joueur joue seul et que le dessin du jeu ne le montre pas déjà (dans Trait pour trait, le grand pion au crayon suffit) ; quand tout le monde joue, `Colline` montre qui a fini.
- **La voix** : `direVoix(id)` (`apps/web/src/lib/voix.ts`), depuis la télé seulement. Les textes et leurs ids viennent de `outils/voix/repliques.json`. Le jeu reste jouable sans elle.
- **Composants** : voir la section suivante.
- **Choix du rendu** : React par défaut (le gabarit). Pour un dessin libre ou un jeu JavaScript existant, une page HTML ou canvas dans une iframe ; pour une scène lourde sur la télé seulement, un export Godot. Le module serveur ne change pas. Voir [Choisir le rendu](mini-jeux/README.md#1-choisir-le-rendu) et [le protocole](mini-jeux/protocole-blink-hote.md).
- **Règles d’interface** : [les critères « Écrans »](mini-jeux/normes.md#écrans) et `DESIGN.md`.
- **Aperçu sans serveur** : ajoutez des scénarios dans `apps/web/src/apercu/scenarios.ts` (page `/apercu`, développement seulement).

## 4. Se servir de la bibliothèque de composants

Boutons, champs, minuteurs, listes de joueurs, classements : ils existent déjà, dans `apps/web/src/composants`. Le gabarit du générateur en est fait. Avant d’écrire un élément d’interface, suivez cette règle, dans l’ordre :

1. **Cherchez** : `npm run composants -- --chercher <mot>`, le [registre](../apps/web/src/composants/REGISTRE.md), ou la page `/dev/composants`, qui montre chaque composant avec son code.
2. **Il existe** : importez-le.
3. **Il manque peu de chose, et d’autres jeux en profiteraient** : améliorez-le sur place, avec une prop facultative. `npm run composants -- --usages <Nom>` dit qui s’en sert déjà ; rien ne doit changer chez eux.
4. **Il vous faut un autre aspect** : ajoutez une variante nommée au composant.
5. **Rien ne convient** : créez-le dans la bibliothèque, avec `npm run composants -- --nouveau <nom-en-kebab>`.

Le dossier de votre jeu ne garde que son dessin propre, comme le pot de « Compte juste » ou la carte de « Balade ministère ». Ses styles prennent les jetons de `apps/web/src/styles/tokens.css`. Terminez par `npm run composants`, qui met le registre à jour.

Les tests web refusent une couleur en dur, un `<button>` brut, un composant recopié ou un registre périmé. Le message donne la ligne et la correction. Un jeu en iframe reçoit les mêmes jetons : [Couleurs, polices et composants](mini-jeux/protocole-blink-hote.md#11-couleurs-polices-et-composants).

## 5. Vérifier

```bash
npm run verifier-mini-jeu -- <id> --rapide   # pendant l’écriture : vos essais et ceux du banc commun
npm run verifier-mini-jeu -- <id>            # avant de livrer : tout, avec les captures d’écran
```

Le bilan dit, critère par critère, ce qui passe, ce qui échoue et comment le corriger. Il se termine par « Livrable » ou « Pas encore livrable ». Vos essais s’écrivent dans `apps/server/tests/mini-jeu-<id>.test.ts` : [Écrire les essais](mini-jeux/normes.md#écrire-les-essais).

**Jouer seul.** Lancez le site (`npm run dev -w @blink/web`) et ouvrez `/dev/mini-jeu/<id>` (page de développement, absente de la production). Le vrai module serveur tourne dans le navigateur avec la télé, 0 à 4 téléphones simulés et des bots : graine fixe, horloge à ×1, ×2 ou ×4, fin de phase forcée, déconnexion et retour de chaque téléphone, journal des erreurs. Aucun serveur à lancer. Écarts avec une vraie partie : [Ce qui diffère du vrai moteur](mini-jeux/README.md#ce-qui-diffère-du-vrai-moteur).

**Dans une vraie partie.** Lancez la pile (`npm run dev`), créez une salle, ajoutez des bots (3 à 10 joueurs en tout), puis lancez la partie. Pour imposer votre jeu à chaque tour, lancez le serveur avec `BLINK_MINI_JEU=<id>`. Sinon, il est tiré au sort parmi ceux du registre qui acceptent le nombre de joueurs et dont les `besoins` sont couverts, jamais deux fois de suite.

**La fiche.** Jouez sur une vraie télé, avec de vrais téléphones et quelqu’un qui ne connaît pas le jeu, puis écrivez dans `docs/mini-jeux/fiches/<id>.md` ce que vous avez constaté. Un critère non essayé reste « À REMPLIR ».

Avant une demande de fusion : `npm run test`, `npm run typecheck` et `npm run lint` à la racine.
