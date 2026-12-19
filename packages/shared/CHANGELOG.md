# Journal de @blink/shared

Toute modification doit rester compatible avec le web et le serveur. Noter ici la date, ce qui change et pourquoi.

- 2026-12-19 (lot E, quitter) : ajout du message client `quitter` et du code de fermeture `CODE_FERMETURE_JOUEUR_PARTI` (4003), pour que le téléphone n’essaie pas de se reconnecter après un départ volontaire.
- 2026-12-19 (lot C, lobby téléphone) : ajout du message client `joueur:retirer` (Capitaine, lobby seulement) et du code de fermeture `CODE_FERMETURE_JOUEUR_RETIRE` pour signaler au téléphone qu’il doit attendre un clic avant de rejoindre à nouveau.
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
- 2026-12-18 (chantier B, tour par tour) : **changement NON compatible**, assumé sur la branche `refonte/plateau-godot`. Le web (`apps/web`, `packages/plateau3d`) ne passe plus le typecheck jusqu’à la phase 2.
  - `rythme.json` / `rythme.ts` : `RYTHME` et `dureeMs` (table de rythme, inchangée par ce chantier).
  - `Phase` : retirées `annonce`, `objets_de`, `revelation`, `route`, `deplacement`, `blink`, `resolution`, `station`. Ajoutées `ordre_passage`, `annonce_tour`, `tour_joueur`. Reste : `lobby`, `transition_mini_jeu`, `mini_jeu`, `recompenses`, `bonus_fin`, `podium`.
  - Nouveau type `EtapeTourJoueur` = `"annonce" | "choix" | "de" | "deplacement" | "route" | "blink" | "station" | "case" | "fin"`.
  - `EtatPublic` : ajout de `ordre: IdJoueur[]` (`[]` avant l’ordre de passage), `joueurActifId: IdJoueur | null`, `etape: EtapeTourJoueur | null`, `pasRestants: number | null`. `phaseFinA` = fin du délai d’une étape qui attend un joueur (choix 20 s, route 8 s, Blink 8 s, Station 8 s), sinon null. `station` n’est renseigné que pendant l’étape `station`.
  - `ActionAttendue` : retrait de `"objets_de"` ; ajout de `{ type: "de_ordre" }` (dé d’ordre, `lancer_de`) et `{ type: "mon_tour"; objetsUtilisables; deJaLance }` (étapes `choix` et `de` du joueur actif ; les autres joueurs reçoivent `attente`). `{ type: "cible" }` est inchangé (objet ciblé en attente de cible).
  - `ActionAttendue` « route » : `choix[].direction` est désormais la **prochaine case** choisie à l’embranchement (et non la case d’arrivée du déplacement) ; `chemin` donne la suite probable depuis ce choix ; `parDefaut` est une de ces prochaines cases. `ActionJoueur` `choisir_route.direction` suit la même règle.
  - `ActionJoueur` : retrait de `{ type: "pret" }` (plus de fenêtre commune). `lancer_de` sert aussi au dé d’ordre de passage. `acheter_blink`, `station_acheter`, `station_fermer`, `choisir_route`, `utiliser_objet` ne sont acceptés que du joueur actif, dans l’étape correspondante.
  - `MessagesClient` : ajout de `"tele:fini": { ids: string[] }` (rôle `tele` seulement ; ids des événements joués).
  - `Evenement` : ajout de `{ type: "ordre_passage"; valeurs; ordre }` (`ordre` vide tant qu’une égalité est à relancer), `{ type: "tour_joueur"; joueurId }`, `{ type: "pas"; joueurId; de; vers; restants }`. Les événements `de`, `pieces`, `blink_achete`, `blink_deplace`, `scene`… sont inchangés ; `deplacement` ne sert plus qu’aux déplacements forcés (Téléportation, Recul, échange de places).
  - `EtatPrive.deTire` : le dé du tour, visible du joueur actif après son lancer.
