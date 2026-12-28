# Dictionnaire de « Ça va sauter »

- `mots.ts` et `lettres.ts` : produits par `python3 scripts/ca-va-sauter-mots.py`, à ne pas modifier à la main.
- `courants.ts` : écrit à la main pour ce jeu (bots, exemples). Après un ajout, relancer le script.

Source de `mots.ts` et `lettres.ts` : dictionnaire orthographique français « Classique » de Dicollecte (Olivier R. et
contributeurs), <https://grammalecte.net/>, fichiers `fr.dic` et `fr.aff` du paquet hunspell. Licence : Mozilla Public
License 2.0, <http://mozilla.org/MPL/2.0/>. Ces deux fichiers restent sous MPL 2.0. Modifications : affixes appliqués, noms
propres, sigles et mots de moins de 3 lettres écartés, accents et traits d’union retirés, liste compressée.
