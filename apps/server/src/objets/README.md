# Registre des objets

Un objet = un fichier qui exporte un `ModuleObjet` (voir `contrat.ts`) : couche (1 protection, 2 ciblage, 3 déplacement), cible, `appliquer`, `effet`.

1. Ajouter l’identifiant dans `OBJETS` de `@blink/shared` (compatible, à noter dans `CHANGELOG.md`).
2. Créer le fichier (modèle : `ancre.ts`), l’importer dans `index.ts`, l’ajouter à `MODULES`.
3. Ajouter son entrée (`prix`, `actif`) dans `src/moteur/reglages.json`, et dans `objets_gratuits` s’il peut être offert.

Le moteur gère l’ordre des couches, le Bouclier, la limite de 2 objets et la révélation.
