# Bibliothèque de composants : instructions pour les agents

Tous les mini-jeux, la télé et le téléphone partagent ces composants. Un joueur ne doit pas sentir que deux mini-jeux
ont été écrits par deux personnes. Lire `REGISTRE.md` (généré) avant d’écrire le moindre élément d’interface.

## La règle, dans l’ordre

1. **Chercher.** `npm run composants -- --chercher <ce que tu veux>` depuis la racine, puis `REGISTRE.md`.
2. **Il existe : le prendre.** `import { Bouton } from "../../composants";`
3. **Il existe presque, et le manque servirait à d’autres jeux : l’améliorer ici.** Regarder d’abord qui l’utilise
   (`npm run composants -- --usages Bouton`). Une amélioration ne change rien chez eux : nouvelle prop facultative,
   valeur par défaut inchangée, aucune prop renommée ni retirée.
4. **Il existe, avec un autre aspect ou un autre usage : ajouter une variante nommée.** Une valeur de plus dans la prop
   `variante`, son usage dans `fiche.ts`, un exemple. Pas de `className` ni de `style` pour changer un aspect depuis un jeu.
5. **Rien ne convient : créer le composant ici.** `npm run composants -- --nouveau <nom-en-kebab>`.

Ce qui reste dans le dossier d’un jeu : le dessin propre à ce jeu (le pot de pièces, la carte du monde, l’égaliseur)
et sa mise en page. Un bouton, une liste de joueurs, un minuteur, un message, un cadre : jamais.

## Un composant

Un dossier `src/composants/<nom-en-kebab>/`, quatre fichiers :

| Fichier | Contenu |
| --- | --- |
| `<Nom>.tsx` | La fonction `<Nom>` et `interface Props<Nom>`, un commentaire `/** … */` par prop |
| `<nom>.css` | Les styles. Classe racine `bp-<nom>`, éléments `bp-<nom>__…`, variantes `bp-<nom>--…` |
| `fiche.ts` | Rôle, surfaces, usage de chaque variante, états, quand ne pas le prendre, mots-clés |
| `exemples.tsx` | Au moins un exemple par variante et par surface : le catalogue les montre, avec leur code |

- **Télé et téléphone.** Tailles du téléphone d’abord, puis la télé sous `.bp-tele .bp-<nom>`. Le composant s’adapte à
  l’endroit où il est posé, sans prop.
- **Jetons seulement** (`src/styles/tokens.css`). Couleur : un rôle (`--texte`, `--papier`, `--creux`, `--sol`, `--joueur`),
  jamais un pigment `--c-…`, qui est la couleur d’un dessin. Forme : un seul `--r-…`, jamais composé. Tranche `--ombre-…`,
  police `--police-…`. Une valeur manque : l’ajouter dans `tokens.css`, pas dans le composant.
- **Tailles** : texte de 36 px au moins sur la télé (`--tv-min`), cibles de 48 px au moins au téléphone.
- **Mouvement** : `transform`, `translate`, `scale`, `rotate` et `opacity`, arrêt sous `prefers-reduced-motion`. Les gestes
  partagés (ouvrir, fermer, sauter, cligner) sont dans `src/styles/mouvement.css` : les prendre avant d’écrire une `@keyframes`.
- **États** : repos, appui, désactivé, attente, erreur, quand ils ont un sens. La couleur ne porte jamais seule une
  information : une forme, un signe ou un mot avec elle.
- **Lecteurs d’écran** : un vrai `<button>`, `<label>`, `<ol>` ; un nom pour chaque icône seule.
- Aucun appel au serveur, aucune règle de jeu, aucun score calculé. Aucune nouvelle dépendance.

## Vitrine

Tout élément visible par les joueurs apparaît aussi dans `/dev/vitrine`, avec sa fiche (`DESIGN.md`, section 10). Un
composant y figure par son `fiche.ts`, rien de plus. Une icône (`DESSINS` d’`Icone`), un jeton ajouté à `tokens.css` ou
un fichier d’asset demande une entrée dans `src/dev/vitrine/fiches.ts` ; un nouvel écran, une modale ou une alerte, un scénario
`/apercu`. `src/dev/vitrine/vitrine.test.ts` le vérifie pour les fichiers, les jetons et les icônes.

## Avant de finir

```bash
npm run composants                    # régénère REGISTRE.md, registre.json, index.ts, index.css, blink.css
npm run test -w @blink/web            # garde-fous : le message dit quoi corriger
npm run typecheck -w @blink/web && npm run lint -w @blink/web
```

Puis regarder le composant sur `/dev/composants` (`npm run dev -w @blink/web`), télé et téléphone, chaque variante.

## Ne jamais

- Modifier un fichier généré : `REGISTRE.md`, `registre.json`, `index.ts`, `index.css`, `catalogue.generated.ts`,
  `jetons.json`, `public/mini-jeux/sdk/blink.css`.
- Copier un composant ou ses classes `bp-…` dans un mini-jeu : les tests échouent.
- Exempter une ligne (`biblio-ok: <raison>`, `design-ok: <raison>`) sans écrire la raison.
