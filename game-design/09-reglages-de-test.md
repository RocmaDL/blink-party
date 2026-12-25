# 09. Réglages de test (partie du 27 ou du 28 décembre)

Tous les paramètres sont dans `apps/server/src/moteur/reglages.json` et `packages/shared/src/rythme.json` (clé indiquée) ; `simulation/reglages.json` en est la copie pour la simulation. Procédure : 8 vrais téléphones, la télé du 31, une partie complète chronométrée. Noter chaque soir ce qui était trop et ce qui ne l’était pas, ne changer **qu’une** valeur à la fois.

| # | Paramètre (clé) | Valeur de départ | Ce qu’il faut observer | Si c’est mal, ajuster |
| --- | --- | --- | --- | --- |
| 1 | Durée d’une manche (`duree.*`) | 18 + 29 × N + 360 s (`plateau_base_s` 18, `plateau_par_joueur_s` 29, `mini_jeu_nominal_s` 360) | Chronométrer les 3 premières manches à 8 joueurs (610 s attendues), en séparant plateau et mini-jeu | Modifier `plateau_par_joueur_s` ou `mini_jeu_nominal_s` ; le nombre de tours en découle |
| 2 | Nombre de tours à 90 min (`duree`) | 8 tours à 8 joueurs, 10 à 4 joueurs ; 12 par défaut (`tours_par_defaut`) | L’heure de fin réelle contre l’heure estimée | Corriger les durées |
| 3 | Choix du joueur : objets, puis dé (`choix_max`) | 20 s, 2 objets au plus, dé automatique à l’échéance | Combien d’objets sont jetés ? Les joueurs ont-ils le temps de lire ? | 15 s ou 25 s |
| 4 | Choix de route (`route_max`) | 12 s | Combien de routes par fourche ? Joueurs perdus ? | 8 s ou 15 s |
| 5 | Pièces de départ (`pieces_depart`) | 0 (valeur de départ du 19 décembre 2026) | Premier achat de Blink : à quel tour ? Simulation en 60 minutes : tour 5,9 à 4 joueurs et 5,4 à 8 | 10, seulement si les joueurs s’ennuient avant leur premier achat |
| 6 | Prix du Blink (`prix_blink_par_tours`, `prix_blink_hausse`) | 20, 30 ou 40 en 60, 90 ou 120 minutes, plus une fois ce prix par Blink possédé | Meilleur joueur en fin de partie, bonus compris : cible 2 ou 3, 4 rare, jamais 5. Joueurs à 0 Blink : un tiers au plus en 60 minutes (simulation : 9 % à 4 joueurs, 37 % à 8) | +5 si un joueur finit à 5 Blinks. Pour aider ceux qui n’en ont pas, voir la ligne 23 : le prix y change peu |
| 7 | Case Bleue (`cases.bleue`) | +4 | Les joueurs visent-ils les Bleues ? Trop riches ? | 3 ou 5 |
| 8 | Case Rouge (`cases.rouge`) | −2 | Les joueurs ressentent-ils la perte ? | 1 à 3 |
| 9 | Gains de mini-jeu par rang (`gains_mini_jeu_par_rang`) | 15 à 4 (à 4 joueurs : 15, 11, 8, 4) | Pièces en surplus en fin de partie ? Rangs perçus comme injustes ? | ±1 sur le 1er et le dernier |
| 10 | Objet gratuit du gagnant (`mini_jeu.objet_gratuit_gagnant`) | Oui, 3 propositions | Le premier gagne-t-il trop souvent des objets ? | 2 propositions |
| 11 | Prix des objets (`objets.*.prix`) | 11 à 22 (Dé choisi 20, Échangeur 22) | Qui achète quoi ? Quel objet n’est jamais acheté ? | Ajuster le prix de l’objet |
| 12 | Cases Station, ouvertes au passage | 6 sur 78 | Visites par joueur : 1,5 par partie est un minimum (simulation : 1,6 en 8 tours). La halte casse-t-elle le rythme ? | 4 ou 8 Stations (`simulation/repartir_types.py`) |
| 13 | Offre et stock de la Station (`boutique.objets_proposes`, `cases.boutique_achats_max`) | 9 objets, 2 exemplaires, 3 achats par passage, fenêtre de 12 s (`achat_max`) | Refus pour rupture de stock fréquent ? Fenêtre trop courte, ou trop longue pour les autres ? | 3 exemplaires, 8 s ou 15 s |
| 14 | Rattrapage : remise (`rattrapage.remise_boutique`) | −30 % | Les derniers en profitent-ils ? Les autres protestent-ils ? | −20 ou −40 % |
| 15 | Rattrapage : prime de mini-jeu (`rattrapage.prime_mini_jeu`) | +2 | Même question | 1 à 3 |
| 16 | Rattrapage : poids Chaos (`chaos_bon_x`, `chaos_mauvais_x`) | ×1,4 / ×0,6 | Visible ? Les derniers remontent-ils ? | ×1,2 à ×1,6 |
| 17 | Rattrapage : plafond et seuil (`plafond_pieces_par_tour`, `condition_ecart_blinks`) | 6 pièces, 1 Blink | Activé trop souvent ou trop peu ? | Seuil 2 |
| 18 | Chaos : poids des événements (`chaos[*].poids`) | voir `03-cases.md` | Quels événements tombent trop ? Lesquels font rire ? | Retirer ou rééquilibrer |
| 19 | Roulette à la tarte (`chaos[tarte].*`) | 6 tartes, +4 / −6 | Suspense réel ou frustration ? | Perte de 4, 5 tartes |
| 20 | La Pie (`attractions.pie`, `cases.vol_blink.immunite_tours`) | 5 pièces gratuites, ou un Blink au prix du suivant + 10 ; immunité 2 tours après un vol de Blink | Frustre-t-elle le premier ? Le vol de Blink est-il payé, ou jugé trop cher ? | Supplément ±5, ou immunité 3 |
| 21 | Cases Cadeau | 6 sur 78 | Trop fréquentes ? | 3 cases |
| 22 | Navettes (`packages/shared/src/plateaux/potager-saturne.json`, `navettes_ouvertes`) | Deux ouvertes par tour, chacune deux tours puis un tour absente | Les joueurs anticipent-ils ? Comprennent-ils la carte ? | Une seule ouverte (`navettes_ouvertes` à 1), ou ordre aléatoire |
| 23 | Réapparition du Blink (`blink.reapparition`, `parmi`, `bruit`, `distance_min`) | « proche des moins dotés » (ceux qui ont le moins de Blinks), parmi 1, à 5 cases au moins devant chaque joueur | Prévisible ? Les joueurs en retard en profitent-ils ? Des joueurs sans aucun Blink ? | La règle des 5 cases est une demande de Rocma : ne pas y toucher sans lui |
| 24 | Emplacements du Blink | Les 36 cases bleues, premier Blink sur P11 | Trop de marche ? | Autre emplacement de départ |
| 25 | Bonus de fin : catégories tirées (`bonus_fin.categories_tirees`) | 2 à 5 selon le nombre de joueurs, un Blink filant au plus par joueur | Le bonus renverse-t-il la partie trop souvent ? Trop de joueurs sans Blink ? | Une catégorie de plus ou de moins pour cet effectif |
| 26 | Bonus de fin : valeur (`bonus_fin.blinks_par_categorie`) | 1 Blink | Même question | |
| 27 | Liste des catégories (`06-bonus-de-fin.md`) | 12 | Catégories incompréhensibles ou injustes ? | Retirer « Sans faute », « Chasse au Blink » |
| 28 | Inventaire (`inventaire_max`) | 3 | Plein trop souvent ? | 4 |
| 29 | Objets par tour | 2 | Récap trop long ? | 1 ou 3 |
| 30 | Scènes (`scene_max`) | 8 s au plus par scène, pas de plafond de nombre | Récap trop long à 8 joueurs ? | 6 s |
| 31 | Dé automatique (`choix_max`, `auto_absent`) | 20 s pour un joueur présent, 1,5 s pour un absent | Joueur retardataire fréquent ? | 15 s |
| 32 | Arrivée en cours de partie | Permis jusqu’au tour 3 | Y a-t-il des arrivées ? Équité ? | Tour 2 ou interdit |
| 33 | Mini-jeu : durée maximale (`duree.mini_jeu_plafond_s`) | 420 s tout compris, 5 minutes de jeu au moins | Mini-jeux trop longs, ou coupés avant la fin ? | 400 s |
| 34 | Mini-jeu : prime de rang médian en cas d’annulation | rang ⌈N/2⌉ | Annulations vécues ? | |
| 35 | Lisibilité à 8 joueurs | 8 pions décalés | Pions distinguables à 3 m ? Pseudos lisibles ? | À régler avec la DA |
| 36 | Événements du plateau : fréquence (`evenements.tous_les`, `premier_tour`) | Un tous les 2 tours, à partir du 2e | Attendus avec plaisir, ou de trop ? | `tous_les` à 3 ; tout couper avec `evenements.actif` |
| 37 | Événements du plateau : la liste (`evenements.liste.<id>.actif`, `.poids`) | 11 événements, voir `02-economie.md` | Lesquels font réagir ? Lesquels ne sont pas compris sans explication ? | Couper l’événement, sans toucher aux autres |
| 38 | Grand arrosage (`evenements.liste.grand_arrosage.*`) | −5 sur place, +2 ailleurs | Les joueurs sortent-ils du quartier, ou subissent-ils ? | Perte de 3 |
| 39 | Choix au téléphone (`evenements.choix_max_s`) | 15 s | Tout le monde répond-il à temps ? | 20 s |
| 40 | Le Grand Tournesol (`attractions.tournesol.prix`) | 5 pièces | Le paie-t-on, et sait-on pourquoi ? | 3 |
| 41 | La Citerne (`attractions.citerne`) | 10 au départ, 5 après l’avoir vidée, 40 au plus | La vise-t-on ? | 15 au départ |
| 42 | La Serre et les Pousses (`objets.graine.prix`, `attractions.pousses.peage`) | Graine 5, péage 5 | Plante-t-on ? Le péage double du Crépuscule passe-t-il mal ? | Péage 3 |
| 43 | La Lunette (`attractions.lunette.prix`) | 10 pièces | Sert-elle à rapprocher le Blink, ou à l’éloigner des autres ? | 15 |
| 44 | La Cueillette (`attractions.cueillette.par_pomme`) | 3 pièces la pomme | S’arrête-t-on à temps ? Le jeu est-il attendu par les autres ? | 4 |
| 45 | Le duel de dés (`attractions.duel.mise`) | 5 pièces | Trop de duels à 8 ? | 3 |
| 46 | Le Crépuscule (`attractions.crepuscule`) | Dernier quart, deux tours au moins, montants doublés | Le remarque-t-on ? | Facteur 1,5 |

## À mesurer pendant la partie

| Mesure | Comment | Cible de départ |
| --- | --- | --- |
| Durée réelle d’une manche | Chronomètre, tour par tour, plateau et mini-jeu séparés | 465 à 610 s selon le nombre de joueurs (formule 18 + 29 × N + 360) |
| Blinks par joueur avant bonus | Compter à la fin | 0,5 à 8 joueurs, 1 à 4 joueurs, en 90 minutes (cible inchangée ; les bots sont un peu dessous : 0,48 et 0,84) |
| Écart premier / dernier avant bonus | Compter | 1 à 2,5 |
| Pièces non dépensées à la fin | Compter | moins de 20 (la mesure en donne 73,9 à 8 joueurs et 82,9 à 4) |
| Part des pièces en objets | Estimation | 12 à 20 % (simulation : 19 à 25 % en 60 minutes, 21 à 28 % en 12 tours) |
| Changements de leader | Noter à chaque tour | 3 à 5 (simulation, 12 tours : 2,5 à 4,1) |
| Le bonus de fin renverse-t-il la partie ? | Oui / non | une partie sur trois au plus |
| Questions de règles posées | Compter | moins de 3 par tour |
| Moments d’ennui | Noter | aucun |

Une partie de test ne suffit pas à fixer ces valeurs : elle sert à corriger les plus grosses erreurs. Une deuxième passe est utile si le délai le permet.

## Partie de test du 27/28 décembre

Deux soirs, une seule valeur changée entre les deux. Les repères viennent de la mesure dans le vrai moteur (`02-economie.md`, 22 décembre 2026, partie de 90 minutes). Ce sont des bots : ils situent un ordre de grandeur.

### Soir 1 : valeurs actuelles

Toutes les valeurs du tableau ci-dessus, avec le **premier Blink sur P11**.

Mesures à relever :

| Mesure | Comment | Repère de la mesure (90 minutes : 10 tours à 4 joueurs, 8 tours à 8) |
| --- | --- | --- |
| Tour du premier achat de Blink dans la partie | Noter le tour du premier achat, tous joueurs confondus | Tour 4,4 en moyenne à 4 joueurs, 3,3 à 8 |
| Blinks par joueur avant bonus, et joueurs à 0 Blink | Compter à la fin du dernier tour, avant les Blinks filants | 0,84 Blink et 26,2 % à 0 Blink à 4 joueurs ; 0,48 et 55,7 % à 8 joueurs |
| Joueurs à 0 Blink, bonus compris | Compter après les Blinks filants | 5,3 % à 4 joueurs, 19,5 % à 8 ; jamais plus de 4 Blinks pour un joueur |
| Pièces non dépensées | Compter à la fin | 82,9 par joueur à 4 joueurs, 73,9 à 8 (cible de départ : moins de 20) |
| Temps par joueur et durée du mini-jeu | Chronométrer séparément chaque tour de joueur et chaque mini-jeu | Formule : 29 s par joueur et 360 s de mini-jeu ; manche de 494 s à 4 joueurs et 610 s à 8 |
| Renversement par les Blinks filants | Le vainqueur change-t-il entre avant et après les bonus ? Ressenti des joueurs ? | 21,7 % à 4 joueurs, 34,0 % à 8 ; cible : une partie sur trois au plus |
| Événements du plateau compris du premier coup | Après chaque annonce : quelqu’un demande-t-il ce qu’il faut faire ? | Aucun repère : à constater |
| Achat d’office du Blink | Quelqu’un est-il surpris ou fâché d’avoir payé sans être consulté ? | Aucun repère : à constater |
| Haltes à la Station | Compter les haltes et chronométrer la fenêtre | Une fenêtre tous les 6 tours de joueur environ (16 % des tours) |
| Objets jamais achetés | Noter chaque achat à la Station et chaque objet reçu | Non mesuré par la simulation |

### Soir 2 : une seule valeur change

Règle de décision, à appliquer dans cet ordre, en ne changeant qu’une valeur :

1. Si **plus d’un tiers des joueurs** finit à 0 Blink, bonus compris, ajouter une catégorie de Blinks filants pour cet effectif (`bonus_fin.categories_tirees`). Un cinquième Blink est impossible (`BLINKS_MAX`).
2. Sinon, si le renversement par les Blinks filants a frustré, retirer une catégorie pour cet effectif : plus de joueurs finiront sans Blink.

Un premier achat vers le tour 4 est voulu : les Blinks doivent rester rares. Ne pas donner de pièces au départ pour l’avancer (`pieces_depart`), sauf si les joueurs s’ennuient avant leur premier achat.

### Pistes à évaluer plus tard (non décidées)

- **Rattrapage portant sur l’accès au Blink.** Le rattrapage actuel agit sur les pièces (remise à la Station, prime de mini-jeu, poids Chaos). Le prix croissant aide déjà les joueurs en retard, qui paient leur Blink moins cher. Le Blink se pose aussi près de ceux qui en ont le moins. À 8 joueurs en 90 minutes, 55,7 % des joueurs n’ont pourtant aucun Blink avant les bonus, et 19,5 % après. L’événement Vent dans le dos aide aussi les derniers à avancer (`02-economie.md`).
- **Deux Blinks à partir de 6 joueurs.** Simulé en 8 tours : les joueurs à 0 Blink, bonus compris, passent de 28 à 19 % à 6 joueurs et de 38 à 27 % à 8, sans jamais dépasser 4 Blinks (`02-economie.md`, piste C). Gros chantier : moteur, télé et téléphone ne connaissent qu’un Blink.
- **Prix du Dé choisi (20) et de l’Échangeur (22).** Ils coûtent deux tiers à trois quarts d’un premier Blink à 30 pièces ; les autres objets coûtent 11 ou 13. Savoir s’ils sont achetés est une mesure du soir 1 (objets jamais achetés).
- **Main baladeuse et Peau de banane, perdantes pour l’acheteur.** Main baladeuse : 13 pièces pour voler au plus 6 ; Peau de banane : 11 pièces pour une perte de 5 pour la victime, une seule fois. Sur le seul gain de pièces, l’acheteur perd de l’argent ; leur valeur est le ralentissement et la gêne, à jauger en test.
- **Renversement par les Blinks filants.** 34,0 % à 8 joueurs en 90 minutes dans la mesure du 22 décembre (cible : un tiers au plus). À évaluer avec la liste des 12 catégories (`06-bonus-de-fin.md`).
- **Temps mort à 8 joueurs.** Un joueur attend le tour de 7 autres : le plateau dure environ 250 s (18 + 29 × 8), dont environ 29 s d’action pour lui. À mesurer en test ; leviers possibles : scènes plus courtes, mini-jeu plus court.
- **Durée d’une manche, mesurée le 22 décembre.** Dans le vrai moteur joué par des bots, le tour d’un joueur dure 23 s en moyenne avec la nouvelle carte et ses attractions, contre 19 s avant. En gardant les 6 s de réflexion supposées pour des gens, le réglage passe de 25 à 29 s. L’annonce du tour reste à 18 s. Le mini-jeu compte pour 360 s, explication et résultats compris : c’est la durée mesurée des jeux allongés, joués par des bots (352 à 367 s de moyenne selon le jeu).
- **Introduction qui liste 12 catégories.** La présentation des Blinks filants énumère les 12 catégories, ce qui est contraire au principe « une notion, un moment » (`apps/server/src/moteur/notions.ts` n’en présente qu’une phrase). À vérifier à l’écran ; envisager de ne présenter les catégories qu’au tirage de chacune.
