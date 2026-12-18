# Super Mario Party Jamboree : dossier d’analyse

Dossier préparé pour l’équipe de **Blink Party**. Jeu analysé : Super Mario Party Jamboree (Nintendo, Nintendo Switch, 17 octobre 2024) et son édition **Nintendo Switch 2 Edition + Jamboree TV** (24 juillet 2025). Recherches arrêtées le 2026-12-18.

## Sommaire

| Fichier | Contenu |
|---|---|
| [01-fiche-identite.md](01-fiche-identite.md) | Studio, équipe, dates, prix, classifications, joueurs, place dans la série |
| [02-concept-et-public.md](02-concept-et-public.md) | Pitch, piliers, public, comparaison avec Super Mario Party et Mario Party Superstars |
| [03-boucle-de-jeu.md](03-boucle-de-jeu.md) | Tour, étoiles, pièces, dés, camarades, phase finale, étoiles bonus, hasard, rattrapage, réglages, durées de partie et de tour |
| [04-mini-jeux/](04-mini-jeux/README.md) | Index, décompte vérifié, typologie, règles de sélection, popularité ; 12 fichiers de fiches (132 mini-jeux) ; [durées et méthode](04-mini-jeux/durees.md) |
| [05-modes-et-contenu.md](05-modes-et-contenu.md) | Tous les modes, les 22 personnages, l’édition Switch 2 |
| [05a-plateaux.md](05a-plateaux.md) | Les 7 plateaux en détail |
| [05b-objets-et-cases.md](05b-objets-et-cases.md) | Les 37 objets, objets des modes annexes, cases, étoiles bonus |
| [06-economie-et-progression.md](06-economie-et-progression.md) | Économie de partie, Points Mario Party, rangs, succès, déblocages, rejouabilité |
| [07-controles-et-accessibilite.md](07-controles-et-accessibilite.md) | Manettes, mouvement, options, aide aux débutants |
| [08-ux-ui.md](08-ux-ui.md) | Flux d’écrans, tutoriels, lisibilité, rythme et temps morts, mises à jour |
| [09-direction-artistique-et-audio.md](09-direction-artistique-et-audio.md) | Style, caméra, musique, voix, moments clés |
| [10-technique.md](10-technique.md) | Moteur, résolution, jeu en ligne, stabilité, Switch 2 |
| [11-business-et-marketing.md](11-business-et-marketing.md) | Modèle économique, ventes officielles, place dans la série, campagne |
| [12-reception.md](12-reception.md) | Notes presse et joueurs, critiques récurrentes, récompenses |
| [13-forces-faiblesses.md](13-forces-faiblesses.md) | Analyse SWOT |
| [14-enseignements-pour-blink-party.md](14-enseignements-pour-blink-party.md) | À reprendre, à éviter, opportunités, cibles chiffrées |
| [sources.md](sources.md) | Toutes les sources, statut et apport |

## Résumé exécutif

**Ce qu’est le jeu.** Le troisième Mario Party de la Switch reprend la mécanique de Mario Party Superstars (dé de 1 à 10, étoiles à 20 pièces, mini-jeu à chaque fin de tour) et y ajoute cinq plateaux neufs à mécanique propre, des alliés temporaires à recruter (les camarades de Jamboree), un mode pro qui réduit le hasard, et une série de modes annexes dont deux en ligne à 8 et 20 joueurs. C’est l’épisode le plus fourni de la série : 112 mini-jeux, 22 personnages, 37 objets, 7 plateaux. L’édition Switch 2 ajoute 20 mini-jeux pilotés à la souris, au micro et à la caméra, soit 132 au total.

**Ce qui marche.** Les plateaux sont la qualité la plus citée par la presse, y compris dans les tests sévères. Les camarades créent des objectifs mobiles et disputés. Le mode pro sert un public compétitif sans retirer le chaos aux familles. Les mini-jeux de fin de tour sont courts et lisibles : environ **43 secondes de jeu effectif en moyenne** (médiane 38 s), à la manette avec un stick et un bouton. Commercialement, le jeu atteint **12,01 millions d’unités au 30 septembre 2026** (Nintendo, avec l’édition Switch 2 en boîte), troisième Mario Party le plus vendu.

**Ce qui coince.** Le rythme. Le jeu annonce environ **90 minutes pour 10 tours**, son format minimal, soit environ 9 minutes par tour, dont un mini-jeu qui n’occupe qu’environ 1 min 40 tout compris. Le reste est un plateau séquentiel où trois joueurs sur quatre attendent. Les face-à-face des camarades peuvent dépasser cinq minutes. Les modes annexes sont jugés vite épuisés, le jeu en ligne à 20 décevant, l’édition Switch 2 fragmentée (pas de mode pro ni de succès dans Jamboree TV). Aucune option d’accessibilité avancée n’est documentée.

**Ce que Blink Party peut en tirer.** Reprendre les mini-jeux courts (30 à 45 s), lisibles à l’image, jouables au stick et à un bouton ; reprendre l’idée d’un plateau à une mécanique forte et d’un allié temporaire disputé ; proposer deux préréglages de hasard. Éviter le temps passif, les événements de plusieurs minutes en milieu de partie et le format de 90 minutes. L’ouverture la plus nette : **un party game de plateau en 20 à 30 minutes où personne n’attend**, disponible hors des consoles Nintendo, avec des options d’accessibilité complètes et du contenu après la sortie.

**Limites du dossier.** Aucune interview de développeur n’a été trouvée. Les durées de mini-jeux reposent pour la majorité sur des estimations construites à partir des limites documentées (méthode détaillée) ; aucune mesure chronométrée publique n’existe. Le prix officiel en euros de la version Switch et la fréquence d’images du jeu n’ont pas été trouvés.

## Chiffres clés

| Indicateur | Valeur | Source |
|---|---|---|
| Sortie | 17/10/2024 (Switch) ; 24/07/2025 (édition Switch 2) | Nintendo |
| Développeur / éditeur | Nintendo Cube / Nintendo | Super Mario Wiki |
| Classification | PEGI 3, ESRB E, CERO A | Nintendo France, Super Mario Wiki |
| Prix | 59,99 $ (Switch, États-Unis) ; pack Switch 2 19,99 € ; édition Switch 2 79,99 $ ; prix officiel en euros non trouvé | Nintendo of America, Nintendo Life |
| Joueurs | 1–4 sur une console ; jusqu’à 20 en ligne (Koopathlon), 8 (Brigade anti-Bowser) | Nintendo |
| Mini-jeux | 112 (jeu de base) + 20 (Switch 2) = 132, vérifié sur deux sources | Super Mario Wiki, Nintendo Life, Nintendo |
| Plateaux | 7 (5 nouveaux, 2 repris) | Nintendo, Super Mario Wiki |
| Personnages jouables | 22 | Nintendo, Super Mario Wiki |
| Objets (mode Mario Party) | 37 | Super Mario Wiki |
| Durée de jeu moyenne d’un mini-jeu de fin de tour | 43 s (médiane 38 s), **estimation** sur 53 mini-jeux | ce dossier, [méthode](04-mini-jeux/durees.md) |
| Durée tout compris d’un mini-jeu de fin de tour | environ 1 à 2 min (≈ 1 min 40), **estimation** | ce dossier |
| Durée d’une partie de 10 tours | environ 90 min (estimation affichée par le jeu) | Shacknews, Nintendo Wire, Tom’s Guide |
| Ventes | 6,17 M (31/12/2024) ; 7,48 M (31/03/2025) ; 12,01 M dont 1,28 M d’édition Switch 2 en boîte (30/09/2026) | Nintendo |
| Metacritic | 82/100 (93 tests) ; utilisateurs 8,2/10 (495 notes), relevé du 2026-12-18 | Metacritic |
| OpenCritic | 81, 87 % de recommandation (106 tests) ; édition Switch 2 : 78, 70 % (62 tests), relevé du 2026-12-18 | OpenCritic |
| Récompenses | nominations aux Game Awards 2024, D.I.C.E., BAFTA, sans victoire relevée | Super Mario Wiki, Wikipédia |

Toutes les sources : [sources.md](sources.md).
