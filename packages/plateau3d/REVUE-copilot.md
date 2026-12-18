# Revue senior — `packages/plateau3d`

## Suivi

Toutes les corrections demandées ont été appliquées en conservant strictement l’API publique (`Plateau3D`, `PropsPlateau3D`, `QualitePlateau3D`, exports de `src/index.ts` et `src/demo/etat-exemple.ts`).

### Points « Important » et « Dix corrections les plus utiles »

1. **Livraison fiable et unique de `onEvenementsJoues` (`src/hooks/useFileEvenements.ts`) — Corrigé.**
   Suppression du `window.setTimeout(0)` annulable : les événements sans étape animée (ou reçus sous `prefers-reduced-motion`) sont désormais notifiés de façon synchrone dans l’effet après enregistrement dans `idsTraitesRef`, et s’ils arrivent pendant un lot animé ils sont rattachés à `lot.ids` pour être notifiés dans l’ordre à la fin du lot. Le nettoyage de `idsTraitesRef` préserve les identifiants appartenant au lot en cours, garantissant une notification unique même en Strict Mode ou lors de changements de référence de props.
2. **Application immédiate de l’état final sous `prefers-reduced-motion` (`src/hooks/useFileEvenements.ts`) — Corrigé.**
   Ajout de `appliquerEtatFinalEtapes` qui renseigne immédiatement `positionsOverride` et `caseBlinkOverride`, vide les états transitoires (`deplacements`, `popupsPieces`, `blinkPrincipal`, `blinksVoles`, `pulsesCases`) et met à jour `positionsEffectives` et `caseBlinkOverride`. Lorsqu’un lot était déjà en cours au moment où `reducedMotion` passe à `true`, ses étapes restantes sont finalisées aussitôt et le lot est notifié une fois. `avancerAnimations` ignore les frames lorsque `reducedMotion` est actif.
3. **Répartition des pions pendant les déplacements simultanés (`src/hooks/useFileEvenements.ts`, `src/composants/Pion.tsx`, `src/Plateau3D.tsx`) — Corrigé.**
   Lors du démarrage d’une étape `deplacement`, `useFileEvenements` calcule la rosace de départ et la rosace de destination en tenant compte des occupants stationnaires et des arrivants dans l’ordre d’arrivée (`indexDepart`/`totalDepart`, `indexArrivee`/`totalArrivee`), et publie `positionsEffectives` afin que les pions stationnaires glissent vers leur nouvelle place. `Pion` interpole progressivement le décalage `(dx, dz)` et l’échelle de la rosace de départ vers la rosace de destination tout au long du trajet.
4. **Étiquettes et panneau groupé pour 4 à 8 joueurs (`src/composants/Etiquette.tsx`, `src/composants/Pion.tsx`, `src/Plateau3D.tsx`, `src/constantes-3d.ts`) — Corrigé.**
   `decalageRosace` applique désormais les placements prescrits par `05-joueurs.md` (notamment l’arc pour 3 pions et la couronne à 70 % pour 4 à 8). Pour 2 ou 3 occupants, chaque pion conserve sa pastille étagée de `58 px` (`indexSurCase * 58`). À partir de 4 occupants, les pastilles individuelles sont masquées (`masquerPseudo`) et remplacées par `<PanneauCasePartagee>` : un panneau nuit à 94 % d’opacité (`rgba(14, 22, 82, 0.94)`) listant verticalement les pastilles dans l’ordre d’arrivée, positionné vers l’intérieur du plateau et relié à la case par un trait lampe (les éventuels popups `+3`/`−3` restent affichés individuellement au-dessus du pion concerné).
5. **Calibrage 1920×1080 et lisibilité télé à 3 m (`src/constantes-3d.ts`, `src/composants/Etiquette.tsx`, `src/composants/Blink.tsx`, `src/composants/Liens.tsx`) — Corrigé.**
   Les cases ont été agrandies (`RAYON_CASE = 0.64`, `RAYON_CASE_BLINK = 0.85`), les pions mis à l’échelle (`ECHELLE_PION_BASE = 1.2`, `ECHELLE_BLINK_BASE = 1.32`) et la caméra recalibrée (`CAMERA_POSITION = [0, 21.8, 12.6]`, `CAMERA_CIBLE = [0, 0.2, 0.5]`, `CAMERA_FOV = 41`) pour agrandir sensiblement la projection des cases tout en conservant le plateau complet à l’écran. Les textes HTML dans `Etiquette.tsx` passent à `36 px` pour les pseudos et la mention « en orbite », et `44 px` (`Unbounded` 800) pour les popups `+3`/`−3`. *Note :* l’espacement géométrique natif entre `N1b` et `N2a` dans `@blink/shared` (`0.0434` normalisé) reste très serré, ce qui peut provoquer un léger effleurement visuel des cases de navette à cette échelle sans affecter les 24 cases de l’anneau.
6. **Réduction des draw calls (`src/composants/Liens.tsx`, `src/composants/Cases.tsx`, `src/composants/Navettes.tsx`, `src/composants/Ciel.tsx`, `src/composants/Blink.tsx`, `src/composants/Pion.tsx`) — Corrigé.**
   - `Liens.tsx` : passage de ~168 meshes individuels à 4 `InstancedMesh` (rubans, pointillés, disques, flèches).
   - `Cases.tsx` : regroupement des cases par `typeEffectif` via `InstancedMesh` (contour, corps, symbole), `InstancedMesh` unique pour les emplacements Blink inactifs, fusion des 8 rayons Blink en une seule géométrie et boucle `useFrame` centralisée ne mettant à jour que les cases en cours de pulsation.
   - `Navettes.tsx` : regroupement des balises lumineuses en 2 `InstancedMesh` (actives / éteintes).
   - `Ciel.tsx` : étoiles à 8 rais regroupées en 1 `InstancedMesh`.
   - `Blink.tsx` : fusion des 3 cils en une seule géométrie.
   - `Pion.tsx` : fusion par astre des contours d’yeux + pupilles, des sclères, des paupières et des détails multi-parties (`satellite`, `caillou`, `comete`).
7. **Profil `qualite="basse"` réellement allégé (`src/Plateau3D.tsx`, `src/composants/Ciel.tsx`, `src/composants/Planete.tsx`, `src/composants/Cases.tsx`, `src/composants/Blink.tsx`, `src/composants/Pion.tsx`, `src/composants/Navettes.tsx`) — Corrigé.**
   En `qualite="basse"`, le DPR est plafonné à `1` (contre `[1, 1.5]` en haute), l’antialiasing est désactivé, `Ciel` passe de 140 à 60 étoiles (et de 6 à 3 étoiles à 8 rais, sans scintillement), `Planete` et `Navettes` réduisent le nombre de segments/carottes, et toutes les animations ambiantes (balancement des pousses, rotation des rayons Blink, flottement/clin d’œil du Blink au repos, clignement des pions au repos) sont coupées tout en conservant les animations d’événements de jeu.
8. **Zéro allocation dans les boucles `useFrame` (`src/constantes-3d.ts`, `src/composants/Pion.tsx`, `src/composants/Blink.tsx`, `src/composants/Cases.tsx`, `src/hooks/useFileEvenements.ts`) — Corrigé.**
   Ajout de `ecrirePositionMonde` et `ecrireDecalageRosace` sans allocation. `Pion`, `Blink`, `BlinkVole` et `Cases` réutilisent des `Vector3` / `Object3D` en `useRef`/`useMemo` mutés en place (`set`, `copy`, `lerp`). `Blink` pré-indexe les joueurs par `id` via `useMemo` (`joueursParId`), et `avancerAnimations` itère sur `anim.deplacements` avec `for ... in` sans créer de tableau intermédiaire.
9. **Cycle de vie et `dispose()` des ressources Three.js (`src/utils/ressources.ts`, `src/Plateau3D.tsx`, `src/utils/geometries.ts`, `src/utils/textures.ts`, composants) — Corrigé.**
   Création d’un gestionnaire de bail (`acquerirRessourcesPlateau` / `enregistrerNettoyageCache`) qui libère explicitement par `.dispose()` toutes les géométries, matériaux et `CanvasTexture` en cache lors du démontage final (avec délai anti-faux-positif compatible React Strict Mode). Les ressources créées localement dans les `useMemo` des composants sont également libérées via `useAutoDispose`.
10. **Décor complet du Potager de Saturne (`src/composants/Planete.tsx`) — Corrigé.**
    Ajout de l’arrosoir en orbite (cuve, anse, bec verseur, pomme et deux gouttes statiques, contours nuit, géométries fusionnées) et de l’épouvantail-satellite (mât, traverse, tête ambre, chapeau conique, deux panneaux solaires latéraux et antenne sommitale, contours nuit). Les deux silhouettes restent statiques : seule l’animation lente des pousses (`±4°` en `3 s`) est conservée.

### Points « Mineur » et vérification Next.js 16

- **Injection CSS dans le rendu (`src/composants/Etiquette.tsx`) — Corrigé.** `assurerStylePopup()` a été déplacé du corps de rendu vers `useInsertionEffect`.
- **Compatibilité Next.js 16 (`next/dynamic` avec `ssr: false`) — Vérifié.** Aucun accès à `window` ou `document` n’a lieu au chargement des modules (`typeof window/document` dans `useReducedMotion`, `useInsertionEffect` et `obtenirTextureCase` uniquement). `Plateau3D.tsx` conserve `"use client"`, `apps/web/next.config.ts` transpile `@blink/plateau3d`, et la signature de `Plateau3D` est compatible avec `next/dynamic` (`ssr: false`) dans un composant client.

---

**Bilan :** le paquet compile et n’accède pas à `window` au chargement du module. Aucun blocage absolu relevé, mais plusieurs défauts importants touchent la livraison des événements, le mode réduit, la lisibilité à la télévision et le budget de rendu.

## Points relevés

### Important — `onEvenementsJoues` peut ne jamais être appelé

`packages/plateau3d/src/hooks/useFileEvenements.ts:148-166,183` marque les identifiants comme traités avant de programmer un `setTimeout(0)`, puis annule ce timer au nettoyage de l’effet. Si `evenements` reçoit une nouvelle référence, ou si `reducedMotion` change avant le timer, le callback est annulé mais les identifiants restent dans `idsTraitesRef` : le prochain effet les filtre et ne notifiera plus le parent. Le cas concerne aussi les événements sans étape animée.

**Correctif :** garder les identifiants dans un lot/timer annulable jusqu’à la notification effective, puis les marquer traités; ou notifier de façon synchrone dans l’effet sans timer. Garantir une notification unique même en cas de changement de props et en Strict Mode.

### Important — `prefers-reduced-motion` n’affiche pas toujours l’état final immédiatement

Dans `useFileEvenements.ts:153-166`, le chemin réduit ne fait qu’appeler le callback; il ne renseigne ni `positionsOverride`, ni `caseBlinkOverride`. Pour un lot déjà lancé, `avancerAnimations` continue à attendre ses durées (`:323-372`) alors que `Pion.tsx:230-258` et `Blink.tsx:203-286` sautent certaines interpolations. Un changement de préférence au milieu d’un lot peut donc laisser les objets à leur ancienne position jusqu’à la fin du timer, et l’état final dépend de la rapidité de mise à jour de `etat`.

**Correctif :** sur activation de la préférence, terminer immédiatement les étapes en cours, appliquer les positions/case Blink finales depuis les événements, vider les états transitoires et notifier chaque lot une fois. Appliquer le même chemin immédiat aux lots reçus lorsque la préférence est déjà active.

### Important — les pions peuvent se superposer pendant un déplacement simultané

`Plateau3D.tsx:73-87,112-126` calcule les indices de rosace à partir des positions de l’état courant. Pendant l’animation, `Pion.tsx:230-248` interpole tous les pions vers le centre des cases du chemin sans décalage de rosace (et leur donne la même échelle). Des joueurs venant de cases différentes et arrivant sur la même case se confondent; le chevauchement peut persister jusqu’à la mise à jour de l’état public.

**Correctif :** calculer les occupants de destination pour le lot de déplacements et appliquer un décalage progressif vers leurs emplacements de rosace; à défaut, répartir les pions à l’arrivée avant la fin de l’animation.

### Important — étiquettes et rosace incomplètes pour 4 à 8 joueurs

`constantes-3d.ts:94-101` réduit les pions à 70 %, mais `Plateau3D.tsx:112-126` continue de créer une étiquette HTML par joueur, sans panneau récapitulatif. `Pion.tsx:208-212` ne décale ces étiquettes que de `(indexSurCase % 3) * 26` px : à partir de quatre occupants, plusieurs pseudos ont exactement le même décalage, et les premiers sont déjà trop proches. Cela contredit `DESIGN.md:98-99` et `direction-artistique/05-joueurs.md:63-65`, qui demandent un panneau nuit de pseudos pour 4–8 joueurs et un étagement de 58 px pour deux ou trois.

**Correctif :** garder les pseudos individuels pour 2–3 occupants avec les offsets de la référence; à partir de 4, afficher la liste de pseudos dans un panneau unique relié à la rosace, plutôt que huit `Html` superposés.

### Important — taille des cases et du texte trop faible pour la télé

`constantes-3d.ts:56-57` donne aux cases un diamètre monde de `0.68` (Blink `0.88`), tandis que la caméra est définie en `Plateau3D.tsx:159-167`; avec le cadrage 1080p prévu, une case standard est projetée à environ 35–40 px, loin des 96 px de `DESIGN.md` et `06-plateau-et-cases.md:44`. Les textes sont sans ambiguïté sous-dimensionnés : `Etiquette.tsx:131,158,177` utilise 16, 14 et 11 px, contre le minimum télé de 36 px (`DESIGN.md:70,98`).

**Correctif :** calibrer la projection sur une capture 1920×1080 et augmenter l’échelle monde des cases/pions ou réduire le champ de vue en conservant tout le plateau à l’écran; dimensionner les pseudos et mentions à au moins 36 px à la résolution de référence.

### Important — trop de draw calls pour un navigateur de télé peu puissant

`Liens.tsx:58-62,107-125` crée un mesh par tiret et par segment. Le plateau fourni compte 24 liens d’anneau : cela représente environ 90–100 meshes de tirets, auxquels s’ajoutent rubans et flèches. `Cases.tsx:216-242` rend au moins trois meshes par case, les rayons et les marqueurs en plus; chaque pion ajoute plusieurs meshes pour silhouette, yeux et détails (`Pion.tsx:330-371`). Le total peut ainsi atteindre plusieurs centaines de draw calls, avant les navettes et le décor. Les huit `<Html>` maximum (`Etiquette.tsx:95`) ajoutent aussi du travail DOM, mais ne sont pas le poste principal.

**Correctif :** instancier ou fusionner les tirets/rayons et les détails répétitifs; regrouper les meshes de cases par géométrie/matériau, et mesurer les draw calls sur le matériel cible. Aucun post-traitement ni ombre coûteuse n’a été trouvé.

### Important — `qualite="basse"` ne réduit presque pas le coût

`Plateau3D.tsx:159-163` conserve un DPR maximal de 1,5 et ne désactive que l’antialiasing. Les 140 étoiles, toutes les géométries, les animations du décor/pions/Blink et les draw calls restent identiques; seul le scintillement des étoiles est déjà coupé (`Ciel.tsx:125-128`).

**Correctif :** plafonner le DPR à 1 en basse qualité et prévoir un vrai profil bas coût (moins de segments/éléments décoratifs et animations ambiantes désactivées), tout en gardant les événements de jeu lisibles.

### Important — allocations répétées dans les boucles `useFrame`

`Pion.tsx:242-256,278-282` crée plusieurs `Vector3` par pion et par image; `Blink.tsx:18-22,123-129,194-286` en crée également lors des calculs de position dans ses boucles. Ces allocations génèrent du travail de ramasse-miettes continu sur les téléviseurs peu puissants.

**Correctif :** conserver des vecteurs temporaires dans des `useRef`/objets réutilisables et les mettre à jour avec `set`, `copy` et `lerp`; éviter aussi les recherches de joueur répétées dans chaque frame en préindexant les positions.

### Important — ressources Three.js mises en cache sans cycle de libération

Les géométries sont conservées dans des caches module (`utils/geometries.ts:67-73,148-180,373-407`), les matériaux dans `Cases.tsx:34-55` et `Pion.tsx:48-68`, et les `CanvasTexture` dans `utils/textures.ts:5-6,235-240`. Aucun de ces caches n’expose de nettoyage ni de `dispose()`. Les textures ne sont notamment pas libérées par la seule destruction du matériau qui les référence; le démontage du plateau ou les navigations laissent donc des ressources GPU/CPU retenues par les caches.

**Correctif :** établir un propriétaire de ressources avec nettoyage explicite des textures, matériaux et géométries au démontage final, sans détruire les ressources encore partagées; ou conserver le plateau monté et documenter explicitement la durée de vie du cache.

### Mineur — décor « Potager de Saturne » incomplet

`Planete.tsx:82-130` représente quatre carottes, la planète, les sillons et les pousses, mais pas l’arrosoir en orbite ni l’épouvantail-satellite prévus par `direction-artistique/06-plateau-et-cases.md` (section « Potager de Saturne »). La silhouette générale est présente, mais deux éléments identifiants manquent.

**Correctif :** ajouter ces deux silhouettes en meshes simples et aplats, sans ajouter d’animation ni de matériau coûteux.

### Mineur — insertion CSS dans le rendu React

`Etiquette.tsx:38-47,83` ajoute une balise `<style>` au `<head>` pendant le rendu. L’accès à `document` est protégé, donc ce n’est pas un accès navigateur au chargement du module, mais cette mutation peut se produire lors d’un rendu concurrent ou abandonné.

**Correctif :** déplacer l’injection dans `useEffect`/`useInsertionEffect`, ou préférer une feuille de style importée par l’application.

## Next.js 16 et SSR

Aucun accès non protégé à `window` ou `document` au niveau module n’a été trouvé : les accès DOM sont dans des fonctions et protégés par `typeof document/window`, et `Plateau3D.tsx` porte `"use client"`. Le paquet peut donc être importé via `next/dynamic` avec `ssr: false`; la création des textures attend l’appel côté navigateur. Pour Next.js, cet appel dynamique devra toutefois se trouver dans un composant client, selon la contrainte de Next pour `ssr: false`.

## Dix corrections les plus utiles (ordre de priorité)

1. Rendre la notification `onEvenementsJoues` résistante aux nettoyages d’effet et garantir un appel exactement une fois.
2. Terminer immédiatement les lots et appliquer leur état final sous `prefers-reduced-motion`, y compris quand la préférence change en cours d’animation.
3. Répartir les pions à leur destination pendant les déplacements simultanés.
4. Appliquer le traitement dédié des étiquettes pour 4–8 joueurs et les offsets prescrits pour 2–3.
5. Recalibrer cases, pions et texte sur la résolution télé 1920×1080 et la lisibilité à 3 m.
6. Fusionner/instancier les tirets, les meshes de cases et les éléments répétitifs pour réduire les draw calls.
7. Faire de `qualite="basse"` un profil réellement allégé, notamment en limitant le DPR à 1.
8. Réutiliser les vecteurs dans tous les `useFrame` au lieu d’en allouer par image.
9. Définir le cycle de vie et le `dispose()` des caches de géométries, matériaux et textures.
10. Compléter le décor du Potager de Saturne avec l’arrosoir et l’épouvantail-satellite.

**Vérification :** `pnpm --filter @blink/plateau3d typecheck` passe.
