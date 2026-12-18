# Everybody 1-2-Switch! : dossier d’analyse pour Blink Party

Jeu étudié : Everybody 1-2-Switch! (Nintendo, Nintendo Switch, 30 juin 2023), avec comparaisons ponctuelles au premier 1-2-Switch (2017).
Relevés effectués le 18 décembre 2026. Les codes entre crochets renvoient à [sources.md](sources.md).

## Sommaire

| Fichier | Contenu |
|---|---|
| [01-fiche-identite.md](01-fiche-identite.md) | Studio, éditeur, dates, prix, classifications, joueurs par mode et matériel |
| [02-concept-et-public.md](02-concept-et-public.md) | Pitch, piliers de design, public, positionnement, évolution depuis 1-2-Switch |
| [03-boucle-de-jeu.md](03-boucle-de-jeu.md) | Déroulé d’une partie, scoring, animateur, rattrapage, hasard, durée de session |
| [04-mini-jeux.md](04-mini-jeux.md) | Catalogue des 17 mini-jeux, durées mesurées et méthode, typologie, réception, décompte vérifié |
| ↳ [04-mini-jeux/joy-con-uniquement.md](04-mini-jeux/joy-con-uniquement.md) | 5 fiches détaillées |
| ↳ [04-mini-jeux/smartphone-uniquement.md](04-mini-jeux/smartphone-uniquement.md) | 4 fiches détaillées |
| ↳ [04-mini-jeux/joy-con-ou-smartphone.md](04-mini-jeux/joy-con-ou-smartphone.md) | 8 fiches détaillées |
| [05-modes-et-contenu.md](05-modes-et-contenu.md) | Tous les modes et options, contenu débloquable |
| [06-economie-et-progression.md](06-economie-et-progression.md) | Déblocages, rejouabilité, ce qui fait revenir ou décrocher |
| [07-controles-et-accessibilite.md](07-controles-et-accessibilite.md) | Joy-Con, smartphone, joueurs sans manette, accessibilité |
| [08-ux-ui.md](08-ux-ui.md) | Flux d’écrans, connexion des téléphones, explications, temps morts |
| [09-direction-artistique-et-audio.md](09-direction-artistique-et-audio.md) | Style visuel, animateur, voix, musique, feedback |
| [10-technique.md](10-technique.md) | Architecture du mode téléphone (faits et déductions), latence, limites |
| [11-business-et-marketing.md](11-business-et-marketing.md) | Modèle, prix, ventes, campagne, stratégie |
| [12-reception.md](12-reception.md) | Notes presse et joueurs, critiques récurrentes |
| [13-forces-faiblesses.md](13-forces-faiblesses.md) | Analyse SWOT |
| [14-enseignements-pour-blink-party.md](14-enseignements-pour-blink-party.md) | À reprendre, à éviter, opportunités, cibles chiffrées |
| [sources.md](sources.md) | URL consultées et apports de chaque source |

## Résumé exécutif

**Le produit.** Everybody 1-2-Switch! est un party game d’équipe co-développé par Nintendo EPD et NDcube, le studio des Mario Party [WIKI] [NDCUBE]. Il propose 17 mini-jeux courts et physiques, déclinés en plus de 40 variantes [NIN-JP] [SIL]. On y joue avec un Joy-Con par personne jusqu’à 8, ou avec son propre téléphone jusqu’à 100, après avoir scanné un QR code, sans application ni compte [NIN-JP-SOFT] [NTOWN-TEST]. Il est vendu 29,99 $, deux fois moins cher que le premier épisode [NIN-US] [NL-HANDS].

**La structure sans plateau.** Le mode principal oppose deux équipes dans une course à 3, 5 ou 7 victoires, pour une durée annoncée de 20, 40 ou 60 minutes [NL-TEST]. L’enjeu tient à une roulette de quatre jeux que l’équipe perdante arrête, à une carte chance qui aide l’équipe très en retard, et à un vote du meilleur joueur en fin de partie [NIN-JP] [4GAMER] [NTOWN-TEST]. L’animateur Horace, homme à tête de cheval, compose le programme, explique les règles et adapte les jeux à la pièce (bruit, déplacements, effectifs déséquilibrés) [NIN-JP] [GT].

**Ce qui fonctionne.** La connexion par navigateur est la réussite la plus citée par la presse [PS-TEST] [MNN]. Les meilleures épreuves sont celles qui exigent le téléphone : Photo couleur (photographier un objet de la couleur demandée) fait l’unanimité, Enchères se sert de l’écran privé pour cacher la valeur des lots [DT] [PS-TEST] [GT]. Les réglages de salon et la compensation d’effectif traitent des contraintes réelles que peu de jeux prennent en compte.

**Ce qui ne fonctionne pas.** Le rythme : présentations et tutoriels répétés, souvent impossibles à passer, plus longs que l’action [DT] [HG] [SIL]. Le contenu : sept mini-jeux sur dix-sept reprennent des jeux de cour jugés meilleurs en vrai [MNN]. L’effectif : le jeu perd son intérêt sous quatre joueurs [NL-TEST]. L’animateur divise. La critique est moyenne (Metacritic 54) et les ventes sont modestes là où elles sont connues : 3 320 boîtes au Japon en première semaine ; Nintendo ne publie pas de chiffre mondial [MC] [GEMATSU-FAMITSU].

**Durées.** Un mini-jeu occupe en moyenne **3 min 58 s** de cycle complet (médiane **3 min 55 s**), annonce, explication, partie et résultats compris, mesuré sur 16 segments de deux parties enregistrées [YT-P1] [YT-P2]. Le jeu effectif n’est chronométré nulle part ; il est estimé à **1 à 2 minutes** par mini-jeu. Les tournois dépassent leur durée annoncée en groupe réel : jusqu’à environ 40 minutes pour un format annoncé à 20 [NTOWN-TEST]. Méthode et limites dans [04-mini-jeux.md](04-mini-jeux.md#durées).

**Pour Blink Party.** Reprendre la connexion par QR code et navigateur, en la rendant plus tolérante (code de salle de secours, reprise après mise en veille). Ne garder que des mini-jeux qui ont besoin du téléphone. Faire du temps de jeu effectif la métrique de rythme : plus de la moitié du cycle en action, explication de 5 secondes pour un jeu déjà connu. Tester chaque épreuve à 3, 8 et 40 joueurs. Saisir les opportunités laissées ouvertes : jeu à distance, enjeu sur toute la soirée, contenu créé par l’organisateur, rôles pour les spectateurs. Détail dans [14-enseignements-pour-blink-party.md](14-enseignements-pour-blink-party.md).

## Chiffres clés

| Donnée | Valeur | Sources |
|---|---|---|
| Sortie | 30 juin 2023, toutes régions vérifiées (Japon, Amérique du Nord, Europe, Australie) | [NIN-JP] [NIN-US] [NIN-FR] [NIN-AU] |
| Annonce | 1er juin 2023 (2 juin en Europe et au Japon), un mois avant la sortie | [WIKI] [NL-JOYCON] |
| Développement | Nintendo EPD et NDcube ; édition Nintendo | [WIKI] |
| Prix de lancement | 29,99 $ ; 24,99 £ ; 29,99 € (eShop) ; 3 200 ¥ en téléchargement | [NIN-US] [NL-TEST] [NTOWN-TEST] [NIN-JP-SOFT] |
| Prix de 1-2-Switch (2017) | 49,99 $ ; 39,99 £ | [NL-HANDS] |
| Mini-jeux | 17 (28 dans 1-2-Switch) ; plus de 40 variantes | [NIN-JP] [PS-NEWS] [WIKI-12S] [SIL] |
| Répartition par contrôleur | 5 Joy-Con seul, 4 smartphone seul, 8 les deux | [PS-NEWS] |
| Joueurs | 2 à 8 avec Joy-Con ; 2 à 100 avec smartphones | [NIN-JP-SOFT] [NIN-US] |
| Format du tournoi | 20, 40 ou 60 min pour 3, 5 ou 7 victoires | [NL-TEST] [MNN] |
| Cycle moyen d’un mini-jeu | 3 min 58 s (médiane 3 min 55 s, n = 16 segments) | calcul sur [YT-P1] [YT-P2] |
| Jeu effectif par mini-jeu | 1 à 2 min (estimation) | méthode dans [04-mini-jeux.md](04-mini-jeux.md#durées) |
| Metacritic (relevé du 18/12/2026) | 54/100, 28 critiques ; utilisateurs 5,1/10, 69 notes | [MC] |
| OpenCritic (relevé du 18/12/2026) | 56 ; 26 % de critiques qui recommandent ; 27 critiques | [OC] |
| Metacritic de 1-2-Switch | 58 | [WIKI-12S] |
| Ventes Japon, première semaine | 3 320 boîtes (Famitsu, 26/06-02/07/2023) | [GEMATSU-FAMITSU] |
| Ventes mondiales | non trouvé (non publiées par Nintendo) | [NIN-IR] |
| Ventes de 1-2-Switch | 3,74 millions au 31/12/2022 | [WIKI-12S] |
| Classifications | PEGI 3 ; ESRB E ; CERO A | [NIN-FR] [NIN-US] [NIN-JP] |

## Conventions

- « Non trouvé » : l’information a été cherchée sans résultat vérifiable. Aucune valeur n’a été devinée.
- « Estimation » : valeur calculée par l’analyste, avec sa méthode à côté.
- « Déduction » : conclusion tirée de faits sourcés, sans confirmation directe.
- Noms des mini-jeux : nom français relevé quand il existe (Nintendo Canada ou presse française), nom anglais officiel entre parenthèses. La version française européenne du jeu n’a pas pu être consultée ; plusieurs noms français restent à confirmer en jeu.
