# Grand quiz : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un mini-jeu « Grand quiz » : 10 questions de culture générale à quatre réponses, 15 s chacune, une catégorie au hasard par question, 100 points plus un bonus de rapidité jusqu’à 50.

**Architecture:** module serveur au contrat v1 (`apps/server/src/mini-jeux/grand-quiz.ts`) qui s’appuie sur un dossier `apps/server/src/mini-jeux/grand-quiz/` : données des pays, générateurs (drapeaux, capitales, carte, maths), fichiers de questions écrites, tirage. Vues dans `packages/shared`, écrans React dans `apps/web/src/mini-jeux/grand-quiz/`. Drapeaux en SVG statiques ; carte dessinée avec `world-atlas` et `d3-geo`, déjà installés.

**Tech Stack:** TypeScript, Colyseus (contrat des mini-jeux v1), vitest (serveur), React / Next.js 16, `node --test` (web), `d3-geo`, `topojson-client`, `world-atlas`, SVG de `flag-icons` (MIT).

**Spec:** `docs/superpowers/specs/2026-12-29-grand-quiz-design.md`

## Global Constraints

- Lire avant d’écrire : `apps/server/src/mini-jeux/CLAUDE.md`, `docs/mini-jeux/normes.md`, `apps/web/src/composants/CLAUDE.md`. Référence de structure : `compte-juste.ts` (serveur, bot avec `question`/`reponse`), `blind-test.ts` (exception de temps).
- **Jamais npm ni node sur l’hôte** (macOS, `node_modules` Linux) : tout passe par `docker compose run --rm --no-deps -e BLINK_MINI_JEU= server sh -c "…"` depuis la racine.
- Id `grand-quiz`, nom affiché `Grand quiz`. Squelette par `npm run nouveau-mini-jeu -- grand-quiz "Grand quiz"`, jamais à la main.
- `declaration.manches = 10` ; entraînement : 1 question facile, sans points, moins de 90 s.
- Question ouverte **15 000 ms**, fermée dès que tous les `ctx.presents()` ont répondu ; annonce ≈ 2 000 ms ; révélation ≈ 5 000 ms. Exception aux 60 s écrite dans `delaisCourts` : « Le temps est le jeu : on répond vite à une question de quiz, comme à l’extrait du Blind test. »
- Points : bonne réponse = 100 + `Math.round(50 × tempsRestant / 15 000)` ; fausse ou absente = 0. Dernière question non doublée.
- Classement au total des points ; départage : plus de bonnes réponses, puis temps total de réponse le plus court (absence = 15 000 ms), puis `ctx.classer`.
- Niveaux : questions 1–3 `facile`, 4–7 `moyen`, 8–10 `difficile`.
- Tirage : catégorie uniforme parmi celles qui ont une question du niveau voulu, jamais la même deux fois de suite, jamais la même question deux fois par partie. « Drapeaux » est une seule catégorie (sens 1 ou 2 au hasard).
- Pays : 193 membres de l’ONU + Vatican, Palestine, Kosovo, Taïwan. Aucun territoire. Les pays à capitale contestée (au moins Bolivie, Afrique du Sud, Israël, Palestine) sont exclus des questions « Capitales ».
- Leurres : si le niveau n’en fournit pas trois valables, élargir (même continent → continents voisins → monde) ; une question sans trois leurres crédibles n’est pas posée.
- Anti-triche : aucune vue téléphone ne contient la bonne réponse avant la révélation ; ordre des réponses mélangé par `ctx.alea` ; le web n’importe aucune question.
- Bot : juste avec une probabilité ≈ 0,85 / 0,60 / 0,35 selon le niveau, délai au hasard dans la fenêtre (≥ 1 s), sinon une mauvaise réponse ; critères des bots de `docs/mini-jeux/normes.md` respectés.
- Textes visibles en français, espace insécable U+00A0 avant « : ; ! ? », apostrophe ’. `BandeauTour` sur chaque écran. Composants de la bibliothèque uniquement.
- Marques : texte seulement, aucun logo, aucun slogan recopié. Pas de nouvelle réplique de voix.
- Vitrine : fiche pour chaque nouvel asset (`apps/web/src/dev/vitrine/fiches.ts`), scénario `/apercu` (`apps/web/src/apercu/scenarios.ts`) pour chaque nouvel écran.
- Ne pas toucher aux autres mini-jeux ni au contrat (`contrat.ts`, `verification.ts`, `schema.ts`, `pilote-bots.ts`, `hote-local.ts`, `tests/conformite/`).

## Review Focus

1. Un joueur répond à la toute dernière milliseconde ou après la fermeture : le message est ignoré proprement, jamais compté, jamais d’exception.
2. Un joueur se déconnecte en pleine question : la question se ferme quand tous les présents ont répondu, il marque 0 pour celle-ci, sans blocage.
3. Une catégorie sans question du niveau voulu (ou épuisée dans la partie) : le tirage en prend une autre, la partie a toujours 10 questions.
4. Deux réponses identiques dans les quatre choix (deux pays de même nom affiché, un leurre égal à la bonne valeur en maths) : impossible.
5. Une vue téléphone pendant la question contient la bonne réponse sous une forme quelconque (index, drapeau, texte) : impossible.

---

### Task 1: Données des pays et drapeaux

**Files:**
- Create: `apps/server/src/mini-jeux/grand-quiz/pays.ts`
- Create: `apps/server/src/mini-jeux/grand-quiz/drapeaux-voisins.ts`
- Create: `apps/web/public/mini-jeux/grand-quiz/drapeaux/<iso2>.svg` (197 fichiers, `flag-icons` 4x3, MIT)
- Create: `apps/web/public/mini-jeux/grand-quiz/CREDITS.md`
- Modify: `apps/web/src/dev/vitrine/fiches.ts` (une fiche par drapeau, générée depuis la liste)
- Test: `apps/server/tests/grand-quiz-donnees.test.ts`

**Interfaces:**
- Produces:
  - `export type Continent = "afrique" | "amerique-nord" | "amerique-sud" | "asie" | "europe" | "oceanie";`
  - `export interface Pays { iso2: string; numerique: string; nom: string; capitale: string | null; continent: Continent; connu: boolean; surCarte: boolean }` (`numerique` = id `world-atlas` sur 3 chiffres ; `capitale: null` = contestée, exclue des questions Capitales ; `connu` = assez célèbre pour le niveau facile, environ 50 pays ; `surCarte` = visible sur `countries-110m`).
  - `export const PAYS: readonly Pays[]` (197 entrées).
  - `export const DRAPEAUX_VOISINS: readonly (readonly string[])[]` : groupes d’iso2 dont les drapeaux se ressemblent (au moins 12 groupes, chacun ≥ 3 pays, tous dans `PAYS`).

- [ ] **Step 1: Write the failing test** `grand-quiz-donnees.test.ts` : 197 pays ; iso2 uniques et en minuscules ; noms uniques ; Vatican, Palestine, Kosovo, Taïwan présents ; Groenland et Porto Rico absents ; capitales nulles pour au moins `bo`, `za`, `il`, `ps` ; chaque `surCarte: true` a son `numerique` dans `world-atlas/countries-110m.json` (lu par `readFileSync` dans le test) ; chaque iso2 a son fichier `apps/web/public/mini-jeux/grand-quiz/drapeaux/<iso2>.svg` ; chaque iso2 de `DRAPEAUX_VOISINS` est dans `PAYS` ; au moins 40 pays `connu`.
- [ ] **Step 2: Run** `docker compose run --rm --no-deps -e BLINK_MINI_JEU= server sh -c "cd apps/server && npx vitest run tests/grand-quiz-donnees.test.ts"` — Expected: FAIL (module absent).
- [ ] **Step 3: Write `pays.ts` and `drapeaux-voisins.ts`.** Noms et capitales en français usuel (graphie de l’Insee / du ministère des Affaires étrangères : « Côte d’Ivoire », « Tchéquie »…). Point de départ possible : `apps/web/src/mini-jeux/balade-mystere/noms-pays.ts`. Récupérer les SVG : dans le conteneur, `npm pack flag-icons` dans un dossier temporaire de `/tmp`, extraire `flags/4x3/<iso2>.svg` pour les seuls pays de `PAYS` (Kosovo : `xk`), les copier dans `apps/web/public/mini-jeux/grand-quiz/drapeaux/`. Écrire `CREDITS.md` (flag-icons, MIT, auteur, URL ; world-atlas, ISC, Natural Earth domaine public). Ajouter les fiches vitrine (une boucle sur la liste, comme les dés dans `fiches.ts`).
- [ ] **Step 4: Run** le test du Step 2 puis `docker compose run --rm --no-deps server sh -c "cd apps/web && node --test src/dev/vitrine/*.test.ts"` — Expected: PASS les deux.
- [ ] **Step 5: Commit** `git add apps/server/src/mini-jeux/grand-quiz apps/server/tests/grand-quiz-donnees.test.ts apps/web/public/mini-jeux/grand-quiz apps/web/src/dev/vitrine/fiches.ts && git commit -m "Grand quiz : pays, capitales et drapeaux"`

### Task 2: Modèle de question, générateurs et tirage

**Files:**
- Create: `apps/server/src/mini-jeux/grand-quiz/question.ts`
- Create: `apps/server/src/mini-jeux/grand-quiz/generateurs.ts`
- Create: `apps/server/src/mini-jeux/grand-quiz/categories.ts`
- Create: `apps/server/src/mini-jeux/grand-quiz/tirage.ts`
- Create: `apps/server/src/mini-jeux/grand-quiz/ecrites/index.ts` (vide au départ : `export const ECRITES = {}` typé)
- Test: `apps/server/tests/grand-quiz-tirage.test.ts`

**Interfaces:**
- Consumes: `PAYS`, `DRAPEAUX_VOISINS`, `Pays` (Task 1) ; `AleaMiniJeu` (type de `ctx.alea`, voir `contrat.ts`).
- Produces:
  - `export type Niveau = "facile" | "moyen" | "difficile";`
  - `export type ChoixQuiz = { texte: string } | { drapeau: string };`
  - `export type SupportQuiz = { forme: "texte" } | { forme: "drapeau"; iso2: string } | { forme: "carte"; numerique: string } | { forme: "calcul" };`
  - `export interface QuestionQuiz { cle: string; categorie: IdCategorieQuiz; niveau: Niveau; enonce: string; support: SupportQuiz; choix: [ChoixQuiz, ChoixQuiz, ChoixQuiz, ChoixQuiz]; bonne: 0 | 1 | 2 | 3 }` (`cle` unique et stable : sert à ne jamais reposer une question dans la partie).
  - `export interface QuestionEcrite { niveau: Niveau; question: string; bonne: string; leurres: [string, string, string]; source?: string }`.
  - `export type IdCategorieQuiz = "drapeaux" | "capitales" | "carte" | "maths" | "culture-generale" | "histoire" | "geographie" | "sciences" | "nature" | "langue-francaise" | "cinema-series" | "musique" | "sport" | "jeux-video" | "art-litterature" | "cuisine" | "marques";`
  - `export const NOMS_CATEGORIES: Record<IdCategorieQuiz, string>` (libellés affichés : « Drapeaux », « Capitales », « Carte », « Maths », « Culture générale », « Histoire », « Géographie », « Sciences », « Nature et animaux », « Langue française », « Cinéma et séries », « Musique », « Sport », « Jeux vidéo », « Art et littérature », « Cuisine », « Marques »).
  - `export function genererQuestion(categorie: IdCategorieQuiz, niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>): QuestionQuiz | null` (générée ou écrite ; `null` si la catégorie n’a plus rien de ce niveau).
  - `export function niveauDeLaQuestion(numero: number, total: number): Niveau` (1–3 facile, 4–7 moyen, 8–10 difficile pour 10 ; proportionnel pour un autre total ; l’entraînement passe 1 et reçoit `facile`).
  - `export function tirerQuestion(numero: number, total: number, alea: AleaMiniJeu, precedente: IdCategorieQuiz | null, dejaPosees: ReadonlySet<string>): QuestionQuiz` (essaie les catégories dans un ordre mélangé, jamais `precedente`, jusqu’à une question non nulle ; si vraiment rien, retombe sur `maths`, toujours disponible).

- [ ] **Step 1: Write the failing tests** `grand-quiz-tirage.test.ts`, avec un `AleaMiniJeu` déterministe construit comme dans les autres essais serveur :
  - pour 2 000 tirages par catégorie générée et par niveau : quatre choix deux à deux différents, `bonne` dans 0..3, la bonne réponse est juste (drapeau sens 1 : `choix[bonne].texte === pays.nom` pour `support.iso2` ; sens 2 : `choix[bonne].drapeau` est l’iso2 du pays nommé dans l’énoncé ; capitales : jamais un pays à `capitale: null` ; carte : `support.numerique` d’un pays `surCarte` ; maths : la valeur de `choix[bonne]` est le résultat du calcul de l’énoncé) ;
  - niveau facile drapeaux/capitales/carte : le pays demandé est `connu` ; niveau difficile drapeaux : au moins un leurre du même groupe `DRAPEAUX_VOISINS` quand le pays en a un ;
  - `niveauDeLaQuestion` : `[1..10]` → 3 `facile`, 4 `moyen`, 3 `difficile` ;
  - `tirerQuestion` sur 10 questions × 500 graines : jamais deux catégories identiques de suite, jamais deux `cle` identiques, la position de la bonne réponse est répartie (chaque index entre 20 % et 30 %) ;
  - avec `ECRITES` vide, seules les catégories générées sortent.
- [ ] **Step 2: Run** `… sh -c "cd apps/server && npx vitest run tests/grand-quiz-tirage.test.ts"` — Expected: FAIL.
- [ ] **Step 3: Implement** les fichiers ci-dessus. Énoncés : « À quel pays est ce drapeau\u00a0? », « Quel est le drapeau de ce pays\u00a0: Sénégal\u00a0? », « Quelle est la capitale de ce pays\u00a0: Australie\u00a0? » (et parfois « De quel pays Canberra est-elle la capitale\u00a0? »), « Quel est ce pays\u00a0? », « Combien font 7 × 8\u00a0? ». Maths : facile = addition/soustraction à deux chiffres, moyen = tables, deux chiffres × un chiffre, pourcentages ronds (10 %, 25 %, 50 % d’un nombre rond), difficile = deux opérations avec priorité, carrés jusqu’à 25², pourcentages moins ronds ; leurres = erreurs typiques (±1 dizaine, opération inversée, oubli de priorité), positifs et distincts. Questions écrites : `genererQuestion` pioche dans `ECRITES[categorie]` le niveau voulu, hors `dejaPosees` (`cle` = `categorie:index`), mélange bonne + leurres.
- [ ] **Step 4: Run** le test — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Grand quiz : questions générées (drapeaux, capitales, carte, maths) et tirage"`

### Task 3: Module serveur, vues partagées et essais du jeu

**Files:**
- Create (par le générateur) : `apps/server/src/mini-jeux/grand-quiz.ts`, `packages/shared/src/mini-jeux/grand-quiz.ts`, `apps/web/src/mini-jeux/grand-quiz/index.tsx`, `apps/server/tests/mini-jeu-grand-quiz.test.ts`, `docs/mini-jeux/fiches/grand-quiz.md` (et les registres).
- Modify: ces fichiers.

**Interfaces:**
- Consumes: `tirerQuestion`, `niveauDeLaQuestion`, `NOMS_CATEGORIES`, `QuestionQuiz`, `ChoixQuiz`, `SupportQuiz` (Task 2).
- Produces (dans `packages/shared/src/mini-jeux/grand-quiz.ts`, exportés par `@blink/shared`) :
  - `ID_GRAND_QUIZ = "grand-quiz"`, `GRAND_QUIZ_REPONSE_MS = 15_000`, types `ChoixQuiz`, `SupportQuiz` (déplacés ici depuis Task 2, le serveur les réimporte).
  - `VueTeleGrandQuiz` : union par `etape` : `"annonce"` (numero, total, categorie, niveau) ; `"question"` (numero, total, categorie, niveau, enonce, support, choix, ouverteA, fermeA, repondus: IdJoueur[]) ; `"revelation"` (… plus bonne, gains: { joueurId, juste, points, ms | null }[], plusRapide: IdJoueur | null, totaux) ; `"resultats"` (classement, tableau: { joueurId, points: number[] }[]).
  - `VueTelephoneGrandQuiz` : `"attente"` ; `"question"` (numero, total, categorie, enonce, choix, fermeA, maReponse: 0|1|2|3|null) — **sans `bonne`** ; `"revelation"` (bonne, maReponse, juste, points, total) ; `"resultats"` (rang, total).
  - `MessageGrandQuiz = { reponse: 0 | 1 | 2 | 3; question: number }`.

- [ ] **Step 1: Scaffold** `docker compose run --rm --no-deps -e BLINK_MINI_JEU= server sh -c "npm run nouveau-mini-jeu -- grand-quiz \"Grand quiz\""`.
- [ ] **Step 2: Write the failing tests** dans `mini-jeu-grand-quiz.test.ts` (outils d’essai des autres jeux : `PartieEssai`, etc.) :
  - 10 questions puis fin d’elle-même ; niveaux 3/4/3 ; jamais deux catégories de suite ;
  - réponse juste à t = 0 → 150 points ; à 7 500 ms → 125 ; à 15 000 ms ou après → refusée/ignorée, 0 ; réponse fausse → 0 ; deuxième réponse à la même question → ignorée ; `question` qui ne correspond pas à la question ouverte → ignorée ;
  - la question se ferme dès que tous les présents ont répondu, avant 15 s ;
  - un joueur déconnecté pendant la question : fermeture quand les autres ont répondu ; il marque 0 ;
  - aucune vue téléphone d’étape `question` ne contient `bonne` ni une clé qui la révèle (JSON parcouru) ;
  - classement : total des points, puis bonnes réponses, puis temps total ;
  - entraînement : une question facile, aucun point, jeu terminé en < 90 s ;
  - `delaisCourts` renseigné avec la raison des Global Constraints ;
  - critères des bots (`docs/mini-jeux/normes.md`) : faire passer ceux que le banc exige.
- [ ] **Step 3: Run** `… sh -c "cd apps/server && npx vitest run tests/mini-jeu-grand-quiz.test.ts"` — Expected: FAIL.
- [ ] **Step 4: Implement** `grand-quiz.ts` (déclaration : `contrat: 1`, `manches: 10`, `dureeJeuSecondes` via `dureeJeuManches(10, 2_000 + 15_000 + 5_000)`, `besoins: []`, `regleEnUnePhrase` « Quatre réponses, une seule juste\u00a0: plus tu réponds vite, plus tu marques. », `regleDepartage` « À égalité\u00a0: le plus de bonnes réponses, puis les réponses les plus rapides. », bot selon les Global Constraints avec `question`/`reponse` comme `compte-juste.ts`), et les vues partagées. Bornes affichées par `ctx.finJeuA()`.
- [ ] **Step 5: Run** le test, puis `… sh -c "npx tsc -p apps/server --noEmit"` — Expected: PASS, 0 erreur.
- [ ] **Step 6: Commit** `git commit -m "Grand quiz : règle, bot, vues et essais"`

### Task 4: Écrans télé et téléphone, carte, aperçus et vitrine

**Files:**
- Modify: `apps/web/src/mini-jeux/grand-quiz/index.tsx`
- Create: `apps/web/src/mini-jeux/grand-quiz/tele.tsx`, `telephone.tsx`, `carte-pays.tsx`, `grand-quiz.css`
- Modify: `apps/web/src/apercu/scenarios.ts` (+ un fichier `apps/web/src/apercu/grand-quiz.ts` de fixtures si besoin)
- Modify: `apps/web/src/dev/vitrine/fiches.ts` si un nouvel asset apparaît
- Modify: `apps/web/src/composants/REGISTRE.md`, `registre.json` (par `npm run composants`)

**Interfaces:**
- Consumes: `VueTeleGrandQuiz`, `VueTelephoneGrandQuiz`, `MessageGrandQuiz`, `GRAND_QUIZ_REPONSE_MS` (Task 3).
- Produces: `CartePays({ numerique }: { numerique: string })` : la carte du monde (`world-atlas/countries-110m.json`, projection inspirée de `balade-mystere/projection.ts`), le pays en couleur vive, cadrée sur sa région pour qu’il soit lisible.

- [ ] **Step 1: Écrire les écrans** avec les composants de la bibliothèque (`BandeauTour`, `Colonnes`, `BlocTitre`, `CadreMedia`, `Choix` variantes `reponses` et `vignettes`, `ListeJoueurs`, `Minuteur` — visible tout du long ici, le temps est le jeu —, `Classement`, `EcranCentre`, `Message`). Drapeaux : `<img src="/mini-jeux/grand-quiz/drapeaux/<iso2>.svg">` dans `CadreMedia`. Fin : tableau question par question.
- [ ] **Step 2: Ajouter les scénarios** `/apercu` : télé annonce, question texte, question drapeau, question quatre drapeaux, question carte, révélation, résultats ; téléphone question texte, question drapeaux, réponse envoyée, révélation juste, révélation fausse, résultats.
- [ ] **Step 3: Run** `… sh -c "npm run composants && npx tsc -p apps/web --noEmit && cd apps/web && npx eslint src/mini-jeux/grand-quiz src/apercu && npm test"` — Expected: 0 erreur, tous les essais web passent (vitrine comprise).
- [ ] **Step 4: Run** `… sh -c "npm run verifier-mini-jeu -- grand-quiz"` — Expected: aucun ÉCHEC (critères navigateur « À FAIRE » faute de Chromium, à signaler).
- [ ] **Step 5: Commit** `git commit -m "Grand quiz : écrans télé et téléphone, carte, aperçus"`

### Task 5: Questions écrites, lot A (Culture générale, Histoire, Géographie, Sciences, Nature et animaux)

**Files:**
- Create: `apps/server/src/mini-jeux/grand-quiz/ecrites/<id>.ts` pour chaque catégorie du lot
- Modify: `apps/server/src/mini-jeux/grand-quiz/ecrites/index.ts`
- Create (Task 5 seulement) : `apps/server/tests/grand-quiz-ecrites.test.ts`

**Interfaces:**
- Consumes: `QuestionEcrite`, `IdCategorieQuiz` (Task 2).
- Produces: `export const <NOM>: readonly QuestionEcrite[]` par fichier, branché dans `ECRITES`.

- [ ] **Step 1: Write the failing test** `grand-quiz-ecrites.test.ts`, qui couvre toutes les catégories présentes dans `ECRITES` : au moins 15 `facile`, 15 `moyen`, 10 `difficile` par catégorie ; bonne réponse et leurres deux à deux différents (comparaison sans casse ni accents) ; aucune question en double (même normalisation) ; textes typographiés (pas d’espace simple avant « : ; ! ? », pas d’apostrophe droite) ; énoncé ≤ 140 caractères, réponses ≤ 40 ; pas de mots datés (« actuel », « actuellement », « en ce moment », « cette année »).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Write** 40 questions par catégorie (15/15/10), en français, une seule réponse indiscutable, leurres plausibles du même type (que des années, que des villes…), faits stables. Pas de source externe sans licence claire.
- [ ] **Step 4: Run** le test et les essais de tirage — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Grand quiz : questions écrites, lot A"`

### Task 6: Questions écrites, lot B (Langue française, Cinéma et séries, Musique, Sport)

Même structure et mêmes critères que la Task 5 (le test `grand-quiz-ecrites.test.ts` existe déjà et couvre automatiquement les nouvelles catégories).

- [ ] **Step 1: Write** 40 questions par catégorie (15/15/10).
- [ ] **Step 2: Run** `… sh -c "cd apps/server && npx vitest run tests/grand-quiz-ecrites.test.ts tests/grand-quiz-tirage.test.ts"` — Expected: PASS.
- [ ] **Step 3: Commit** `git commit -m "Grand quiz : questions écrites, lot B"`

### Task 7: Questions écrites, lot C (Jeux vidéo, Art et littérature, Cuisine, Marques)

Même structure et mêmes critères. Marques : texte seulement (origine, fondateur, produit phare, année de création), aucun slogan recopié.

- [ ] **Step 1: Write** 40 questions par catégorie (15/15/10).
- [ ] **Step 2: Run** comme en Task 6 — Expected: PASS ; les 17 catégories sortent au tirage.
- [ ] **Step 3: Commit** `git commit -m "Grand quiz : questions écrites, lot C"`

### Task 8: Vérification des faits et base libre

**Files:**
- Modify: `apps/server/src/mini-jeux/grand-quiz/ecrites/*.ts`
- Modify: `apps/web/public/mini-jeux/grand-quiz/CREDITS.md` (si une base libre est utilisée)
- Create: `docs/mini-jeux/grand-quiz-verification.md` (questions corrigées ou retirées, et pourquoi)

- [ ] **Step 1: Relire chaque question écrite** (≈ 520) : réponse juste et unique, leurres vraiment faux, niveau cohérent, fait stable. Corriger ou remplacer toute question douteuse ; en garder 15/15/10 au moins par catégorie.
- [ ] **Step 2: Chercher une base de quiz en français sous licence claire** (CC0, CC BY, CC BY-SA). Si trouvée : ajouter au plus quelques questions par catégorie, avec `source`, et la citer dans `CREDITS.md`. Sinon : l’écrire dans `grand-quiz-verification.md`.
- [ ] **Step 3: Run** `… sh -c "cd apps/server && npx vitest run tests/grand-quiz-ecrites.test.ts tests/grand-quiz-tirage.test.ts"` — Expected: PASS.
- [ ] **Step 4: Commit** `git commit -m "Grand quiz : questions vérifiées"`

### Task 9: Fiche, vérification complète

**Files:**
- Modify: `docs/mini-jeux/fiches/grand-quiz.md`

- [ ] **Step 1: Run** `… sh -c "npm run verifier-mini-jeu -- grand-quiz && npm run test -w @blink/server && npm run test -w @blink/web"` — Expected: aucun ÉCHEC du vérificateur ; suites serveur et web vertes, à part `jamais-negatif` qui échouait déjà avant ce travail.
- [ ] **Step 2: Remplir la fiche** avec ce qui a été constaté (date), « À REMPLIR » pour ce qui demande une vraie télé ou une tablée.
- [ ] **Step 3: Commit** `git commit -m "Grand quiz : fiche et vérification"`
