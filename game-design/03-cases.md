# 03. Cases

Noms et couleurs sont **de travail** ; la direction artistique les remplacera. Chaque case est un module : un fichier qui déclare son nom, sa couleur, son effet et sa scène, enregistré dans le registre des cases sans toucher au moteur.

Règles revues le 28 décembre 2026 (`docs/superpowers/specs/2026-12-28-retours-soiree.md`). Les cases s’ouvrent peu à peu : une case encore fermée se montre et se joue comme une case +2 (`packages/shared/src/evolution.ts`).

## Gabarit d’un module de case

```ts
// Gabarit du module de case (esquisse, pas le code du projet)
export interface ModuleCase {
  id: string;                 // identifiant stable, ex. "bleue"
  nomAffiche: string;         // texte télé et téléphone (traduisible)
  couleurTravail: string;     // couleur de travail, remplacée par la DA
  declencheur: "arret" | "passage"; // "passage" : le Blink et la Station
  poids: "petit" | "gros";    // petit = bulle du récap, gros = scène propre
  dureeSceneSecondes: number; // 0 pour une bulle
  texteTele: (ctx: ContexteCase) => string;  // une phrase
  resoudre: (ctx: ContexteCase) => EffetsCase; // effets sur l’état, appliqués par le moteur
}
```

Le module **décrit** des effets ; le moteur les applique, dans l’ordre de priorité défini dans `01-boucle-de-tour.md`.

## Les 5 cases du PRD

Les nombres de cases ci-dessous sont ceux du Potager de Saturne (78 cases et la place de départ, `05b-plateau-potager-saturne.md`). Les valeurs viennent de `apps/server/src/moteur/reglages.json` et des modules de `apps/server/src/cases/`.

### Bleue
| | |
| --- | --- |
| Couleur de travail | Bleu |
| Déclencheur | Arrêt |
| Effet | +4 pièces (`cases.bleue`) |
| Texte télé | « {Pseudo} ramasse 4 pièces. » |
| Scène | Bulle courte, aucune scène propre |
| Remarque | 36 cases sur 78. Au Crépuscule, +8. Le Blink peut se poser sur n’importe laquelle. |

### Rouge
| | |
| --- | --- |
| Couleur de travail | Rouge |
| Déclencheur | Arrêt |
| Effet | −2 pièces (`cases.rouge`), sans descendre sous 0 |
| Texte télé | « {Pseudo} perd 2 pièces. » |
| Scène | Bulle courte |
| Remarque | 14 cases sur 78. Au Crépuscule, −4. Les pièces perdues coulent dans la Citerne. L’objet Assurance n’est pas dans les 9 objets du 31. |

### Blink
| | |
| --- | --- |
| Couleur de travail | Jaune |
| Déclencheur | **Passage** ou arrêt |
| Effet | Le joueur qui a assez de pièces choisit d’acheter 1 Blink ou de le laisser, au prix du moment : 20, 30 puis 40 pièces, le même pour toute la table (`02-economie.md`, « Prix du Blink »). La question vient en traversant la case, en s’y arrêtant, ou avant de bouger si le joueur commence son tour dessus. Un seul Blink par tour. Sans assez de pièces, aucune question. Un bot achète, un absent n’achète pas. Un arrêt sur cette case ne donne pas les pièces de la case Bleue. |
| Texte télé | « {Pseudo} achète un Blink ! » |
| Scène | Scène de l’achat (5,2 s, `achat_blink`), puis nouvelle place du Blink (3 s, `blink_deplace`) |
| Particularité | Une seule case Blink à la fois ; c’est une case Bleue quand le Blink est ailleurs. **Premier Blink de la partie : P11** (décision du 21 décembre 2026). Après un achat, le Blink change de place **immédiatement**. Il ne se pose **jamais sur la case d’un joueur, ni à moins de 5 cases devant un joueur** (`blink.distance_min`), acheteur compris, et le compte passe aussi par les navettes, ouvertes ou non (décision de Rocma, 22 décembre 2026). Parmi les cases Bleues permises, il prend celle qui a la plus petite distance moyenne aux joueurs **qui ont le moins de Blinks** (`blink.reapparition`, `parmi` = 1, `bruit` = 0). |

### Station (la boutique)
| | |
| --- | --- |
| Couleur de travail | Vert |
| Déclencheur | **Passage** ou arrêt |
| Effet | Ouvre la Station : 3 objets en vente à l’ouverture de la boutique, 6 quand le Chaos arrive, les 9 à la fin, 2 exemplaires de chaque pour la manche, 3 achats au plus par passage (`cases.boutique_achats_max`) (`04-objets-et-boutique.md`). |
| Texte télé | « {Pseudo} entre à la Station. » |
| Scène | Le téléphone demande d’abord « Entrer » ou « Passer » ; passer ne montre rien à la télé. Fenêtre sans limite de temps, une seule par tour. Le pion fait halte, puis finit ses pas. |
| Remarque | 6 cases sur 78 : une par quartier sur la boucle, deux sur la route extérieure. Un joueur qui ne peut rien acheter passe sans s’arrêter ; s’il finit son tour sur la case, il lit « Rien à ta portée pour l’instant. » |

### Chaos
| | |
| --- | --- |
| Couleur de travail | Rouge, avec une tête de mort : on doit la craindre |
| Déclencheur | Arrêt |
| Effet | Tirage d’un événement dans la liste ci-dessous, jamais deux mauvais de suite pour le même joueur. On ne peut pas la refuser. Poids favorables ×1,4 et défavorables ×0,6 pour les joueurs en rattrapage. |
| Texte télé | Phrase propre à l’événement |
| Case | Pile ou face : moitié tête de mort à dents de scie, moitié trèfle à quatre feuilles. Le sort peut être bon ou mauvais |
| Scène | 7 s (`chaos`) : une médaille à deux faces, crâne et trèfle, tourne avec la roulette des sorts puis montre le camp tiré. Rien n’annonce un malheur avant le verdict ; la voix dit « Case Chaos. Bonne chance. » |
| Remarque | 11 cases sur 78. |

## Cases additionnelles proposées

### Cadeau (6 cases sur 78)
| | |
| --- | --- |
| Couleur de travail | Orange |
| Effet | Le joueur reçoit un objet tiré au hasard parmi les objets gratuits. Inventaire plein : +3 pièces (`cases.cadeau_pieces_si_plein`). |
| Texte télé | « {Pseudo} ouvre un cadeau : {objet}. » (le nom de l’objet n’est pas montré à la télé, voir ci-dessous) |
| Scène | Bulle courte |
| Intérêt | Source d’objets qui ne passe ni par la boutique ni par le mini-jeu. La télé montre « un objet » et pas lequel : l’inventaire reste privé, comme le PRD. |

## Les attractions du 22 décembre 2026

Demande de Rocma, après une partie où des joueurs ont trouvé le plateau « trop simple ». Une attraction par quartier, toujours à l’écart de la boucle. Réglages : clé `attractions` de `reglages.json`. Code : `apps/server/src/attractions/`, un fichier par attraction.

Règles communes à la Serre, la Lunette, la Pie et la Cueillette :

- Le pion fait halte **en passant ou en s’arrêtant**, comme à la Station, puis finit ses pas. Une fois par tour devant chacune.
- Il ne s’arrête que si le joueur peut y faire quelque chose. Un joueur absent ne fait jamais halte.
- Le téléphone demande d’abord « Entrer » ou « Passer », sans limite de temps. Passer ne coûte ni animation ni caméra.
- La télé montre les choix en même temps que le téléphone ; un choix impossible reste affiché, grisé, avec la raison.

| Attraction | Case | Ce qu’elle propose | Réglages |
| --- | --- | --- | --- |
| **La Serre** (Potager) | B1a | Une Graine à 5 pièces (`04-objets-et-boutique.md`). Plantée, elle devient une **Pousse** : tout autre joueur qui passe dessus ou s’y arrête verse un péage à son propriétaire, ou ce qu’il a. Elle grandit à chaque tour de table : semis (3 pièces), pousse (5), citrouille (8). Deux Pousses par joueur, une seule dès 5 joueurs ; en planter une de plus fait faner la plus ancienne. Sur l’ancien plateau de 78 cases, elle ne grandit pas : 5 pièces, deux par joueur. | `objets.graine.prix`, `pousses.stades`, `pousses.par_joueur` = 2, `pousses.par_joueur_des_5` = 1, `pousses.peage` = 5 (ancien plateau) |
| **La Lunette** (Observatoire) | B2c | Payer 10 pièces et choisir le quartier où le Blink part se poser. Seuls les quartiers où il a une place permise sont proposés ; la case est tirée au hasard dans le quartier. | `lunette.prix` |
| **La Pie** (Port) | B3c, type `vol_blink` | Voler 5 pièces à un joueur, gratuitement, ou un Blink, au prix du prochain Blink du voleur plus 10 pièces. | `pie.vol`, `pie.supplement_blink` |
| **La Cueillette** (Verger) | B4b | Un arbre de 6 pommes, dont une véreuse. Chaque bonne pomme met 3 pièces au panier ; la véreuse fait tout perdre. On s’arrête quand on veut. Après cinq bonnes pommes, le panier est gardé. | `cueillette.pommes`, `cueillette.par_pomme` |

**La Pie remplace la case Vol de Blink**, qui volait gratuitement au joueur de tête. Elle ne peut rien contre un joueur protégé (Bouclier, ou immunité de 2 tours après un vol de Blink), en veille, sans pièces ou sans Blink. Un voleur qui a déjà 4 Blinks ne peut pas en prendre un de plus. Le Bouclier arrête aussi le vol de pièces, sans être consommé. Le prix payé pour un Blink ne coule pas dans la Citerne.

**La Cueillette, en chiffres.** Le risque de tomber sur la véreuse monte à chaque pomme : 1 sur 6, puis 1 sur 5, 1 sur 4, 1 sur 3, 1 sur 2. En moyenne, continuer rapporte jusqu’à la troisième pomme ; ensuite, c’est de la gourmandise. Les bots s’arrêtent autour de là.

### La Citerne (C0, au centre de la Clairière)
| | |
| --- | --- |
| Déclencheur | Arrêt pile dessus |
| Effet | Le joueur prend toutes les pièces de la Citerne. Elle repart de 5. |
| Ce qui y coule | Case rouge, pièces perdues au Chaos, grand arrosage, paris perdus, prix payés au Tournesol, à la Serre et à la Lunette. Un seul point du moteur : `ApiEffets.perdrePieces`. |
| Limites | 10 pièces au début de la partie, 40 au plus (`citerne`). Au-delà, les pièces sont perdues. |

### Le duel de dés (partout)
Une fois les attractions ouvertes, un pion qui **finit son lancer sur une case occupée** défie l’occupant, après l’effet de la case. Chacun lance un dé depuis son téléphone. Le plus petit verse 5 pièces à l’autre (`duel.mise`), le double au Crépuscule, ou ce qu’il a. Égalité : rien. Pas de duel sur la place de départ, ni après une téléportation, un recul ou un échange de places (`01-boucle-de-tour.md`).

### Autres idées, non retenues pour le 31

| Case | Effet | Pourquoi pas pour le 31 |
| --- | --- | --- |
| Échange | Le joueur échange son nombre de pièces avec un joueur au hasard, plafonné à 8 | Déjà un événement Chaos |
| Duel pacifique | Mini-pari entre le joueur et un autre : pile ou face de pièces | Fait le 22 décembre : le duel de dés, ci-dessus |
| Case Départ | Un bonus de 2 pièces en passant | Pas de départ sur un anneau |

## Événements Chaos (18, poids sur 100)

Liste du 28 décembre 2026 : Rocma voulait une case que l’on craint. 70 de poids pour les mauvais, 30 pour les bons. Un événement sans effet possible n’est pas tiré, et un mauvais tirage est toujours suivi d’un bon pour le même joueur : à la table, on voit donc 60 % de mauvais (200 parties simulées). Poids et montants : clé `chaos` de `reglages.json` ; code : `apps/server/src/cases/chaos/`, un fichier par événement.

| Événement | Clé | Poids | Type | Effet |
| --- | --- | ---: | --- | --- |
| Braquage | `braquage` | 10 | Mauvais | Perd la moitié de ses pièces, 25 au plus. Elles filent dans la Citerne. |
| Retour au départ | `retour_depart` | 6 | Mauvais | Retourne à la case départ. |
| Blink perdu | `blink_perdu` | 1 | Mauvais | Perd un Blink. Seulement s’il en a un, jamais au dernier du classement. |
| La grande purge | `purge` | 7 | Mauvais | Tous les objets de toute la table disparaissent. |
| Impôt surprise | `impot` | 10 | Mauvais | Toute la table perd un quart de ses pièces, vers la Citerne. |
| Troc total | `troc_total` | 6 | Mauvais | Échange toutes ses pièces avec un joueur au hasard. |
| Bombe | `bombe` | 10 | Mauvais | Le joueur et ceux qui sont à 5 cases ou moins perdent 10 pièces. |
| Boulet | `boulet` | 7 | Mauvais | Son prochain dé est divisé par deux. |
| Prison | `prison` | 5 | Mauvais | Passe son prochain tour. |
| Marche arrière | `recul` | 5 | Mauvais | Recule de 10 cases. |
| Blink qui s’envole | `blink_senvole` | 3 | Mauvais | Le Blink se pose ailleurs. |
| Jackpot | `jackpot` | 7 | Bon | +25 pièces. |
| Robin des bois | `robin` | 6 | Bon | Prend 12 pièces au premier du classement. |
| Un tour de plus | `rejoue` | 4 | Bon | Rejoue tout de suite, une seule fois d’affilée. |
| Blink gratuit | `blink_cadeau` | 1 | Bon | Un Blink offert. Jamais au premier du classement. |
| Pluie de pièces | `pluie` | 6 | Bon | +10 pièces pour toute la table. |
| Droit au Blink | `teleport_blink` | 3 | Bon | Réapparaît 3 cases avant le Blink. |
| Colis mystère | `cadeau_mystere` | 3 | Bon | Un objet au hasard ; +10 pièces si le sac est plein. |

Les anciens événements trop doux (Facture surprise, Roulette à la tarte, Tournée générale, Téléportation, Pot commun, Taxe du premier, Aubaine du dernier, Danse des places, Dette effacée) ont disparu.

**Rattrapage.** Multiplicateurs ×1,4 sur les bons événements et ×0,6 sur les mauvais pour les joueurs en rattrapage ; les poids sont ensuite renormalisés.

## Récapitulatif du Potager de Saturne

Compte fait sur `packages/shared/src/plateaux/potager-saturne.json`.

| Type | Cases | Part |
| --- | --- | --- |
| Bleue | 36 | 46,2 % |
| Rouge | 14 | 17,9 % |
| Chaos | 11 | 14,1 % |
| Station (boutique) | 6 | 7,7 % |
| Cadeau | 6 | 7,7 % |
| Serre, Lunette, Pie, Cueillette, Citerne | 5 | 6,4 % |
| Total | 78 | |

La place de départ (D0) n’est pas comptée : elle n’a aucun effet et personne n’y revient.

Les emplacements du Blink n’ont pas de type propre : ce sont les 36 cases Bleues, dont une porte le Blink à chaque instant.

Avant le 22 décembre 2026, le plateau comptait 11 Stations, dont cinq presque à la suite au Port. Rocma a demandé d’en retirer.
