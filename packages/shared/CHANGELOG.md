# Journal de @blink/shared

Toute modification doit rester compatible avec le web et le serveur. Noter ici la date, ce qui change et pourquoi.

- 2026-12-18 : version initiale (constantes, plateau Anneau et navettes, protocole temps réel).
- 2026-12-18 (back) : ajouts uniquement, aucun type existant n’est modifié ni retiré.
  - `mini-jeux/compte-juste.ts` : `ID_COMPTE_JUSTE`, `MessageCompteJuste`, `VueTeleCompteJuste`, `VueTelephoneCompteJuste`, bornes de saisie (exportés par l’index).
  - `ActionJoueur` : `{ type: "pret" }` (ferme la phase objets et dé plus tôt) et `{ type: "choisir_objet_gratuit"; objet }` (objet gratuit du gagnant du mini-jeu).
  - `ActionAttendue` : `{ type: "objet_gratuit"; propositions }`.
  - `ActionAttendue` « route » : chaque choix porte un `chemin?: IdCase[]` facultatif ; `direction` = case d’arrivée de la route (une route = une suite complète de cases, pas une seule direction).
  - `EtatPublic` : `pieges?: PiegePublic[]` et `station?: StationPublic | null` (offre commune de la Station, visible sur la Télé), types `PiegePublic` et `StationPublic`.
  - `ResultatFinal.blinksFilants[].top?` : les 3 premiers de la statistique.
