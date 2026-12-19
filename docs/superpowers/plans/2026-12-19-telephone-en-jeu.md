# Plan — Téléphone pendant la partie : tout sur un écran, moins de texte (19 décembre)

**Statut au 19 décembre : livré, avec les écarts suivants : (1) le rang reste dans la barre fusionnée ; sous 400 px de large, le pseudo y est masqué visuellement et reste lu par les lecteurs d’écran ; (2) `.tel__corps` garde `overflow-y: auto` comme filet de sécurité, sans défilement attendu ; (3) les écrans des mini-jeux ne sont pas touchés, comme prévu, et devront suivre les mêmes règles plus tard.**

## Pourquoi

Rocma a joué un tour sur son téléphone. Sur l’écran « À toi de jouer » :

1. **Le bouton du dé est coupé en bas** : il faut faire défiler pour le voir en entier, alors que c’est la seule action importante.
2. **Une phrase inutile** : « Un objet si tu veux, puis le dé. Sans réponse, le dé part tout seul. » La barre de temps dit déjà qu’il faut se dépêcher.
3. **Une section vide qui prend la moitié de l’écran** : « Utiliser un objet ? (0 sur 3) » et trois cases « vide », alors que le joueur n’a aucun objet.
4. **Un grand trou vide** au milieu de l’écran.
5. **« Lancer le dé » coupé sur deux lignes** dans le disque.

Rocma ajoute : **la page est trop chargée et la hiérarchie des informations est mauvaise. Nulle part sur le téléphone on ne doit faire défiler, et tout doit rester aéré.** Ce lot traite donc tous les écrans du téléphone, sauf le lobby (refait par le lot précédent) et les écrans des mini-jeux, auxquels on ne touche pas aujourd’hui. Ces derniers devront suivre les mêmes règles plus tard.

## Règles pour tous les écrans du téléphone

Écrans concernés (aiguillage dans `apps/web/src/telephone/EcranTelephone.tsx`) :
- pendant la partie : `DeOrdre`, `MonTour`, `Route`, `AchatBlink`, `Station`, `Cible`, `ObjetGratuit`, `AttenteTour`, l’écran « Regarde la télé », l’onglet « Mes objets » et `RangFinal` (podium) ;
- hors partie : le profil (« Bienvenue à bord » et « Ton profil », `Profil.tsx`), l’écran du joueur retiré et l’écran « Tu as quitté la partie ».

1. **Trois niveaux, et rien d’autre.**
   - **Niveau 1, une seule chose principale** par écran, nettement plus grande que le reste : l’action à faire, dans la moitié basse, ou l’information à retenir, comme le résultat du dé.
   - **Niveau 2, le contexte** : un titre court en haut.
   - **Niveau 3, le secondaire**, petit et discret en `--c-brume` : temps restant, compteurs.

   Si un élément n’entre dans aucun niveau, on le retire.
2. **Aéré** : on gagne de la place en **retirant ou en repliant** des éléments, jamais en serrant les espaces ni en rapetissant les textes. Garder des espaces généreux (`--e-6` à `--e-8` entre les groupes).
3. **Aucun défilement vertical**, nulle part, avec l’en-tête et les onglets affichés, aux tailles 360 × 640, 375 × 667, 390 × 844 et 412 × 915, et dans la hauteur **visible** entre les barres du navigateur (Safari sur iPhone, Chrome sur Android) : `100dvh` (repli `100svh`), jamais `100vh`. Rocma a vu le bouton « C’est moi » du profil passer sous la barre du bas de Safari. Tailles visibles réelles à vérifier aussi : 390 × 664 et 430 × 732. En PWA installée, sans barres, respecter `env(safe-area-inset-top)` et `env(safe-area-inset-bottom)`. L’enveloppe du téléphone (`main.tel`) occupe `100dvh` : les barres gardent leur hauteur, et le corps prend le reste sans déborder.
4. **Pas de phrase qui explique un bouton évident**, ni de mode d’emploi. Au plus une ligne courte sous le titre, seulement si elle apprend quelque chose que l’interface ne montre pas déjà.
5. **On masque ce qui n’offre rien** : pas de section d’objets quand le joueur n’a aucun objet utilisable, pas de cases « vide » à choisir.
6. **L’action principale est toujours entière à l’écran**, et son libellé tient sur une ligne.
7. **Les minimums de `DESIGN.md` restent** : texte courant 17 px (15 px au plus petit), cibles de 48 × 48 px avec 8 px d’écart, bouton principal de 64 px, disque du dé de 200 px (à réduire seulement si 360 × 640 l’exige, jamais sous 160 px). Le jaune reste réservé au Blink.

## Système de mise en page, commun à tous les écrans (troisième retour de Rocma)

Rocma a trouvé le lobby « brouillon » : espace libre réparti au hasard, cartes de tailles inégales, marges bizarres. Le lobby a été corrigé selon ces règles. Tous les écrans du téléphone les suivent :

- **Zones ancrées** : la barre du haut, la zone haute (titre et contenu), l’espace libre, puis la zone basse (action principale). **L’espace libre se trouve à un seul endroit**, entre le contenu et l’action. Jamais de `space-between` ou `space-around` qui éparpille les blocs.
- **Les mêmes bords partout** : une marge latérale unique (`--tel-marge`, 20 px) sur laquelle tout s’aligne. Espacements verticaux pris dans l’échelle de `DESIGN.md`, toujours les mêmes d’un écran à l’autre : 24 px sous la barre du haut, 12 px entre un titre et son contenu, 8 px entre éléments d’une liste, 12 px avant l’action principale, puis 16 px plus `env(safe-area-inset-bottom)` sous elle.
- **Éléments d’une même liste strictement identiques** (hauteur, rayon, disposition interne), comme les cartes de joueurs du lobby : 64 px, pion de 40 px à gauche, texte au milieu, action de 48 × 48 px à droite.
- **Vérification** : sur chaque capture, les bords gauche et droit de chaque bloc tombent sur les mêmes verticales.

## La barre du haut pendant la partie

Aujourd’hui, trois bandeaux s’empilent en haut : l’en-tête (pion, pseudo), les compteurs avec leurs étiquettes « Blinks », « Pièces » et « Rang », puis le corps. Ils écrasent le titre.

- **Fusionner l’en-tête et les compteurs en une seule barre** pendant la partie : le pion et le pseudo à gauche, les compteurs à droite.
- **Les compteurs perdent leurs étiquettes** : l’icône du Blink et son nombre, l’icône de la pièce et son nombre, puis le rang écrit « 3e ». Les noms restent dans les étiquettes accessibles.
- La barre reste lisible, mais au niveau 3 : plus petite que le titre de l’écran.
- La classe `.tel__compteurs` reste sur le groupe des compteurs, car les tests de bout en bout la lisent.
- Le bouton de menu ajouté par le lot E (`2026-12-19-quitter-et-embarquement.md`) reste tout à droite de la barre fusionnée, intact et accessible.

## « À toi de jouer » (`MonTour`), précisément

- **Le titre** : « À toi de jouer ». La phrase d’explication disparaît.
- **Les objets** : la section n’apparaît que si le joueur a au moins un objet utilisable maintenant. Elle montre alors seulement ces objets, sous le titre court « Un objet avant le dé ? », sans compteur « 0 sur 3 » ni case vide.
- **Le dé** : disque de 200 px, entier, au centre de la moitié basse. Le libellé visible est « Lancer » sur une ligne ; l’étiquette accessible reste « Lancer le dé ».
- **Après le lancer** : le grand chiffre du dé, puis « Regarde la télé », comme aujourd’hui.
- **`DeOrdre`** suit les mêmes règles. Sa phrase « Le plus haut joue en premier… » se réduit à « Le plus haut commence ».

## Vérification

1. `npm run typecheck --workspace @blink/web`, `npm run lint --workspace @blink/web`, `npm run test --workspace @blink/web`.
2. Captures Playwright de chaque écran listé, aux quatre tailles, avec la vérification `document.scrollingElement.scrollHeight <= window.innerHeight`. Pour atteindre les écrans, jouer une vraie partie avec des bots et piloter les téléphones avec les aides de `tests/e2e/outils.mjs` (`piloterTour` avec `capturePhases`, `captureEtapes`, `jouerAction`). Regarder chaque capture.
3. Scénarios de bout en bout existants : `node tests/e2e/lancer.mjs` (tous) ; aucun ne doit régresser.
