# 09. Réglages de test (partie du 27 ou du 28 décembre)

Tous les paramètres sont dans `apps/server/src/moteur/reglages.json` et `packages/shared/src/rythme.json` (clé indiquée) ; `simulation/reglages.json` en est la copie pour la simulation. Procédure : 8 vrais téléphones, la télé du 31, une partie complète chronométrée. Noter chaque soir ce qui était trop et ce qui ne l’était pas, ne changer **qu’une** valeur à la fois.

| # | Paramètre (clé) | Valeur de départ | Ce qu’il faut observer | Si c’est mal, ajuster |
| --- | --- | --- | --- | --- |
| 1 | Durée d’une manche (`duree.*`) | 8 + 25 × N + 200 s (`plateau_base_s` 8, `plateau_par_joueur_s` 25, `mini_jeu_nominal_s` 200) | Chronométrer les 3 premières manches à 8 joueurs (408 s attendues), en séparant plateau et mini-jeu | Modifier `plateau_par_joueur_s` ou `mini_jeu_nominal_s` ; le nombre de tours en découle |
| 2 | Nombre de tours à 60 min (`duree`) | 8 tours à 8 joueurs, 10 à 4 joueurs ; 12 par défaut (`tours_par_defaut`) | L’heure de fin réelle contre l’heure estimée | Corriger les durées |
| 3 | Choix du joueur : objets, puis dé (`choix_max`) | 20 s, 2 objets au plus, dé automatique à l’échéance | Combien d’objets sont jetés ? Les joueurs ont-ils le temps de lire ? | 15 s ou 25 s |
| 4 | Choix de route (`route_max`) | 8 s | Combien de routes par fourche ? Joueurs perdus ? | 6 s ou 10 s |
| 5 | Pièces de départ (`pieces_depart`) | 0 (valeur de départ du 19 décembre 2026) | Premier achat de Blink : à quel tour ? Simulation : tour 5,1 à 4 joueurs et 5,5 à 8 | 10 (voir « Partie de test du 27/28 décembre ») |
| 6 | Prix du Blink (`prix_blink`) | 20, fixe | Blinks par joueur à la fin avant bonus : cible 2 ; simulation 2,0 à 2,3 en 12 tours | ±5 |
| 7 | Case Bleue (`cases.bleue`) | +4 | Les joueurs visent-ils les Bleues ? Trop riches ? | 3 ou 5 |
| 8 | Case Rouge (`cases.rouge`) | −2 | Les joueurs ressentent-ils la perte ? | 1 à 3 |
| 9 | Gains de mini-jeu par rang (`gains_mini_jeu_par_rang`) | 15 à 4 (à 4 joueurs : 15, 11, 8, 4) | Pièces en surplus en fin de partie ? Rangs perçus comme injustes ? | ±1 sur le 1er et le dernier |
| 10 | Objet gratuit du gagnant (`mini_jeu.objet_gratuit_gagnant`) | Oui, 3 propositions | Le premier gagne-t-il trop souvent des objets ? | 2 propositions |
| 11 | Prix des objets (`objets.*.prix`) | 11 à 22 (Dé choisi 20, Échangeur 22) | Qui achète quoi ? Quel objet n’est jamais acheté ? | Ajuster le prix de l’objet |
| 12 | Cases Station | 13 sur 64 | Visites par joueur : 1,5 par partie est un minimum | Ajouter une case ou ouvrir au passage |
| 13 | Offre et stock de la Station (`boutique.objets_proposes`, `cases.boutique_achats_max`) | 9 objets, 2 exemplaires, 3 achats par passage, fenêtre de 8 s (`achat_max`) | Refus pour rupture de stock fréquent ? Fenêtre trop courte ? | 3 exemplaires, ou 10 s |
| 14 | Rattrapage : remise (`rattrapage.remise_boutique`) | −30 % | Les derniers en profitent-ils ? Les autres protestent-ils ? | −20 ou −40 % |
| 15 | Rattrapage : prime de mini-jeu (`rattrapage.prime_mini_jeu`) | +2 | Même question | 1 à 3 |
| 16 | Rattrapage : poids Chaos (`chaos_bon_x`, `chaos_mauvais_x`) | ×1,4 / ×0,6 | Visible ? Les derniers remontent-ils ? | ×1,2 à ×1,6 |
| 17 | Rattrapage : plafond et seuil (`plafond_pieces_par_tour`, `condition_ecart_blinks`) | 6 pièces, 1 Blink | Activé trop souvent ou trop peu ? | Seuil 2 |
| 18 | Chaos : poids des événements (`chaos[*].poids`) | voir `03-cases.md` | Quels événements tombent trop ? Lesquels font rire ? | Retirer ou rééquilibrer |
| 19 | Roulette à la tarte (`chaos[tarte].*`) | 6 tartes, +4 / −6 | Suspense réel ou frustration ? | Perte de 4, 5 tartes |
| 20 | Case Vol de Blink (`cases.vol_blink`) | Active, immunité 2 tours | Frustre-t-elle le premier ? La navette 3 est-elle visée ? | Inactive, ou immunité 3 |
| 21 | Cases Cadeau | 2 sur 64 | Trop rares ? | 3 cases |
| 22 | Navettes (`packages/shared/src/plateaux/potager-saturne.json`, `navetteOuverteAuTour`) | Une ouverte par tour, ordre 1-2-3 | Les joueurs anticipent-ils ? Comprennent-ils la carte ? | Deux ouvertes, ou ordre aléatoire |
| 23 | Réapparition du Blink (`blink.reapparition`, `parmi`, `bruit`) | « proche des non-acheteurs », parmi 1 | Prévisible ? Les joueurs en retard en profitent-ils ? | `parmi` = 2, ou hasard |
| 24 | Emplacements du Blink | 8, premier Blink sur P11 | Trop de marche ? | Autre emplacement de départ |
| 25 | Bonus de fin : catégories tirées (`bonus_fin.categories_tirees`) | 2 | Le bonus renverse-t-il la partie trop souvent ? | 1 ou 3 |
| 26 | Bonus de fin : valeur (`bonus_fin.blinks_par_categorie`) | 1 Blink | Même question | |
| 27 | Liste des catégories (`06-bonus-de-fin.md`) | 12 | Catégories incompréhensibles ou injustes ? | Retirer « Sans faute », « Chasseur de Blink » |
| 28 | Inventaire (`inventaire_max`) | 3 | Plein trop souvent ? | 4 |
| 29 | Objets par tour | 2 | Récap trop long ? | 1 ou 3 |
| 30 | Scènes (`scene_max`) | 8 s au plus par scène, pas de plafond de nombre | Récap trop long à 8 joueurs ? | 6 s |
| 31 | Dé automatique (`choix_max`, `auto_absent`) | 20 s pour un joueur présent, 1,5 s pour un absent | Joueur retardataire fréquent ? | 15 s |
| 32 | Arrivée en cours de partie | Permis jusqu’au tour 3 | Y a-t-il des arrivées ? Équité ? | Tour 2 ou interdit |
| 33 | Mini-jeu : durée maximale (`duree.mini_jeu_plafond_s`) | 240 s | Mini-jeux qui dépassent 3 min ? | 210 s |
| 34 | Mini-jeu : prime de rang médian en cas d’annulation | rang ⌈N/2⌉ | Annulations vécues ? | |
| 35 | Lisibilité à 8 joueurs | 8 pions décalés | Pions distinguables à 3 m ? Pseudos lisibles ? | À régler avec la DA |

## À mesurer pendant la partie

| Mesure | Comment | Cible de départ |
| --- | --- | --- |
| Durée réelle d’une manche | Chronomètre, tour par tour, plateau et mini-jeu séparés | 283 à 408 s selon le nombre de joueurs (formule 8 + 25 × N + 200) |
| Blinks par joueur avant bonus | Compter à la fin | environ 2 |
| Écart premier / dernier avant bonus | Compter | 1 à 2,5 |
| Pièces non dépensées à la fin | Compter | moins de 20 (la simulation en donne environ 70 en 12 tours) |
| Part des pièces en objets | Estimation | 12 à 20 % (simulation : 15 à 20 %) |
| Changements de leader | Noter à chaque tour | 3 à 5 (simulation, 12 tours : 2,7 à 5) |
| Le bonus de fin renverse-t-il la partie ? | Oui / non | une partie sur trois au plus |
| Questions de règles posées | Compter | moins de 3 par tour |
| Moments d’ennui | Noter | aucun |

Une partie de test ne suffit pas à fixer ces valeurs : elle sert à corriger les plus grosses erreurs. Une deuxième passe est utile si le délai le permet.

## Partie de test du 27/28 décembre

Deux soirs, une seule valeur changée entre les deux. Les chiffres de simulation viennent de `simulation/resultats.txt` (21 décembre 2026, 2 000 parties par ligne, 0 pièce au départ, Blink à 20 sur P11, +4 / −2, gains de 15 à 4, objet gratuit actif, 2 catégories de bonus) et de 1 500 parties pour les variantes (`02-economie.md`).

### Soir 1 : valeurs actuelles

Toutes les valeurs du tableau ci-dessus, avec le **premier Blink sur P11**.

Mesures à relever :

| Mesure | Comment | Repère de la simulation (12 tours) |
| --- | --- | --- |
| Tour du premier achat de Blink, par joueur | Noter le tour de chaque premier achat | Tour 5,1 en moyenne à 4 joueurs, 5,5 à 8 ; 5 % (4 joueurs) à 12 % (8 joueurs) n’achètent jamais |
| Blinks par joueur avant bonus, et joueurs à 0 Blink | Compter à la fin du dernier tour, avant les Blinks filants | 2,29 Blinks et 4 % à 0 Blink à 4 joueurs ; 2,04 et 9 % à 8 joueurs |
| Pièces non dépensées | Compter à la fin | Environ 70 par joueur (cible de départ : moins de 20) |
| Temps par joueur et durée du mini-jeu | Chronométrer séparément chaque tour de joueur et chaque mini-jeu | Formule : 25 s par joueur et 200 s de mini-jeu ; manche de 308 s à 4 joueurs et 408 s à 8 |
| Renversement par les Blinks filants | Le vainqueur change-t-il entre avant et après les bonus ? Ressenti des joueurs ? | 40 % à 4 joueurs, 44 % à 8 (54 % à 8 joueurs en 60 minutes) ; cible : une partie sur trois au plus |
| Objets jamais achetés | Noter chaque achat à la Station et chaque objet reçu | Non mesuré par la simulation |

### Soir 2 : une seule valeur change

Règle de décision, à appliquer dans cet ordre, en ne changeant qu’une valeur :

1. Si le premier achat de Blink a lieu **après le tour 3**, passer `pieces_depart` à **10**. Simulation : le premier achat avance de 0,7 tour environ (4,4 à 4 joueurs, 4,9 à 8) et le joueur gagne 0,2 à 0,26 Blink de plus.
2. Sinon, si le renversement par les Blinks filants a frustré, passer `bonus_fin.categories_tirees` à **1**. Simulation : le renversement passe de 40 à 34 % à 4 joueurs et de 44 à 30 % à 8 joueurs.

La simulation prévoit un premier achat vers le tour 5 : la règle 1 se déclenchera donc probablement. Si la règle 1 se déclenche, le renversement par le bonus est quand même noté, pour décider du soir suivant.

### Pistes à évaluer plus tard (non décidées)

- **Rattrapage portant sur l’accès au Blink.** Le rattrapage actuel agit sur les pièces (remise à la Station, prime de mini-jeu, poids Chaos). Or la simulation laisse environ 70 pièces non dépensées par joueur en 12 tours : l’accès au Blink, non les pièces, est le facteur limitant. À 8 joueurs, 23 % des joueurs finissent à 0 Blink en 60 minutes (8 tours) et 9 % en 12 tours.
- **Deux Blinks à partir de 6 joueurs.** À 6 joueurs en 60 minutes (9 tours), 1,47 Blink par joueur avant bonus et 16 % à 0 Blink ; à 8 joueurs, 1,21 et 23 %. Non simulé : à tester d’abord en simulation.
- **Prix du Dé choisi (20) et de l’Échangeur (22).** Ils sont au prix du Blink ou au-dessus (20) ; les autres objets coûtent 11 ou 13. Savoir s’ils sont achetés est une mesure du soir 1 (objets jamais achetés).
- **Main baladeuse et Peau de banane, perdantes pour l’acheteur.** Main baladeuse : 13 pièces pour voler au plus 6 ; Peau de banane : 11 pièces pour une perte de 5 pour la victime, une seule fois. Sur le seul gain de pièces, l’acheteur perd de l’argent ; leur valeur est le ralentissement et la gêne, à jauger en test.
- **Renversement par les Blinks filants.** 54 % à 8 joueurs en 60 minutes dans la simulation du 21 décembre (cible : un tiers au plus), 44 % à 8 joueurs en 12 tours. Une seule catégorie le ramène à 30 % à 8 joueurs en 12 tours. À évaluer avec la liste des 12 catégories (`06-bonus-de-fin.md`).
- **Temps mort à 8 joueurs.** Un joueur attend le tour de 7 autres : la manche dure 408 s (8 + 25 × 8 + 200), dont environ 25 s d’action pour lui. À mesurer en test ; leviers possibles : scènes plus courtes, mini-jeu plus court.
- **Introduction qui liste 12 catégories.** La présentation des Blinks filants énumère les 12 catégories, ce qui est contraire au principe « une notion, un moment » (`apps/server/src/moteur/notions.ts` n’en présente qu’une phrase). À vérifier à l’écran ; envisager de ne présenter les catégories qu’au tirage de chacune.
