# 03. Boucle de jeu (mode Mario Party)

[Retour au sommaire](README.md)

Sauf mention contraire, les règles viennent de Super Mario Wiki (pages du jeu, des cases, des objets, des camarades, de la phase finale) et sont reformulées. Les durées sont discutées en fin de fichier.

## Boucle principale

```
Partie (10 à 30 tours ; 12 en mode pro, 5 en règles Frenzy de Jamboree TV)
└── Tour
    ├── Joueur 1 → 2 → 3 → 4
    │   ├── avant le dé : capacité éventuelle du camarade (pièces, objet, téléportation)
    │   ├── utiliser un objet (dé spécial, piège, tuyau, miroir…)
    │   ├── frapper le dé (1 à 10)
    │   ├── se déplacer : cases de passage (étoile, boutiques, Boo, carrefours, camarade libre)
    │   └── effet de la case d’arrivée (pièces, objet, événement, VS, Bowser, Chance Time…)
    ├── mini-jeu de fin de tour (chacun pour soi, 1 contre 3 ou 2 contre 2) → pièces
    └── [avant les derniers tours] phase finale « Homestretch »
Fin : étoiles bonus révélées → classement (étoiles, puis pièces)
```

Objectif : finir avec le plus d’étoiles ; les pièces départagent (règle de la série, rappelée par Super Mario Wiki pour le mode Tag Team : « plus de pièces et d’étoiles »).

## Déroulé d’un tour

1. **Ordre de jeu** fixé en début de partie (règle de la série ; le tirage d’ordre n’est pas détaillé dans les sources consultées).
2. **Phase de préparation** : certains camarades agissent avant le dé (Wario donne 3 à 8 pièces, Harmonie un objet bon marché, Donkey Kong propose une téléportation aléatoire).
3. **Objets** : le joueur peut utiliser un objet avant de lancer.
4. **Dé** : 1 à 10. Mario (camarade) ajoute 3 à 8 au résultat ; Luigi augmente les chances d’un grand nombre.
5. **Déplacement** : passer devant l’étoile permet de l’acheter ; passer devant une boutique permet d’acheter ; Boo propose de voler des pièces ou une étoile contre paiement ; dépasser le porteur d’un camarade le lui vole ; Waluigi (camarade) vole 3 à 8 pièces à chaque adversaire dépassé ; Yoshi copie un objet.
6. **Case d’arrivée** : voir [05b-objets-et-cases.md](05b-objets-et-cases.md). Avec un camarade, l’effet est appliqué deux fois.
7. **Après les quatre joueurs** : mini-jeu de fin de tour, puis tour suivant.

## Étoiles

- Prix standard : 20 pièces (Super Mario Wiki, en comparant le prix de la Ztar du Château arc-en-ciel à celui d’une étoile).
- L’étoile change d’emplacement après chaque achat. Sur le Circuit déjanté, elle alterne entre deux emplacements fixes.
- Un camarade de Jamboree permet d’acheter deux étoiles d’un coup (effet doublé) ; Peach en camarade divise le prix par deux.
- Autres sources d’étoiles : Boo (vol), pièges « pique étoile », Chance Time, blocs cachés, duels avec super gant de duel, coffre-fort de la Base secrète de Bowser, événement « une étoile d’échange en plus » de la phase finale.
- Perte d’étoiles : cases Bowser (systématique en mode pro), Boo, pièges, Chance Time, duels.
- Mode pro : les emplacements possibles de l’étoile sont signalés par un panneau ; un emplacement utilisé n’est plus réutilisé tant que tous ne l’ont pas été (principe de Mario Party 3).

## Pièces

| Source ou perte | Valeur | Remarque |
|---|---|---|
| Case bleue | +3 | ×2 avec un camarade ou pendant la phase finale ; ×2 encore avec un événement de phase finale (12) |
| Case rouge | −3 | mêmes multiplicateurs |
| Case VS | +3 au joueur, puis mise collective fixée par roulette | mise fixe de 20 en mode pro |
| Mini-jeu de fin de tour | gain des vainqueurs non chiffré dans les sources consultées | les jeux à pièces donnent ce que chacun ramasse |
| Mini-jeux bonus | pièces gagnées doublées | mécanique reprise de Superstars |
| Dés multiples identiques | Dé double : +10 ; Dé triple : +20 (+50 pour trois 7) ; Turbo : +30 (+70 pour quatre 7) | Super Mario Wiki |
| Dés « dorés » (Payday) | pièces égales au résultat du dé | |
| Bloc caché | jusqu’à 30 pièces, ou une étoile | règles classiques seulement ; peut aussi apparaître sur une case rouge |
| Événements de plateau | variables (ruches, pêche, coffres, tombola, engrenage, Mechakoopa…) | voir [05a-plateaux.md](05a-plateaux.md) |

## Dés spéciaux

| Dé | Effet | Prix en boutique |
|---|---|---|
| Dé double | deux dés additionnés | 5 |
| Dé triple | trois dés | 10 |
| Dé sur mesure (Custom Dice Block) | résultat au choix de 1 à 10 | 12 |
| Dé turbo (Circuit déjanté) | quatre dés, déplacement rapide, n’interagit avec rien sauf les carrefours | 12 |
| Dé double doré | double + pièces égales au résultat | 10 |
| Dé triple doré | triple + pièces égales au résultat | 15 |
| Dé tronqué | à lancer sur un adversaire : son dé ne donne que 1 à 3 | 3 |
| Super dé tronqué | même effet sur tous les adversaires | 5 |
| Dé duo (Together Dice, Jamboree TV, règles Tag Team) | appelle le coéquipier, deux dés additionnés, effets doublés | 20 |

## Objets

37 objets en mode Mario Party, record de la série, dont plusieurs propres à un plateau (Conque des marées, Vignette d’inflation, Ticket Loco, Dé turbo, Tourne-tour, Levier de la voie de Bowser, Cloche Wiggler). Liste complète et effets : [05b-objets-et-cases.md](05b-objets-et-cases.md). Le nombre maximal d’objets portés n’est pas précisé par les sources consultées (le Sac à objets remplit l’inventaire jusqu’à sa capacité maximale, sans que celle-ci soit chiffrée).

## Événements de plateau

Chaque plateau a ses événements, détaillés dans [05a-plateaux.md](05a-plateaux.md). Exemples : marée qui ouvre ou ferme des chemins (Île Goomba), Méga Wiggler qui pivote et peut devenir furieux (Bois rieur), soldes tous les cinq tours (Galeries arc-en-ciel), tours de circuit payants en pièces (Circuit déjanté), sens de circulation inversable et coffre-fort à code (Base secrète de Bowser).

## Camarades de Jamboree

| Règle | Détail |
|---|---|
| Apparition | Un camarade libre apparaît sur le plateau ; dix personnages possibles (Mario, Luigi, Peach, Daisy, Wario, Waluigi, Yoshi, Harmonie, Donkey Kong, Bowser Jr.), jamais un personnage joué dans la partie |
| Recrutement | Passer devant déclenche son face-à-face à quatre ; le déclencheur reçoit un avantage ; égalité départagée au dé |
| Durée | Le camarade reste deux tours après le recrutement, trois au total ; s’il n’est pas recruté en trois tours, il part |
| Vol | Un adversaire qui dépasse le porteur récupère le camarade |
| Effet général | Toutes les actions de case sont doublées : gains, pertes, achats, Boo, cases Bowser |
| Effet propre | Capacité spécifique (tableau ci-dessous) |
| Exceptions | Peach et Daisy n’apparaissent pas sur les Galeries arc-en-ciel (leurs réductions feraient doublon avec les soldes) ; Harmonie n’apparaît pas si les mini-jeux à mouvement sont désactivés ; pas de camarades en règles Tag Team (Jamboree TV) |

| Camarade | Capacité |
|---|---|
| Mario | ajoute 3 à 8 au dé |
| Luigi | chance de remplacer le résultat par le maximum possible |
| Peach | étoiles à moitié prix |
| Daisy | objets à moitié prix |
| Wario | 3 à 8 pièces avant le dé |
| Waluigi | vole 3 à 8 pièces à chaque adversaire dépassé |
| Yoshi | copie un objet d’un adversaire dépassé |
| Harmonie | un objet bon marché (4 pièces ou moins) avant le dé |
| Donkey Kong | téléportation facultative sur une case au hasard avant le dé |
| Bowser Jr. | pose un piège « pique mi-pièces » sur la case d’arrivée |

**Lecture** : le camarade crée un objectif mobile, disputé et temporaire. Il pousse à se déplacer vers lui, à dépasser son porteur, et il double aussi les malheurs (case Bowser avec un camarade : succès « Bowser’s Groupies »). Le coût est le temps : un face-à-face dure 2 à 5 minutes avec ses écrans, critique centrale de Nintendo Wire sur le rythme.

## Phase finale (Homestretch)

Traditionnellement juste avant les cinq derniers tours (Super Mario Wiki). Toad annonce le classement ; les cases bleues et rouges valent double ; deux joueurs sur la même case déclenchent un duel. Puis un événement parmi cinq proposés (choisi au hasard ou par un joueur, jamais en mode pro, qui supprime ces événements) :

- un Champignon pour un joueur (toujours proposé) ;
- une étoile d’échange supplémentaire, à usage unique ;
- un piège « pique étoile » pour chacun ;
- un dé double pour chacun ;
- cases bleues et rouges doublées une seconde fois (12 pièces) ;
- pièces de tous les joueurs doublées ;
- cases Bowser ajoutées (2 ou 3) ;
- cases Chance Time ajoutées (2 à 4).

Succès « Miracle Worker » si le dernier au moment de la phase finale gagne la partie.

## Bonus de fin de partie

Étoiles bonus présentes dans Jamboree (Super Mario Wiki) :

| Étoile bonus | Attribuée au joueur qui… |
|---|---|
| Étoile mini-jeux | a gagné le plus de mini-jeux (comptées en victoires, plus en pièces) |
| Étoile événement (Eventful) | est tombé le plus souvent sur des cases événement |
| Étoile objets | a utilisé le plus d’objets |
| Étoile promeneur (Sightseer) | a parcouru le plus de cases au dé |
| Étoile shopping | a acheté le plus d’objets en boutique |
| Étoile malchance (Misfortune) | est tombé le plus sur des cases rouges et malchance |
| Étoile lambin (Slowpoke) | a obtenu le plus petit total de dés |
| Étoile richesse (Rich) | a gagné le plus de pièces au total, dépenses comprises |
| Étoile cases Bowser | est tombé le plus sur des cases Bowser |

Les intitulés français ci-dessus sont des traductions de travail ; les noms officiels français n’ont pas été vérifiés. En mode pro, une seule étoile bonus, annoncée dès le début, parmi trois (événement, lambin, promeneur). Le nombre d’étoiles bonus en règles classiques n’est pas précisé ; Pocket Tactics signale une option « Classic Stars » débloquée au rang Argent, sans en décrire l’effet.

## Hasard et habileté

| Facteur | Hasard | Habileté ou décision |
|---|---|---|
| Déplacement | dé 1–10 | choix des carrefours, objets de dé (Dé sur mesure, multiples) |
| Étoiles | emplacement suivant, Chance Time, Boo, blocs cachés, coffre-fort (1 chance sur 81 au premier essai) | gestion des pièces, timing d’achat, pièges |
| Pièces | cases, événements à tirage (ruches, coffres, tombola) | mini-jeux, événements à décision (pêche à 15 pièces maximum, Mechakoopa) |
| Objets | roulette des cases Objet | mini-jeux d’objet (adresse), boutiques |
| Camarades | position d’apparition | face-à-face, dépassements |
| Fin de partie | étoiles bonus, souvent fondées sur des statistiques passives (lambin, malchance) | étoile mini-jeux, étoile shopping |

**Lecture** : en règles classiques, la décision finale dépend fortement de facteurs passifs (étoiles bonus de malchance, Chance Time). Le mode pro répond à une demande explicite de la frange compétitive : 12 tours, pas de Chance Time ni de blocs cachés, une seule étoile bonus connue d’avance, boutiques à stock limité, mini-jeux votés et jeux de pure chance retirés (TheSixthAxis). La presse française en fait un point fort (Actugaming). Les règles classiques gardent tout le chaos pour les familles.

## Mécaniques de rattrapage

- Case malchance : donne des pièces ou un objet au dernier, ou alourdit le joueur de pierres de lest ; en mode pro, elle donne toujours 7 pièces au dernier.
- Boutique « dernière place » des Galeries arc-en-ciel : 15 pièces offertes au dernier (30 avec un camarade).
- Chance Time : échanges de pièces ou d’étoiles entre joueurs tirés au sort, y compris l’échange de toutes les étoiles.
- Étoiles bonus lambin et malchance, qui récompensent les joueurs malheureux.
- Phase finale : événements qui redistribuent (pièces doublées, pièges pour tous).
- Koopathlon : les objets offensifs (Bloups, Kamek, Amp) visent le joueur classé juste devant ; le faux Bowser frappe le premier ; le Bill Ball porte plus loin selon le rang (Super Mario Wiki).

## Réglages de partie

| Réglage | Valeurs relevées | Source |
|---|---|---|
| Règles | Classiques ou pro (pro débloqué après une première partie selon Pocket Tactics) ; Tag Team et Frenzy dans Jamboree TV, où le mode pro est absent | Super Mario Wiki, Nintendo Everything |
| Nombre de tours | 10 au minimum ; 15, 20 et 30 cités par Shacknews ; liste exacte non vérifiée ; 12 fixes en mode pro, 5 en Frenzy | Shacknews, Tom’s Guide, Super Mario Wiki |
| Mini-jeux à mouvement | activés ou désactivés | Super Mario Wiki, Game Informer |
| Aide aux mini-jeux | désactivable (indisponible en matchmaking) ; contenu exact non documenté | Super Mario Wiki |
| Mini-jeux souris (Jamboree TV) | activés ou désactivés | Super Mario Wiki |
| Choix des mini-jeux | vote en mode pro ; option de vote en règles classiques selon Pocket Tactics | Super Mario Wiki, Pocket Tactics |
| Objet de départ (mode pro) | un au choix parmi 8 : Champignon, Dé tronqué, Warp Box, Tuyau, Clé sésame, Sifflet à Ultra-Chomp, Cellular Shopper, Piège pique 10 pièces (noms anglais quand le nom français n’est pas confirmé) | Super Mario Wiki |
| Difficulté de l’ordinateur, handicaps | non trouvé | |

## Durée d’une partie et d’un tour

| Format | Durée | Statut |
|---|---|---|
| 10 tours, règles classiques | environ 90 minutes | estimation affichée par le jeu, rapportée par Shacknews, Nintendo Wire et Tom’s Guide |
| 1 tour | environ 9 minutes | déduit de la ligne précédente |
| 12 tours (mode pro) | environ 108 minutes | extrapolation linéaire (estimation) |
| 15 tours | environ 135 minutes | extrapolation linéaire (estimation) |
| 20 tours | environ 180 minutes | extrapolation linéaire (estimation) |
| 30 tours | environ 270 minutes | extrapolation linéaire (estimation) |
| 5 tours (Frenzy, Jamboree TV) | environ 45 minutes | extrapolation linéaire ; la partie démarre avec deux événements de phase finale, donc peut-être plus dense |

**Décomposition estimée d’un tour de 9 minutes** (estimation de l’analyste, à valider par chronométrage) :

| Bloc | Durée estimée | Base |
|---|---|---|
| Mini-jeu de fin de tour, tout compris | 1 min 10 à 2 min 10 (≈ 1 min 40) | 43 s de jeu en moyenne + 35 à 80 s hors jeu ; voir [04-mini-jeux/durees.md](04-mini-jeux/durees.md) |
| Quatre déplacements avec événements | environ 6 à 7 minutes, soit 1 min 30 à 1 min 45 par joueur | reste du tour, une fois retirés le mini-jeu et les événements rares |
| Événements rares amortis (face-à-face, boss, duels, Chance Time, Bowser) | environ 0,5 à 1 minute par tour en moyenne | un face-à-face de 2 à 5 min tous les quelques tours ; Nintendo Wire signale des face-à-face de plus de cinq minutes |

En ligne avec des inconnus, chaque joueur dispose de 30 secondes pour jouer son tour (Super Mario Wiki), ce qui borne le temps de décision.

**Lecture pour Blink Party** : sur un tour de Jamboree, le mini-jeu ne représente qu’environ 20 % du temps ; le reste est du plateau, souvent passif pour trois joueurs sur quatre. C’est la principale source des critiques de rythme (voir [08-ux-ui.md](08-ux-ui.md)).

Sources : [sources.md](sources.md).
