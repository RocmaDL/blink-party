# Événements aléatoires du plateau (22/12/2026)

Demande de Rocma : « ce serait bien d’avoir des mécaniques d’événements en mode qui peuvent arriver de manière
aléatoire ». Cette page dit ce qui arrive, quand, et comment la télé, les téléphones et le serveur se le partagent.

## 1. La règle en une phrase

**Tous les deux tours, juste après « Tour 4 sur 8 » et avant le premier joueur, une nouvelle tombe sur le Potager : elle
change le tour qui commence.**

- Le moment est fixe, donc on l’attend. La nouvelle est tirée au sort, donc on ne la connaît pas.
- Un seul événement à la fois sur le plateau.
- Différence avec une case Chaos : le Chaos touche celui qui s’arrête dessus, l’événement touche la table.

## 2. Catalogue

`N` tours : la durée commence au tour de l’annonce.

| Événement (`id`) | Effet | Touche | Durée | Phrase à la télé | Ce que font les joueurs |
|---|---|---|---|---|---|
| **Panier garni** (`panier_garni`) | Un objet au hasard pour chacun ; inventaire plein : 3 pièces | tous | immédiat | « Chaque joueur reçoit un objet. » | Le jouer avant leur dé |
| **Grand départ** (`grand_depart`) | Les trois navettes sont ouvertes au lieu de deux | tous | 1 tour | « Les trois navettes sont à quai pendant ce tour. » | Prendre un raccourci d’habitude fermé |
| **Blink en promotion** (`blink_brade`) | Le Blink coûte 8 pièces de moins | tous | 1 tour | « Pendant ce tour, le Blink coûte 8 pièces de moins. » | Garder ses pièces, viser le Blink |
| **Jour de trêve** (`jour_bleu`) | Les cases rouges paient comme les bleues | tous | 1 tour | « Pendant ce tour, les cases rouges deviennent bleues : elles donnent 4 pièces. » | Prendre une route évitée d’habitude |
| **Floraison** (`floraison`) | +4 pièces à qui s’arrête dans le quartier fleuri | un quartier | 1 tour | « Pendant ce tour, s’arrêter au Port rapporte 4 pièces de plus. » | Choisir la route ou la navette qui y mène |
| **Colis perdu** (`colis_perdu`) | 8 pièces au premier qui passe sur la case | une case | 2 tours au plus | « Un colis attend au Verger : 8 pièces pour qui passe dessus en premier. » | Course |
| **Grand arrosage** (`grand_arrosage`) | Annoncé un tour avant. Au tour suivant, −5 pièces dans le quartier, +2 partout ailleurs | un quartier | annonce, puis effet | « Au prochain tour, l’eau monte au Port. Qui s’y trouve perd 5 pièces, les autres en gagnent 2. » | Sortir du quartier, ou y laisser un rival |
| **Vent dans le dos** (`vent_dans_le_dos`) | Un second dé pour le tiers des joueurs le moins bien classés | les derniers | 1 tour | « Léa et Tom lancent deux dés pendant ce tour. » | Aller plus loin que d’habitude |
| **La citrouille géante** (`citrouille_geante`) | Partager : 3 pièces. Tout prendre : 8 pièces si personne d’autre n’ose, sinon rien | tous | immédiat | « Partager : 3 pièces. Tout prendre : 8 pièces si personne d’autre n’ose. » | Choix secret au téléphone, 15 s |
| **Le Blink déménage** (`vote_blink`) | Vote : le Blink part dans un des autres quartiers | tous | immédiat | « Dans quel quartier part le Blink ? Votez sur vos téléphones. » | Vote secret au téléphone, 15 s |
| **Un dé pour tous** (`un_de_pour_tous`) | Un seul dé, lancé à l’annonce, vaut pour tout le monde | tous | 1 tour | « Un seul dé pour ce tour : tout le monde avance de 4 cases. » | Prévoir sa case, jouer un objet pour y échapper |

Écartés pendant la conception : don ou vol de Blink (la limite de quatre en huit tours), pièces retirées sans
contrepartie, tour sauté, brouillard ou objet volant (rien ne cache les cases), mini-jeu doublé (rien à montrer sur le
plateau pendant le tour).

## 3. Tirage et garde-fous

Réglages : bloc `evenements` de `reglages.json` (les deux copies, `apps/server/src/moteur` et `game-design/simulation`).

| Réglage | Valeur | Effet |
|---|---|---|
| `actif` | `true` | Tout couper d’un coup |
| `premier_tour` | 2 | Rien au premier tour |
| `tous_les` | 2 | Tours 2, 4, 6… |
| `dernier_tour` | `false` | Rien au dernier tour : pas de coup de théâtre sans réponse possible |
| `choix_max_s` | 15 | Délai de réponse au téléphone |
| `blinks_max_pour_aide` | 3 | Dès qu’un joueur a 3 Blinks, plus d’événement qui facilite l’achat (`blink_brade`, `vote_blink`) |
| `liste.<id>.actif` | selon l’événement | **Chaque événement se coupe seul** |
| `liste.<id>.poids` | 6 à 12 | Fréquence relative |
| `liste.<id>.…` | montants | Pièces, remise, taille du groupe aidé |

- Tirage pondéré avec l’aléa du moteur (`p.rng`, sérialisé) : une reprise redonne le même événement.
- Jamais deux fois le même dans une partie tant qu’il en reste un autre.
- Un événement impossible n’est pas tiré : pas de coup de pouce si personne n’est distancé, pas de coup de pouce en
  préréglage « Compétition », pas de colis hors de portée de tous.
- Le Grand arrosage ne vise qu’un quartier dont chacun peut encore sortir : si un pion ne peut finir son tour que dans
  ce quartier, avec n’importe quel dé, un autre quartier est choisi.
- Floraison choisit un quartier que la moitié des joueurs au moins peut atteindre pendant le tour.
- Le colis tombe à trois cases au moins de tout pion, jamais sur la case du Blink.
- Le vote ne propose que des places permises au Blink : ni sur un joueur, ni à moins de 5 cases devant un joueur. Un quartier
  sans place permise n’est pas proposé ; s’il en reste moins de deux, l’événement n’est pas tiré.
- Une perte s’arrête à 0 pièce ; aucun événement ne donne ni ne prend de Blink.

## 4. Déroulé côté serveur

Tout se passe dans la phase `annonce_tour` : aucune phase nouvelle, donc rien à apprendre aux écrans qui aiguillent sur
la phase. Fichiers : `apps/server/src/evenements/` (un module par événement, un registre) et
`apps/server/src/moteur/evenements-moteur.ts` (tirage, étapes, effets lus par le reste du moteur).

1. Annonce du tour (inchangée), attente de la télé.
2. Si un danger a été annoncé au tour précédent, il frappe (`scene`, temps `effet`).
3. Si le tour est un tour d’événement : tirage, `scene` temps `annonce`, effets immédiats, attente de la télé.
4. Si l’événement demande un choix : étape `choix`, minuteur de 15 s, fin dès que tous ont répondu ; puis `scene` temps
   `resultat` et effets.
5. Premier joueur du tour.

**Absents et bots.** Un joueur déconnecté n’est pas attendu : son choix est celui par défaut (partager, ou abstention).
Un joueur qui revient avant la fin peut répondre. Un bot répond seul. Un joueur qui quitte devient un bot, qui répond.

**Reprise.** Le point de reprise reste l’entrée de la phase : après un redémarrage, l’annonce du tour recommence, le même
événement est tiré et le choix est reposé. Un effet qui dure est dans l’état sauvegardé, il survit donc au redémarrage
pendant le tour d’un joueur.

## 5. Protocole (ajouts seulement)

- `EtatPublic.evenement?: EvenementPublic | null` : l’événement en cours ou annoncé, tant qu’il compte.
- `ActionAttendue` : `{ type: "evenement"; evenement; titre; consigne; options }`.
- `ActionJoueur` : `{ type: "repondre_evenement"; option }`.
- `Evenement` : le type `scene` existant, `nom: "evenement"`, avec `donnees: DonneesSceneEvenement`. Une télé qui ne
  connaît pas ce nom ne montre rien et acquitte comme avant.

## 6. À la télé

Trois temps, dans `scripts/scenes_speciales/scene_evenement.gd` :

1. **Annonce** : la caméra va là où ça se passe, le titre de scène donne le nom et la phrase, l’effet apparaît au sol.
2. **Pendant le tour** : une marque reste posée sur le plateau (`scene_evenement_marques.gd`), refaite depuis l’état
   public. Elle est plate ou plus basse qu’un pion, et ne couvre jamais le symbole d’une case.
3. **Fin** : la marque se retire au tour suivant.

| Événement | Marque pendant le tour |
|---|---|
| Grand départ | Les trois vaisseaux à quai (déjà géré par les navettes) |
| Blink en promotion | « −8 » et une pièce au pied du Blink |
| Jour de trêve | Les cases rouges deviennent bleues et affichent « +4 » |
| Floraison | Anneau argent et fleurs roses derrière chaque case du quartier |
| Colis perdu | Le colis posé derrière la case, anneau argent |
| Grand arrosage | Anneau saumon qui bat autour de chaque case du quartier annoncé |
| Vent dans le dos | Deux petits dés au pied des pions concernés |
| Un dé pour tous | Le dé, sur la bonne face, au pied du pion qui joue |
| La citrouille géante | La citrouille pousse sur la planète, au centre de la boucle, loin des cases |
| Le Blink déménage | Anneau jaune et nom du quartier devant les deux ou trois places proposées |

Un seul code de couleurs : argent, des pièces à prendre ; saumon, un danger ; jaune, une place possible du Blink.
L’annonce dure 7 à 8 s : sous 7 s, la caméra n’a pas le temps de montrer les lieux.
Le texte qui dit « Samir va lancer le dé. » rappelle l’événement en cours à chaque joueur concerné.

## 7. Aux téléphones

Un seul écran, commun aux deux événements à choix ; il se remplit avec `actionAttendue`.

- Titre (`h1`) : `titre` (« La citrouille géante »).
- Une phrase : `consigne` (« Personne ne voit ton choix avant la fin. »).
- Un bouton pleine largeur par option, l’un sous l’autre, 72 px de haut au moins : `libelle` en gras, `detail` dessous
  (« Partager » / « 3 pièces, à coup sûr »). Aucune option n’est présélectionnée ni mise en avant.
- Compte à rebours : `etat.phaseFinA`, comme pour une route.
- Au toucher : envoi de `{ type: "repondre_evenement", option: id }`, une réponse et une seule. L’action redevient
  `attente` ; tant que `etat.evenement.etape === "choix"`, afficher « Regarde la télé » et une coche ; « 5 réponses sur 8 » ne se lit qu’au lecteur d’écran
  (`etat.evenement.repondu.length`, `etat.evenement.attendus`).
- Pendant le tour, si `etat.evenement` existe et que son étape n’est pas `choix` : une ligne sous le titre des écrans
  « À toi » et « Au tour de… », avec `etat.evenement.rappel` (« Floraison : +4 pièces au Port »).

## 8. Modèles 3D qui aideraient

Tout fonctionne avec les modèles présents, dont le colis (`paquet.glb`). Deux ajouts facultatifs :

1. **Fleur de Saturne** : une tige, cinq pétales, un cœur argent, 0,5 m. Remplace les fleurs dessinées par le code.
2. **Citrouille géante entamée** : une part découpée. Utile seulement au résultat du choix.

## 9. Mesures

Simulation du 22 décembre 2026, 1 500 parties par ligne, les mêmes parties jouées sans puis avec événements :
`python3 -I game-design/simulation/simuler.py 1500`. Tous les tableaux sont dans `game-design/02-economie.md`.

| Partie | Joueurs | Événements | Blinks par joueur | Pièces gagnées par joueur | Plus de 4 Blinks | Le plus fort aux mini-jeux gagne | Vainqueur différent | Un seul dé relancé | Blinks filants |
|---|---|---|---|---|---|---|---|---|---|
| 8 tours | 3 | 3 | 0,84 → 0,83 | 96 → 100 | 0 % → 0 % | 52 % → 51 % | 31 % | 29 % | 38 % |
| 8 tours | 4 | 3 | 0,75 → 0,74 | 97 → 100 | 0 % → 0 % | 45 % → 41 % | 43 % | 37 % | 51 % |
| 8 tours | 6 | 3 | 0,59 → 0,59 | 97 → 99 | 0 % → 0 % | 33 % → 35 % | 53 % | 45 % | 66 % |
| 8 tours | 8 | 3 | 0,50 → 0,49 | 99 → 101 | 0 % → 0 % | 29 % → 27 % | 56 % | 46 % | 72 % |

- La limite de quatre Blinks en huit tours tient : 0 % des parties au-dessus.
- « Vainqueur différent » ne mesure pas une injustice. Relancer un seul dé au tour 2 change déjà le vainqueur dans 29 à
  46 % de ces parties, parce que tout le hasard qui suit se décale. L’effet propre des événements est l’écart avec ce
  repère : 2 à 10 points, davantage quand la table est grande.
- Seul au tour 4, à six joueurs, un événement change le vainqueur de 3 % (Grand départ) à 61 % (Panier garni) des
  parties. Les trois plus forts, Panier garni, Un dé pour tous et Le Blink déménage, sont ceux qui décalent le plus de
  tirages ensuite.

**Durée**, dans le vrai moteur joué par des bots (60 minutes, 20 parties par effectif) : l’annonce du tour passe de 13 s à
21 à 23 s quand un événement tombe ; en moyenne sur la partie, un tour de plateau s’allonge de 4 à 7 s. Les bots
répondent tout de suite : à la citrouille et au vote, de vrais joueurs peuvent ajouter jusqu’à 15 s.

**Contrôle dans le vrai moteur** (bots, 8 tours, 200 parties par effectif, sans puis avec événements, 1 600 en tout) :
aucune partie au-dessus de quatre Blinks, aucune bourse sous 0.
