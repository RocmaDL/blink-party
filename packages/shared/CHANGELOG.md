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
- 2026-12-18 : `PSEUDO_MAX` passe à 12 caractères conformément à `DESIGN.md`.
- 2026-12-18 (back, 2) : ajouts uniquement, compatibles.
  - `PresetPartie = "fete" | "competition"` (exporté).
  - Message client `reglages` : `{ dureeMinutes?: DureeMinutes; preset?: PresetPartie }` (au moins un des deux ; Capitaine, lobby). Erreurs : `preset_invalide`, `duree_invalide`, `message_invalide`.
  - `EtatPublic.reglages.preset?: PresetPartie` (absent = « fete »). `competition` : rattrapage coupé et ordre de priorité tiré au sort.
  - `ActionJoueur` : `{ type: "jeter_objet"; objet: IdObjet }` (seulement Station ouverte pour soi, ou objet gratuit en attente ; sinon erreur `hors_phase`, erreur `objet_absent` si l’objet n’est pas en main).
  - `ActionJoueur` : `{ type: "choisir_objet_gratuit"; objet; jeter?: IdObjet }` (`jeter` : objet à jeter pour faire de la place) et `{ type: "refuser_objet_gratuit" }` (+3 pièces).
  - `ActionAttendue` « objet_gratuit » : `inventairePlein?: boolean`. Si vrai, `choisir_objet_gratuit` sans place est refusé (`inventaire_plein`) : jeter (via `jeter` ou `jeter_objet`) ou refuser. Sans réponse en 8 s : +3 pièces.
  - Message client `retour_lobby` (`{}`) : Capitaine, depuis le podium ; même effet que `rejouer` (lobby, mêmes joueurs et bots, réglages conservés, nouvel identifiant de partie).
  - « Compte juste » : types inchangés. Le pot est le nombre à deviner, il reste secret jusqu’à `resultats.bonNombre`.
