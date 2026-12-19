# Plan — Lobby de la télé refait en « quai d’embarquement » (19 décembre)

**Statut au 19 décembre : livré, avec les écarts suivants : (1) le QR code fait 432 px, et non 456 ; (2) la ligne des réglages (« 60 min · Fête · fin vers … ») est revenue sur la télé, en discret, sous la ligne d’état, qui ne porte donc plus l’heure de fin (`ligneEtatLobby(nbJoueurs, pseudoCapitaine)`) ; (3) `pret` part une fois le quai dessiné, et le plateau se construit ensuite par tranches ; (4) un écran de chargement avec rideau en paupières couvre le lobby jusqu’à `pret` (repli HTML après 25 s), au lieu du seul fond `Ciel` ; (5) l’argument `--demo-lobby-8` s’ajoute à `--demo-lobby`.**

## Pourquoi

Rocma a regardé le lobby actuel sur sa télé. Trois reproches :

1. **Trop de texte.** On compte environ 25 éléments de texte : titre, code, adresse, « 60 min · 2 tours · fin vers… », « Fête, avec rattrapage », « Il faut 3 participants au moins », douze catégories de Blinks filants et huit « place libre ».
2. **Un bug du QR code.** Le bandeau de durée recouvre le bas du QR code, dont un des trois carrés de repère, et le début de l’adresse : un téléphone ne peut plus le lire. Le QR fait 360 px, alors que `DESIGN.md` exige 420 px au moins.
3. **Ça ne fait pas jeu.** C’est une page web posée sur un fond étoilé.

Le lobby est refait de zéro. Aujourd’hui, on ne travaille que sur le socle : on ne touche pas aux mini-jeux.

## Décisions (fixées)

- **Hybride Godot et Next.** La scène est dessinée par Godot : l’iframe du plateau est déjà chargée pendant le lobby, il suffit de l’afficher. Le QR code, le code et les rares textes restent en HTML par-dessus : un QR net et lisible tout de suite, avant même que Godot ait fini de charger (4 à 5 s), et des textes que les tests de bout en bout savent lire.
- **L’idée de jeu : le quai d’embarquement.** Une navette attend sur un quai flottant du ciel de poche. Chaque joueur qui rejoint la partie voit son pion tomber du ciel sur un des huit emplacements d’embarquement, avec son pseudo, et le Blink fait un clin d’œil. Les places vides sont des emplacements éteints, sans texte.
- **Retirés de la télé** : la liste des Blinks filants (elle gâche la surprise de la fin), la pastille de durée et de tours, la pastille du préréglage (les réglages sont sur le téléphone du Capitaine), la phrase « Il faut 3 participants au moins » et les huit « place libre ». Le bug « 1 tours » disparaît avec la pastille.
- **Gardés à la télé, et rien d’autre** : le logo, la consigne « Scanne pour embarquer », le QR code, le code de partie, l’adresse courte et une seule ligne d’état (voir plus bas), qui garde l’heure de fin estimée demandée par le PRD.
- **Le son reste à Next** pendant le lobby, comme aujourd’hui : `musique_lobby` en boucle et `rejoindre` à chaque arrivée. Godot ne joue aucun son pendant le lobby.
- Pas de nouveau message dans le pont : Godot construit le quai à partir de l’`etat` qu’il reçoit déjà, quand `etat.phase == "lobby"`.

## Contrat partagé entre les deux lots

Canevas de 1920 × 1080 (l’iframe et la couche HTML sont mises à l’échelle de la même façon).

| Zone | Rectangle (x, y) | Qui dessine quoi |
| --- | --- | --- |
| Colonne gauche | x 96 → 816, y 54 → 1026 | Next : logo horizontal, puis une carte avec la consigne, le QR code, le code et l’adresse |
| Bandeau haut droit | x 864 → 1824, y 54 → 150 | Next : la ligne d’état, 44 px |
| Coin bas droit | x ≥ 1560, y ≥ 950 | Next : le bouton du son, qui existe déjà |
| Scène utile | x 864 → 1824, y 170 → 930 | Godot : navette, Blink, huit emplacements, pions et pseudos |
| Tout le reste | — | Godot : décor calme seulement (fond, lointain, étoiles), rien qui attire l’œil |

Règles de `DESIGN.md` à respecter par les deux lots :

- fond uni `--c-outremer` `#14206E`, aucun dégradé, aucun néon, aucun violet en fond, aucune ombre floue, aucun flou ;
- le jaune `#FFD23F` uniquement sur le Blink ;
- tout texte télé à 36 px au moins (à l’échelle 1920 × 1080), texte sur une couleur de joueur en `--c-nuit` ;
- au plus 40 étoiles qui scintillent à l’écran, Next et Godot confondus ;
- délais irréguliers, une seule chose importante en mouvement à la fois ;
- clin d’œil du Blink : 470 ms (fermeture 90, tenue 120, ouverture 260) ; rebond `cubic-bezier(0.34, 1.56, 0.64, 1)`, sortie `cubic-bezier(0.22, 1, 0.36, 1)` ;
- tout s’arrête sous `prefers-reduced-motion` côté Next ; côté Godot, le réglage « basse » coupe ombres et contours ;
- aucun élément de Nintendo ou d’un autre jeu ; textes en français, espace insécable `U+00A0` avant « : ; ! ? ».

## Lot A — Godot : la scène du quai

Dossier : `apps/plateau-godot/` uniquement. Lire d’abord `apps/plateau-godot/CLAUDE.md` (règles GDScript 4, rendu, vérification).

### Fichiers

- `scenes/lobby/Quai.tscn` et `scripts/lobby/quai.gd` (la scène et son assemblage) ;
- `scripts/lobby/places_quai.gd` : la logique pure d’attribution des emplacements, testable sans rendu ;
- `tests/test_quai.gd` (GUT) ;
- les modifications nécessaires dans `scripts/plateau/plateau.gd` et `scripts/partie/partie.gd` pour montrer le quai pendant la phase `lobby` et le plateau sinon.

### Comportement

1. **Affichage selon la phase.** Quand `etat.phase == "lobby"`, le quai est visible et le plateau masqué (il reste chargé, pour basculer vite). Pour toute autre phase, le quai est masqué ou libéré et le plateau revient comme aujourd’hui. La bascule vers le plateau attend 220 ms après la réception de l’état, la durée de fermeture des paupières de Next, pour se faire dans le noir. Le retour au lobby depuis le podium remontre le quai avec les joueurs déjà présents.
2. **Emplacements.** Huit emplacements dans la scène utile, en arc ou sur deux rangées devant la navette. Un emplacement vide est un disque `--c-releve` cerclé de `--c-trait`, sans texte. Un emplacement occupé prend un anneau de la couleur du joueur. L’attribution est stable par identifiant de joueur : un nouveau joueur prend le premier emplacement libre ; un joueur qui part libère le sien sans décaler les autres.
3. **Premier état reçu** (chargement ou rechargement de la télé) : les pions déjà présents sont posés directement, sans animation d’arrivée.
4. **Arrivée** (un identifiant absent de l’état précédent) : le pion, créé avec `Pion.configurer(astre, couleur)` comme dans `plateau.gd`, tombe d’en haut sur son emplacement en 600 ms environ avec un rebond, puis son pseudo apparaît (`afficher_pseudo`). Le Blink fait un clin d’œil. Si plusieurs joueurs arrivent en même temps, ils tombent l’un après l’autre, avec 350 à 600 ms d’écart irrégulier.
5. **Départ** (un identifiant disparu) : le pion monte et s’efface en 500 ms, l’emplacement redevient vide.
6. **Joueur déconnecté** (`connecte == false`) : pion à 40 % d’opacité et mention « en orbite » sous le pseudo, jamais retiré.
7. **Capitaine** (`etat.capitaineId`) : une petite casquette simple sur son pion (demi-sphère `--c-lampe` et visière `--c-nuit`), qui suit le capitaine s’il change.
8. **Navette** : réutiliser le modèle de navette du plateau (`scripts/plateau/navettes.gd`), en plus grand, posée à l’arrière du quai, porte ouverte. Elle ne décolle pas dans ce lot.
9. **Le Blink** : réutiliser l’œil du Blink existant (voir `scripts/scenes_speciales/scene_achat_blink.gd` ou la case Blink). Il flotte au-dessus de la navette, cligne à chaque arrivée et, au repos, toutes les 4 à 9 s au hasard. C’est le seul élément jaune.
10. **Vie au repos** : les pions attendent avec `attente(true)` ou un léger balancement, déphasés pour ne jamais bouger ensemble. Caméra fixe en trois quarts, avec au plus une très lente oscillation (1,5° sur 12 s). Pas de zoom.
11. **Décor** : quai flottant avec le shader toon et le contour du plateau, couleurs de décor `--d-*`, quelques éléments des kits Kenney déjà présents dans `assets/tiers/kenney/`. Fond uni outremer, 40 étoiles au plus.
12. **Pseudos lisibles** : 36 px au moins à l’écran en 1920 × 1080.
13. **Aucun son pendant le lobby** : dans `partie.gd`, la branche `"lobby"` de `_musique()` coupe la musique au lieu de jouer `musique_lobby` (c’est Next qui la joue). Ne pas appeler `Sons.jouer` depuis le quai.

### Mode démo pour vérifier

Ajouter l’argument `--demo-lobby`, sur le modèle de `--demo` et `--video-station` dans `plateau.gd`. Il simule une suite d’états de lobby avec `Pont.simuler_message` :

- t = 0 s : aucun joueur ;
- arrivées à 1,0 ; 2,3 ; 2,9 ; 4,6 ; 6,1 et 7,4 s (six joueurs, astres et couleurs tous différents, pseudos de 4 à 12 caractères), le premier est capitaine ;
- à 9,0 s, le troisième joueur se déconnecte ;
- à 10,5 s, le cinquième joueur quitte la partie ;
- à 12,0 s, passage à la phase `ordre_passage` (retour au plateau).

### Vérification (obligatoire)

1. Tests GUT : `godot --headless --path apps/plateau-godot -s addons/gut/gut_cmdln.gd -gdir=res://tests -gexit`. Nouveaux tests dans `tests/test_quai.gd` : `attribution_stable_par_id`, `nouvel_id_une_seule_arrivee`, `depart_libere_l_emplacement_sans_decaler`, `premier_etat_sans_animation`, `casquette_suit_le_capitaine`, `deconnecte_a_40_pour_cent`, `phase_suivante_masque_le_quai`. Tous les tests existants doivent encore passer.
2. Captures : `ARGS_SCENE="--demo-lobby" bash apps/plateau-godot/outils/capturer.sh res://scenes/plateau/Plateau.tscn --serie /tmp/quai 0.5,3,7.6,9.5,11,12.8` (le mode `--serie` passe `--serie=<base>:<instants>` à la scène, voir `scripts/outils/capture.gd`), puis **regarder chaque image** : rien d’important à gauche de x 864 ni au-dessus de y 170, pseudos lisibles, emplacements vides visibles, une seule chose en mouvement, aucun jaune hors du Blink.
3. Export web : `npm run plateau:exporter`.

## Lot B — Next : la couche HTML et l’intégration

Dossiers : `apps/web/src/` et, si besoin, `tests/e2e/`. Ne pas toucher à `apps/plateau-godot/` ni à `apps/web/public/plateau/` (l’export Godot).

### Fichiers

- `apps/web/src/tele/Lobby.tsx`, réécrit ;
- `apps/web/src/lib/lobby.ts`, avec la fonction pure de la ligne d’état, et `apps/web/src/lib/lobby.test.ts` ;
- `apps/web/src/tele/PlateauGodot.tsx` et `apps/web/src/tele/Tele.tsx`, pour afficher l’iframe pendant le lobby ;
- la feuille de style où vivent les classes `lobby__*` (la trouver avec une recherche), nettoyée.

### Comportement

1. **Colonne gauche** (x 96 → 816) :
   - le logo en variante `horizontal` (composant `Logo` de `apps/web/src/da`) ;
   - une carte `--c-releve` (rayon 32 px, bordure 3 px `--c-trait`, aucune ombre floue) avec, de haut en bas : la consigne « Scanne pour embarquer » (44 px), le QR code, « ou tape le code » (36 px), le code (150 px, Atkinson Hyperlegible Mono 700, classe `bp-code` gardée) et l’adresse courte (44 px).
   - Le tout doit tenir dans la colonne sans rien chevaucher. Si la hauteur manque, réduire les espacements, jamais le QR sous 432 px ni le code sous 150 px.
2. **QR code** : en SVG (`QRCode.toString(lien, { type: "svg", margin: 4, errorCorrectionLevel: "M" })`), affiché à 456 px de côté, noir sur blanc, marge blanche de 4 modules comprise. Rien ne doit le recouvrir.
3. **Ligne d’état** (bandeau haut droit, 44 px, `--c-lampe`, une seule ligne) calculée par une fonction pure `ligneEtatLobby(nbJoueurs, pseudoCapitaine, heureFinEstimee)` :
   - moins de 3 joueurs : « Encore 2 joueurs pour décoller », « Encore 1 joueur pour décoller » (pluriel exact) ;
   - 3 joueurs ou plus : « <pseudo du Capitaine> peut lancer la partie », ou « Le Capitaine peut lancer la partie » sans pseudo ;
   - suivi de « · fin vers 11 h 51 » quand `heureFinEstimee` existe (réutiliser `formaterHeure`).
   Tests dans `lobby.test.ts` (0, 1, 2, 3 et 8 joueurs ; sans pseudo ; sans heure de fin).
4. **Iframe Godot pendant le lobby** : `PlateauGodot` devient visible pendant le lobby **seulement quand le plateau a envoyé `pret` et n’est pas en erreur**, avec un fondu d’opacité de 400 ms. Avant, on voit le fond `Ciel` actuel. Le message « Chargement du plateau… » ne s’affiche jamais pendant le lobby. `PlateauGodot` expose `pret` et `erreur` à `Tele.tsx` par une prop de rappel.
5. **Repli si Godot n’est pas prêt ou en erreur** : dans la scène utile, une rangée simple des pions présents (composant `Pion` existant, 120 px), avec pseudo et casquette du Capitaine. Elle disparaît dès que Godot est prêt.
6. **Accessibilité et tests** : garder la classe `.lobby` sur la racine. Garder une liste des joueurs à bord, masquée visuellement mais lue par les lecteurs d’écran, avec la classe `.lobby__liste` : les tests de bout en bout s’en servent.
7. **Son** : inchangé. `jouerSon("rejoindre")` à chaque arrivée, `musique_lobby` dans `Tele.tsx`.
8. **Nettoyage** : supprimer le code et les styles devenus inutiles (durée, préréglage, Blinks filants, places libres), après avoir vérifié par une recherche qu’ils ne servent nulle part ailleurs.

### Vérification (obligatoire)

1. `npm run typecheck --workspace @blink/web`, `npm run lint --workspace @blink/web`, `npm run test --workspace @blink/web`.
2. La pile de développement tourne déjà dans Docker (site sur `http://localhost:3000`, rechargement à chaud). Avec Playwright, déjà installé, écrire un script jetable **hors du dépôt** qui ouvre la télé en 1920 × 1080 puis fait rejoindre 0, 2 et 5 joueurs (pages `/j/<CODE>` ; s’inspirer des aides de `tests/e2e/outils.mjs`). Prendre une capture à chaque étape et **regarder les images** : QR entier avec sa marge blanche, rien qui se chevauche, ligne d’état juste.
3. Tests de bout en bout du lobby : `node tests/e2e/lancer.mjs rechargement-tele reconnexion-telephone`.

## Hors périmètre aujourd’hui

- Le décollage de la navette au lancement de la partie (on pourra l’ajouter après) ;
- l’écran du téléphone ;
- les mini-jeux.

## Ordre

Les lots A et B sont indépendants, car ils ne touchent pas les mêmes fichiers ; ils peuvent avancer en même temps. Une fois les deux terminés : export Godot, rechargement de la télé, revue complète (captures, `/slop-check`) et essai par Rocma sur sa télé.
