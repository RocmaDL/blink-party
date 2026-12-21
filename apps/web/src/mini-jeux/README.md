# Ajouter un mini-jeu côté web

Un mini-jeu web, ce sont deux vues : une pour la Télé, une pour les téléphones. Le serveur décide de tout (règles, minuteurs, classement) ; le web affiche la dernière `vue` reçue et envoie des messages. « Compte juste » (`compte-juste/`) sert de modèle : copiez-le.

## Pas à pas

1. **Types partagés.** Le développeur du module serveur décrit la vue Télé, la vue téléphone et les messages dans `packages/shared/src/mini-jeux/<id>.ts` (voir `compte-juste.ts`). Importez-les depuis `@blink/shared`.
2. **Copier le dossier.** `cp -r compte-juste mon-jeu`, puis renommez `compteJuste` et adaptez `index.tsx`.
3. **Écrire les deux composants** (`Tele` et `Telephone`), exportés ensemble :

   ```ts
   export const monJeu: ModuleMiniJeu = { Tele, Telephone };
   ```

   - `Tele` reçoit `{ vue, etat, maintenant, envoyer }` ; `Telephone` reçoit en plus `prive` et `joueur`. `vue` est ce que le serveur a envoyé dans `miniJeu:vue` (de type `unknown` : lisez-la avec un garde de type, comme `lireVueTele` dans `compte-juste`).
   - `envoyer(message)` transmet `message` tel quel au module serveur (message client `miniJeu`). Sur la Télé, `envoyer` ne fait rien.
   - `maintenant()` donne l’heure du serveur : calculez les comptes à rebours avec `useCompteARebours(finA, maintenant)` ou `useFractionRestante` (`src/lib/horloge.ts`), jamais avec `Date.now()` seul.
4. **Déclarer dans le registre.** Dans `index.ts`, ajoutez une entrée à `MINI_JEUX`. La clé est l’identifiant du mini-jeu côté serveur (`miniJeu.id` de l’état public). Forme actuelle, qui passe par un manifeste de rendu (`rendu.tsx`) :

   ```ts
   "mon-jeu": modulePourManifeste(reactDiffere(() => import("./mon-jeu").then((m) => m.monJeu))),
   ```

   `reactDiffere` charge le module React en différé ; pour un rendu en iframe (HTML, canvas, Godot, protocole `blink-hote/1`), déclarez plutôt un rendu `{ type: "iframe", … }` par surface. La forme directe `"mon-jeu": monJeu` reste acceptée (le générateur `scripts/nouveau-mini-jeu.mjs` l’écrit). Détails : [docs/mini-jeux/](../../../../docs/mini-jeux/README.md).

## Ce que l’hôte fait pour vous

- **Télé** : l’annonce « Clin d’œil n° X » (transition), l’intro (nom, règle, cadre 16:9 où s’affiche votre `Tele` pendant `intro`), puis l’écran de jeu avec la barre du haut et le compte à rebours. Votre `Tele` occupe la zone sous la barre (1728 × 876 px sur le canevas 1920 × 1080).
- **Téléphone** : l’en-tête n’est pas affiché pendant un mini-jeu ; votre `Telephone` remplit l’écran. Le gabarit en trois bandes (`mj-gabarit`, `telephone.css`) donne règle et minuteur en haut, zone du jeu au milieu, action en bas (boutons de 64 px).

## Règles à respecter

- Texte Télé : 36 px au moins (44 px pour les consignes). Téléphone : cibles de 48 px au moins, action dans la moitié basse. Tout vient de `DESIGN.md`.
- Pas de règle de jeu côté web : n’affichez que ce que la vue contient, ne calculez ni score ni classement.
- Une seule réponse envoyée : après l’envoi, affichez « Réponse envoyée » et le pion du joueur.
- Mouvement : `transform` et `opacity` seulement, et rien sous `prefers-reduced-motion`.
- Pour voir le rendu sans serveur, ajoutez des scénarios dans `src/apercu/scenarios.ts` (page `/apercu`, développement seulement).
