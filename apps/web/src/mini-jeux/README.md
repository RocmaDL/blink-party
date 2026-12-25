# Ajouter un mini-jeu côté web

Un mini-jeu web, ce sont deux vues : une pour la Télé, une pour les téléphones. Le serveur décide de tout (règles, minuteurs, classement) ; le web affiche la dernière `vue` reçue et envoie des messages. « Compte juste » (`compte-juste/`) sert de modèle.

Les écrans se montent avec la [bibliothèque de composants](../composants/README.md), partagée par tous les jeux : cherchez dans son [registre](../composants/REGISTRE.md) avant d’écrire un bouton, une liste ou un minuteur. Ce qui manque s’ajoute dans la bibliothèque, pas ici.

## Pas à pas

1. **Types partagés.** Le développeur du module serveur décrit la vue Télé, la vue téléphone et les messages dans `packages/shared/src/mini-jeux/<id>.ts` (voir `compte-juste.ts`). Importez-les depuis `@blink/shared`.
2. **Créer le dossier.** `npm run nouveau-mini-jeu -- mon-jeu "Mon jeu"` depuis la racine : les écrans créés utilisent déjà la bibliothèque.
3. **Écrire les deux composants** (`Tele` et `Telephone`), exportés ensemble :

   ```ts
   export const monJeu: ModuleMiniJeu = { Tele, Telephone };
   ```

   - `Tele` reçoit `{ vue, etat, maintenant, envoyer }` ; `Telephone` reçoit en plus `prive` et `joueur`. `vue` est ce que le serveur a envoyé dans `miniJeu:vue` (de type `unknown` : lisez-la avec `lireVue<VueTele>(vue, ["intro", "jeu", "resultats"])`, dans `vue.ts`).
   - `envoyer(message)` transmet `message` tel quel au module serveur (message client `miniJeu`). Sur la Télé, `envoyer` ne fait rien.
   - `maintenant()` donne l’heure du serveur : le composant `Minuteur` s’en sert. Pour un autre calcul, `useCompteARebours(finA, maintenant)` (`src/lib/horloge.ts`), jamais `Date.now()` seul.
4. **Déclarer dans le registre.** Dans `index.ts`, ajoutez une entrée à `MINI_JEUX`. La clé est l’identifiant du mini-jeu côté serveur (`miniJeu.id` de l’état public). Forme actuelle, qui passe par un manifeste de rendu (`rendu.tsx`) :

   ```ts
   "mon-jeu": modulePourManifeste(reactDiffere(() => import("./mon-jeu").then((m) => m.monJeu))),
   ```

   `reactDiffere` charge le module React en différé ; pour un rendu en iframe (HTML, canvas, Godot, protocole `blink-hote/1`), déclarez plutôt un rendu `{ type: "iframe", … }` par surface. La forme directe `"mon-jeu": monJeu` reste acceptée (le générateur `scripts/nouveau-mini-jeu.mjs` l’écrit). Détails : [docs/mini-jeux/](../../../../docs/mini-jeux/README.md).

## Ce que l’hôte fait pour vous

- **Télé** : l’annonce « Clin d’œil n° X » (transition), l’intro (nom, règle, cadre 16:9 où s’affiche votre `Tele` pendant `intro`), puis l’écran de jeu avec la barre du haut. Le temps restant de la question, lui, est à afficher par votre `Tele`, avec un seul `Minuteur`. Votre `Tele` occupe la zone sous la barre (1728 × 876 px sur le canevas 1920 × 1080).
- **Téléphone** : votre `Telephone` remplit l’écran sous l’en-tête du joueur. Le composant `Gabarit` donne règle et minuteur en haut, zone du jeu au milieu, action en bas.

## Règles à respecter

Les critères et la façon de les vérifier sont dans [les normes](../../../../docs/mini-jeux/normes.md) ; les règles de dessin, dans `DESIGN.md`. S’y ajoutent, propres au web :

- Pas de règle de jeu côté web : n’affichez que ce que la vue contient, ne calculez ni score ni classement.
- Une seule réponse envoyée : après l’envoi, `EcranCentre` variante `envoye` affiche « Réponse envoyée » et le pion du joueur. `useEnvoi` (`envoi.ts`) la montre tout de suite et rouvre la saisie si le message s’est perdu.
- Les listes de joueurs se construisent avec les joueurs de la vue, pas avec `etat.joueurs` : un nouveau venu ne joue qu’au mini-jeu suivant.
- Un son, une vidéo ou une image venus d’Internet peuvent manquer : prévoyez le repli, dans un élément `data-repli`.
- Dans le dossier du jeu, seulement son dessin propre et ses styles : ses classes à lui, les jetons de `src/styles/tokens.css`, aucune classe `bp-…`.
- Pour voir le rendu sans serveur : `/dev/mini-jeu/<id>`, ou des scénarios dans `src/apercu/scenarios.ts` (page `/apercu`), en développement seulement.
