# 09. Réglages de test (partie du 27 ou du 28 décembre)

Tous les paramètres sont dans `simulation/reglages.json` (clé indiquée). Procédure : 8 vrais téléphones, la télé du 31, une partie complète chronométrée. Noter chaque soir ce qui était trop et ce qui ne l’était pas, ne changer **qu’une** valeur à la fois.

| # | Paramètre (clé) | Valeur de départ | Ce qu’il faut observer | Si c’est mal, ajuster |
| --- | --- | --- | --- | --- |
| 1 | Durée d’un tour (`duree.*`) | 58 + 7,5 × N + 188 s | Chronométrer les 3 premiers tours à 8 joueurs, en séparant plateau et mini-jeu | Modifier `plateau_base_s`, `plateau_par_joueur_s` ; le nombre de tours en découle |
| 2 | Nombre de tours à 60 min, 8 joueurs (`duree`) | 10 | L’heure de fin réelle contre l’heure estimée | Corriger les durées |
| 3 | Fenêtre objets et dé | 10 s objets, 15 s au plus pour le dé | Combien d’objets sont jetés ? Les joueurs ont-ils le temps de lire ? | 12 s ou 8 s |
| 4 | Choix de route | 6 s | Combien de routes par fourche ? Joueurs perdus ? | 8 s |
| 5 | Pièces de départ (`pieces_depart`) | 0 (valeur de départ du 19 décembre 2026) | Premier achat de Blink : à quel tour ? | 8 à 12 |
| 6 | Prix du Blink (`prix_blink_par_tours`) | 20 à 12 tours | Blinks par joueur à la fin avant bonus : cible 2 | ±5 |
| 7 | Case Bleue (`cases.bleue`) | +3 | Les joueurs visent-ils les Bleues ? Trop riches ? | 2 ou 4 |
| 8 | Case Rouge (`cases.rouge`) | −3 | Les joueurs ressentent-ils la perte ? | 2 à 5 |
| 9 | Gains de mini-jeu par rang (`gains_mini_jeu_par_rang`) | 8 à 2 | Pièces en surplus en fin de partie ? Rangs perçus comme injustes ? | ±1 sur le 1er et le dernier |
| 10 | Objet gratuit du gagnant (`mini_jeu.objet_gratuit_gagnant`) | Oui, 3 propositions | Le premier gagne-t-il trop souvent des objets ? | 2 propositions |
| 11 | Prix des objets (`objets.*.prix`) | 6 à 12 | Qui achète quoi ? Quel objet n’est jamais acheté ? | Ajuster le prix de l’objet |
| 12 | Cases Boutique | 6 sur 30 | Visites par joueur : 1,5 par partie est un minimum | Ajouter une case ou ouvrir au passage |
| 13 | Stock et offre de la boutique (`boutique.objets_proposes`) | 4 objets, 2 exemplaires | Refus pour rupture de stock fréquent ? | 3 exemplaires |
| 14 | Rattrapage : remise (`rattrapage.remise_boutique`) | −30 % | Les derniers en profitent-ils ? Les autres protestent-ils ? | −20 ou −40 % |
| 15 | Rattrapage : prime de mini-jeu (`rattrapage.prime_mini_jeu`) | +2 | Même question | 1 à 3 |
| 16 | Rattrapage : poids Chaos (`chaos_bon_x`, `chaos_mauvais_x`) | ×1,4 / ×0,6 | Visible ? Les derniers remontent-ils ? | ×1,2 à ×1,6 |
| 17 | Rattrapage : plafond et seuil (`plafond_pieces_par_tour`, `condition_ecart_blinks`) | 6 pièces, 1 Blink | Activé trop souvent ou trop peu ? | Seuil 2 |
| 18 | Chaos : poids des événements (`chaos[*].poids`) | voir `03-cases.md` | Quels événements tombent trop ? Lesquels font rire ? | Retirer ou rééquilibrer |
| 19 | Roulette à la tarte (`chaos[tarte].*`) | 6 tartes, +4 / −6 | Suspense réel ou frustration ? | Perte de 4, 5 tartes |
| 20 | Case Vol de Blink (`cases.vol_blink`) | Active, immunité 2 tours | Frustre-t-elle le premier ? La navette 3 est-elle visée ? | Inactive, ou immunité 3 |
| 21 | Cases Cadeau et Boutique : 1 Cadeau | 1 case | Trop rare ? | 2 cases |
| 22 | Navettes (`plateaux/anneau-navettes.json`, `navette_ouverte_au_tour`) | Une ouverte par tour, ordre 1-2-3 | Les joueurs anticipent-ils ? Comprennent-ils la carte ? | Deux ouvertes, ou ordre aléatoire |
| 23 | Réapparition du Blink (`blink.reapparition`, `parmi`, `bruit`) | « proche des non-acheteurs », parmi 1 | Prévisible ? Les joueurs en retard en profitent-ils ? | `parmi` = 2, ou hasard |
| 24 | Nombre d’emplacements du Blink | 6 | Trop de marche ? | 8 emplacements |
| 25 | Bonus de fin : catégories tirées (`bonus_fin.categories_tirees`) | 2 | Le bonus renverse-t-il la partie trop souvent ? | 1 ou 3 |
| 26 | Bonus de fin : valeur (`bonus_fin.blinks_par_categorie`) | 1 Blink | Même question | |
| 27 | Liste des catégories (`06-bonus-de-fin.md`) | 12 | Catégories incompréhensibles ou injustes ? | Retirer « Sans faute », « Chasseur de Blink » |
| 28 | Inventaire (`inventaire_max`) | 3 | Plein trop souvent ? | 4 |
| 29 | Objets par tour | 2 | Récap trop long ? | 1 ou 3 |
| 30 | Scènes par tour | 3 au plus, 12 s | Récap trop long à 8 joueurs ? | 2 scènes ou 8 s |
| 31 | Dé automatique (déconnecté ou inactif) | 15 s | Joueur retardataire fréquent ? | 12 s |
| 32 | Arrivée en cours de partie | Permis jusqu’au tour 3 | Y a-t-il des arrivées ? Équité ? | Tour 2 ou interdit |
| 33 | Mini-jeu : durée maximale (`duree.mini_jeu_plafond_s`) | 240 s | Mini-jeux qui dépassent 3 min ? | 210 s |
| 34 | Mini-jeu : prime de rang médian en cas d’annulation | rang ⌈N/2⌉ | Annulations vécues ? | |
| 35 | Lisibilité à 8 joueurs | 8 pions décalés | Pions distinguables à 3 m ? Pseudos lisibles ? | À régler avec la DA |

## À mesurer pendant la partie

| Mesure | Comment | Cible de départ |
| --- | --- | --- |
| Durée réelle d’un tour | Chronomètre, tour par tour | 4:30 à 5:30 |
| Blinks par joueur avant bonus | Compter à la fin | environ 2 |
| Écart premier / dernier avant bonus | Compter | 1 à 2,5 |
| Pièces non dépensées à la fin | Compter | moins de 20 |
| Part des pièces en objets | Estimation | 12 à 20 % |
| Changements de leader | Noter à chaque tour | 3 à 5 |
| Le bonus de fin renverse-t-il la partie ? | Oui / non | une partie sur trois au plus |
| Questions de règles posées | Compter | moins de 3 par tour |
| Moments d’ennui | Noter | aucun |

Une partie de test ne suffit pas à fixer ces valeurs : elle sert à corriger les plus grosses erreurs. Une deuxième passe est utile si le délai le permet.
