# Registre des cases

Une case = un fichier qui exporte un `ModuleCase` (voir `contrat.ts`) : type, nom, déclencheur, poids, `resoudre`.

1. Créer `ma-case.ts` dans ce dossier (modèle : `bleue.ts`).
2. L’importer dans `index.ts` et l’ajouter à la liste `MODULES`.
3. Utiliser son identifiant comme `type` d’une case du plateau (`TYPES_CASE` de `@blink/shared`).

Le module décrit ses effets via l’API (`gagnerPieces`, `scene`…) ; il ne touche pas au moteur.
Les 14 événements Chaos sont dans `chaos/` : même principe (un fichier, `chaos/index.ts`, et une entrée dans `reglages.json`).
