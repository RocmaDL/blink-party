# 03. Cases

Noms et couleurs sont **de travail** ; la direction artistique les remplacera. Chaque case est un module : un fichier qui déclare son nom, sa couleur, son effet et sa scène, enregistré dans le registre des cases sans toucher au moteur.

## Gabarit d’un module de case

```ts
// Gabarit du module de case (esquisse, pas le code du projet)
export interface ModuleCase {
  id: string;                 // identifiant stable, ex. "bleue"
  nomAffiche: string;         // texte télé et téléphone (traduisible)
  couleurTravail: string;     // couleur de travail, remplacée par la DA
  declencheur: "arret" | "passage"; // le Blink est le seul "passage"
  poids: "petit" | "gros";    // petit = bulle du récap, gros = scène propre
  dureeSceneSecondes: number; // 0 pour une bulle
  texteTele: (ctx: ContexteCase) => string;  // une phrase
  resoudre: (ctx: ContexteCase) => EffetsCase; // effets sur l’état, appliqués par le moteur
}
```

Le module **décrit** des effets ; le moteur les applique, dans l’ordre de priorité défini dans `01-boucle-de-tour.md`.

## Les 5 cases du PRD

Les nombres de cases ci-dessous sont ceux du Potager de Saturne (64 cases, `05b-plateau-potager-saturne.md`). Les valeurs viennent de `apps/server/src/moteur/reglages.json` et des modules de `apps/server/src/cases/`.

### Bleue
| | |
| --- | --- |
| Couleur de travail | Bleu |
| Déclencheur | Arrêt |
| Effet | +4 pièces (`cases.bleue`) |
| Texte télé | « {Pseudo} ramasse 4 pièces. » |
| Scène | Bulle courte, aucune scène propre |
| Remarque | 28 cases sur 64, dont les 8 emplacements possibles du Blink (voir `05b-plateau-potager-saturne.md`). |

### Rouge
| | |
| --- | --- |
| Couleur de travail | Rouge |
| Déclencheur | Arrêt |
| Effet | −2 pièces (`cases.rouge`), sans descendre sous 0 |
| Texte télé | « {Pseudo} perd 2 pièces. » |
| Scène | Bulle courte |
| Remarque | 11 cases sur 64. L’objet Assurance n’est pas dans les 9 objets du 31. |

### Blink
| | |
| --- | --- |
| Couleur de travail | Jaune |
| Déclencheur | **Passage** ou arrêt |
| Effet | Le joueur peut acheter 1 Blink à 20 pièces (prix fixe, `prix_blink`). Proposé en traversant la case ou en s’y arrêtant, ou avant de bouger si le joueur commence son tour dessus ; une seule proposition par tour et par joueur ; réponse en 8 s (`achat_max`), le silence vaut refus. |
| Texte télé | « {Pseudo} achète un Blink ! » |
| Scène | Annonce de l’achat, puis déplacement du Blink |
| Particularité | Une seule case Blink à la fois. Elle occupe un des 8 emplacements du plateau (P01, P02, P11, P12, P21, P22, P31, P32 ; case Bleue quand le Blink est ailleurs). **Premier Blink de la partie : P11** (décision du 21 décembre 2026 ; auparavant tiré au hasard parmi les emplacements). Après un achat, le Blink change de place **immédiatement**, sur l’emplacement qui minimise la distance moyenne aux autres joueurs (`blink.reapparition`, `parmi` = 1, `bruit` = 0). |

### Station (la boutique)
| | |
| --- | --- |
| Couleur de travail | Vert |
| Déclencheur | Arrêt |
| Effet | Ouvre la Station : 9 objets proposés (`boutique.objets_proposes`), 2 exemplaires de chaque pour la manche, 3 achats au plus par passage (`cases.boutique_achats_max`) (`04-objets-et-boutique.md`). |
| Texte télé | « {Pseudo} entre à la Station. » |
| Scène | Fenêtre de 8 s (`achat_max`) réservée au joueur arrêté sur la case |
| Remarque | 13 cases sur 64. Un joueur qui n’a rien à sa portée (par exemple à 0 pièce) ne voit pas la fenêtre : « Rien à ta portée pour l’instant. » |

### Chaos
| | |
| --- | --- |
| Couleur de travail | Violet |
| Déclencheur | Arrêt |
| Effet | Tirage d’un événement dans la liste ci-dessous. Poids favorables ×1,4 et défavorables ×0,6 pour les joueurs en rattrapage. |
| Texte télé | Phrase propre à l’événement |
| Scène | Bulle de 4 s ou scène de 6 à 12 s selon l’événement |
| Remarque | 8 cases sur 64. |

## Cases additionnelles proposées

### Cadeau (2 cases sur 64)
| | |
| --- | --- |
| Couleur de travail | Orange |
| Effet | Le joueur reçoit un objet tiré au hasard parmi les objets gratuits. Inventaire plein : +3 pièces (`cases.cadeau_pieces_si_plein`). |
| Texte télé | « {Pseudo} ouvre un cadeau : {objet}. » (le nom de l’objet n’est pas montré à la télé, voir ci-dessous) |
| Scène | Bulle courte |
| Intérêt | Source d’objets qui ne passe ni par la boutique ni par le mini-jeu. La télé montre « un objet » et pas lequel : l’inventaire reste privé, comme le PRD. |

### Vol de Blink (2 cases sur 64), la « piste à creuser » du PRD
| | |
| --- | --- |
| Couleur de travail | Gris foncé |
| Effet | Le joueur s’arrête dessus : si le joueur en tête (le plus de Blinks, puis le plus de pièces) a **strictement plus de Blinks que lui** et au moins 1 Blink, il lui en vole 1. Sinon, +3 pièces de lot de consolation (`cases.cadeau_pieces_si_plein`). |
| Garde-fou | La victime est protégée 2 tours contre un nouveau vol. Elle ne peut pas être volée sous 1 Blink. |
| Texte télé | « {Pseudo} vole un Blink à {Victime} ! » |
| Scène | 12 s, la plus longue du jeu |
| Intérêt | Une chance de retournement lisible et drôle. Une des deux cases est sur le détour B1d, l’autre sur la navette 2 (N2b) : elle se mérite, et une navette n’est ouverte qu’une manche sur 3. |
| Effet mesuré | Faible dans la simulation (mesure du 18 décembre sur l’ancien plateau, non refaite sur le Potager) ; à regarder en test. |

### Autres idées, non retenues pour le 31

| Case | Effet | Pourquoi pas pour le 31 |
| --- | --- | --- |
| Échange | Le joueur échange son nombre de pièces avec un joueur au hasard, plafonné à 8 | Déjà un événement Chaos |
| Duel pacifique | Mini-pari entre le joueur et un autre : pile ou face de pièces | Demande une interface de plus |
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

**Roulette russe du PRD.** La Roulette à la tarte (n° 3) en est la version drôle et non violente : même tension (une chance sur six de perdre), personne n’est éliminé, la tarte qui éclate est la blague. Probabilité d’un tirage de cet événement par passage sur Chaos : 10 %. Le risque est volontairement faible (perte de 6, gain de 4 dans 5 cas sur 6).

**Rattrapage.** Multiplicateurs ×1,4 sur les événements « Favorable » et ×0,6 sur les « Défavorable » pour les joueurs en rattrapage ; les poids sont ensuite renormalisés.

## Récapitulatif du Potager de Saturne

Compte fait sur `packages/shared/src/plateaux/potager-saturne.json`.

| Type | Cases | Part |
| --- | --- | --- |
| Bleue | 28 | 43,75 % |
| Station (boutique) | 13 | 20,31 % |
| Rouge | 11 | 17,19 % |
| Chaos | 8 | 12,5 % |
| Cadeau | 2 | 3,13 % |
| Vol de Blink | 2 | 3,13 % |
| Total | 64 | |

Les emplacements du Blink n’ont pas de type propre : ce sont 8 cases Bleues, dont une porte le Blink à chaque instant.
