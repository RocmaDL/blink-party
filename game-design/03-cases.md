# 03. Cases

Noms et couleurs sont **de travail** ; la direction artistique les remplacera. Chaque case est un module : un fichier qui déclare son nom, sa couleur, son effet et sa scène, enregistré dans le registre des cases sans toucher au moteur.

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
| Effet | Le joueur qui a assez de pièces achète d’office 1 Blink à son prix : le prix de base de la partie (20, 30 ou 40 pièces), plus une fois ce prix par Blink qu’il possède déjà (`02-economie.md`, « Prix du Blink »). L’achat se fait en traversant la case, en s’y arrêtant, ou avant de bouger si le joueur commence son tour dessus. Aucune question au téléphone, un seul Blink par tour (décision de Rocma, 22 décembre 2026). Sans assez de pièces, rien ne se passe. Un arrêt sur cette case ne donne pas les pièces de la case Bleue. |
| Texte télé | « {Pseudo} achète un Blink ! » |
| Scène | Scène de l’achat (5,2 s, `achat_blink`), puis nouvelle place du Blink (3 s, `blink_deplace`) |
| Particularité | Une seule case Blink à la fois ; c’est une case Bleue quand le Blink est ailleurs. **Premier Blink de la partie : P11** (décision du 21 décembre 2026). Après un achat, le Blink change de place **immédiatement**. Il ne se pose **jamais sur la case d’un joueur, ni à moins de 5 cases devant un joueur** (`blink.distance_min`), acheteur compris, et le compte passe aussi par les navettes, ouvertes ou non (décision de Rocma, 22 décembre 2026). Parmi les cases Bleues permises, il prend celle qui a la plus petite distance moyenne aux joueurs **qui ont le moins de Blinks** (`blink.reapparition`, `parmi` = 1, `bruit` = 0). |

### Station (la boutique)
| | |
| --- | --- |
| Couleur de travail | Vert |
| Déclencheur | **Passage** ou arrêt |
| Effet | Ouvre la Station : 9 objets proposés (`boutique.objets_proposes`), 2 exemplaires de chaque pour la manche, 3 achats au plus par passage (`cases.boutique_achats_max`) (`04-objets-et-boutique.md`). |
| Texte télé | « {Pseudo} entre à la Station. » |
| Scène | Fenêtre de 12 s au plus (`achat_max`), une seule par tour. Le pion d’un joueur qui ne fait que passer fait halte, puis finit ses pas (décision de Rocma, 22 décembre 2026). |
| Remarque | 6 cases sur 78 : une par quartier sur la boucle, deux sur la route extérieure. Un joueur qui ne peut rien acheter passe sans s’arrêter ; s’il finit son tour sur la case, il lit « Rien à ta portée pour l’instant. » |

### Chaos
| | |
| --- | --- |
| Couleur de travail | Violet |
| Déclencheur | Arrêt |
| Effet | Tirage d’un événement dans la liste ci-dessous. Poids favorables ×1,4 et défavorables ×0,6 pour les joueurs en rattrapage. |
| Texte télé | Phrase propre à l’événement |
| Scène | Bulle de 4 s ou scène de 6 à 12 s selon l’événement |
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
- La question dure 12 s (`attraction_max`). Sans réponse, rien n’est acheté ni volé.
- La télé montre les choix en même temps que le téléphone ; un choix impossible reste affiché, grisé, avec la raison.

| Attraction | Case | Ce qu’elle propose | Réglages |
| --- | --- | --- | --- |
| **La Serre** (Potager) | B1a | Une Graine à 5 pièces (`04-objets-et-boutique.md`). Plantée, elle devient une **Pousse** : tout autre joueur qui passe dessus ou s’y arrête verse 5 pièces à son propriétaire, ou ce qu’il a. | `objets.graine.prix`, `pousses.peage`, `pousses.par_joueur` = 2 |
| **La Lunette** (Observatoire) | B2c | Payer 10 pièces et choisir le quartier où le Blink part se poser. Seuls les quartiers où il a une place permise sont proposés ; la case est tirée au hasard dans le quartier. | `lunette.prix` |
| **La Pie** (Port) | B3c, type `vol_blink` | Voler 5 pièces à un joueur, gratuitement, ou un Blink, au prix du prochain Blink du voleur plus 10 pièces. | `pie.vol`, `pie.supplement_blink` |
| **La Cueillette** (Verger) | B4b | Un arbre de 6 pommes, dont une véreuse. Chaque bonne pomme met 3 pièces au panier ; la véreuse fait tout perdre. On s’arrête quand on veut. Après cinq bonnes pommes, ou si le temps est écoulé, le panier est gardé. | `cueillette.pommes`, `cueillette.par_pomme` |

**La Pie remplace la case Vol de Blink**, qui volait gratuitement au joueur de tête. Elle ne peut rien contre un joueur protégé (Bouclier, ou immunité de 2 tours après un vol de Blink), en veille, sans pièces ou sans Blink. Un voleur qui a déjà 4 Blinks ne peut pas en prendre un de plus. Le Bouclier arrête aussi le vol de pièces, sans être consommé. Le prix payé pour un Blink ne coule pas dans la Citerne.

**La Cueillette, en chiffres.** Le risque de tomber sur la véreuse monte à chaque pomme : 1 sur 6, puis 1 sur 5, 1 sur 4, 1 sur 3, 1 sur 2. En moyenne, continuer rapporte jusqu’à la troisième pomme ; ensuite, c’est de la gourmandise. Les bots s’arrêtent autour de là.

### La Citerne (C0, au centre de la Clairière)
| | |
| --- | --- |
| Déclencheur | Arrêt pile dessus |
| Effet | Le joueur prend toutes les pièces de la Citerne. Elle repart de 5. |
| Ce qui y coule | Case rouge, facture, tarte, grand arrosage, prix payés au Tournesol, à la Serre et à la Lunette. Un seul point du moteur : `ApiEffets.perdrePieces`. |
| Limites | 10 pièces au début de la partie, 40 au plus (`citerne`). Au-delà, les pièces sont perdues. |

### Le duel de dés (partout)
Un pion qui **finit son lancer sur une case occupée** défie l’occupant, après l’effet de la case. Chacun lance un dé depuis son téléphone. Le plus petit verse 5 pièces à l’autre (`duel.mise`), le double au Crépuscule, ou ce qu’il a. Égalité : rien. Pas de duel sur la place de départ, ni après une téléportation, un recul ou un échange de places (`01-boucle-de-tour.md`).

### Autres idées, non retenues pour le 31

| Case | Effet | Pourquoi pas pour le 31 |
| --- | --- | --- |
| Échange | Le joueur échange son nombre de pièces avec un joueur au hasard, plafonné à 8 | Déjà un événement Chaos |
| Duel pacifique | Mini-pari entre le joueur et un autre : pile ou face de pièces | Fait le 22 décembre : le duel de dés, ci-dessus |
| Case Départ | Un bonus de 2 pièces en passant | Pas de départ sur un anneau |

## Événements Chaos (14, poids sur 100)

Tirage pondéré. Les poids sont dans `simulation/reglages.json`.

| # | Nom de travail | Poids | Effet exact | Type | Texte télé | Scène |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Pluie de pièces | 12 | +5 pièces | Favorable | « Il pleut des pièces sur {Pseudo}. » | Bulle |
| 2 | Facture surprise | 8 | −5 pièces (jamais sous 0) | Défavorable | « Une facture tombe sur {Pseudo}. » | Bulle |
| 3 | Roulette à la tarte | 10 | 6 tartes face cachée sur le téléphone, 1 piégée. Le joueur en touche une. Tarte normale : +4 pièces. Tarte piégée : −6 pièces et la tarte atterrit sur son pion à la télé. | Favorable (espérance +2,3) | « {Pseudo} choisit une tarte… » | 10 s |
| 4 | Échange de pièces | 6 | Échange son nombre de pièces avec un joueur au hasard, la variation étant plafonnée à 8 pour chacun | Défavorable | « {Pseudo} et {Autre} échangent leurs bourses. » | 8 s |
| 5 | Tournée générale | 6 | Donne 1 pièce à jusqu’à 4 autres joueurs tirés au hasard (selon ses pièces) | Défavorable | « {Pseudo} offre sa tournée. » | Bulle |
| 6 | Téléportation | 8 | Le pion saute sur une case au hasard. L’arrivée n’active pas la case. | Favorable | « {Pseudo} disparaît… et réapparaît ailleurs. » | 5 s |
| 7 | Recul | 8 | Le pion recule de 3 cases sur la route principale. L’arrivée n’active pas la case. | Défavorable | « {Pseudo} recule de 3 cases. » | 4 s |
| 8 | Pot commun | 8 | Chaque autre joueur verse 1 pièce (ou ce qu’il a), le joueur empoche le pot | Favorable | « Tout le monde cotise pour {Pseudo}. » | 6 s |
| 9 | Cadeau mystère | 7 | Un objet gratuit au hasard ; inventaire plein : +3 pièces | Favorable | « {Pseudo} trouve un colis. » | 4 s |
| 10 | Taxe du premier | 7 | Le premier du classement donne 4 pièces au joueur. Si le joueur est lui-même premier, il gagne 2 pièces. | Favorable | « Le premier paie la taxe. » | 8 s |
| 11 | Aubaine du dernier | 6 | +8 pièces si le joueur est dernier du classement, +2 sinon | Favorable | « Les derniers sont les rois ! » | 5 s |
| 12 | Blink qui s’envole | 4 | Le Blink change de place, même sans achat (nouvel emplacement choisi comme après un achat) | Défavorable | « Le Blink s’envole ! » | 6 s |
| 13 | Danse des places | 6 | Le joueur échange sa position avec un joueur au hasard | Défavorable | « {Pseudo} et {Autre} changent de place. » | 8 s |
| 14 | Dette effacée | 4 | +3 pièces | Favorable | « Une dette est effacée. » | Bulle |

**Roulette russe du PRD.** La Roulette à la tarte (n° 3) en est la version drôle et non violente : même tension (une chance sur six de perdre), personne n’est éliminé, la tarte qui éclate est la blague. Probabilité d’un tirage de cet événement par passage sur Chaos : 10 %. Le risque est volontairement faible (perte de 6, gain de 4 dans 5 cas sur 6).

**Rattrapage.** Multiplicateurs ×1,4 sur les événements « Favorable » et ×0,6 sur les « Défavorable » pour les joueurs en rattrapage ; les poids sont ensuite renormalisés.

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
