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
   "mon-jeu": { ...modulePourManifeste(reactDiffere(() => import("./mon-jeu").then((m) => m.monJeu))), sol: "menthe" },
   ```

   `sol` donne à la télé la couleur du jeu, de son titre à ses résultats : `ciel`, `menthe`, `peche`, `rose` ou `lilas`. L’entrée peut aussi porter `voix`, `musique`, `departAuTelephone` et `teleEntiere` : voir `ModuleMiniJeu`, dans `types.ts`.

   `reactDiffere` charge le module React en différé ; pour un rendu en iframe (HTML, canvas, Godot, protocole `blink-hote/1`), déclarez plutôt un rendu `{ type: "iframe", … }` par surface. La forme directe `"mon-jeu": monJeu` reste acceptée : le générateur `scripts/nouveau-mini-jeu.mjs` l’écrit, et `sol` est alors dans le module lui-même. Détails : [docs/mini-jeux/](../../../../docs/mini-jeux/README.md).

## Ce que l’hôte fait pour vous

- **Télé** : le titre du jeu, dans un œil qui s’ouvre. Puis l’intro : le nom, la règle, l’équipe, et un cadre blanc de 760 × 427 px, grossi d’un tiers (`zoom: 1.34`, soit 1 018 × 573 px à l’écran), où s’affiche votre `Tele` pendant `intro`. Ensuite, le jeu a toute la zone sûre, 1728 × 972 px sur le canevas de 1920 × 1080, sans barre au-dessus ; `--bord-x` et `--bord-y` donnent ce qui manque pour toucher les bords de l’écran. À l’essai, « Entraînement » prend 96 px en haut, sauf pour les vues que `teleEntiere` désigne. Le fond vient de `sol` : n’en ajoutez pas. Le temps restant de la question est à afficher par votre `Tele`, avec un seul `Minuteur`.
- **Téléphone** : votre `Telephone` remplit tout l’écran, à la couleur du joueur. Il ne reste que le menu, en haut à droite : `BandeauTour`, en première ligne, lui garde sa place ; un élément à vous, sur cette ligne, laisse `var(--coin, 0px)` à droite. `Gabarit` met la consigne et le temps en haut, puis le jeu et l’action sur une feuille blanche.

## Règles à respecter

Les critères et la façon de les vérifier sont dans [les normes](../../../../docs/mini-jeux/normes.md) ; les règles de dessin, dans `DESIGN.md`. S’y ajoutent, propres au web :

- Pas de règle de jeu côté web : n’affichez que ce que la vue contient, ne calculez ni score ni classement.
- Une seule réponse envoyée : après l’envoi, `EcranCentre` variante `envoye` montre la réponse en géant, sous le pion du joueur qui saute. `useEnvoi` (`envoi.ts`) la montre tout de suite et rouvre la saisie si le message s’est perdu.
- À la télé, `Colline` met l’équipe debout en bas : qui a répondu se dresse avec une coche, puis chacun réagit à la réponse. Une liste « a répondu, réfléchit » ferait double emploi.
- Un écran dit une seule chose, en grand. Ce que le dessin ou l’autre écran montre déjà passe en `<span className="sr-only">`, au même endroit : les lecteurs d’écran et les tests le lisent encore.
- Les listes de joueurs se construisent avec les joueurs de la vue, pas avec `etat.joueurs` : un nouveau venu ne joue qu’au mini-jeu suivant.
- Un son, une vidéo ou une image venus d’Internet peuvent manquer : prévoyez le repli, dans un élément `data-repli`.
- Dans le dossier du jeu, seulement son dessin propre et ses styles : ses classes à lui, les jetons de `src/styles/tokens.css`, aucune classe `bp-…`.
- Pour voir le rendu sans serveur : `/dev/mini-jeu/<id>`, ou des scénarios dans `src/apercu/scenarios.ts` (page `/apercu`), en développement seulement.
