# Passager clandestin — plan d’implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter le mini-jeu « Passager clandestin » (un joueur sans mot, 3 manches d’indices et de vote, dernière chance) et rendre les bots capables de jouer des mini-jeux à plusieurs étapes.

**Architecture :** les bots reçoivent la dernière vue téléphone et rejouent à chaque nouvelle vue. Le mini-jeu suit le contrat existant : un module serveur (machine à étapes dans une fermeture, règles pures dans un fichier à part), des types partagés, deux écrans web. Les pièces passent par le classement.

**Tech Stack :** TypeScript, Node (tsx), Vitest, Next.js/React, monorepo npm (`@blink/server`, `@blink/shared`, `@blink/web`).

**Spec :** `docs/superpowers/specs/2026-12-19-passager-clandestin-design.md`

## Global Constraints

- Identifiant `passager-clandestin`, nom « Passager clandestin », rôles `"equipage"` et `"passager"`.
- Règle : « Tout l’équipage a le même mot, sauf le passager clandestin : donnez un indice, votez, démasquez-le en trois manches. »
- 3 à 8 joueurs. Durées : indices 20 s, vote 20 s, révélation 3 s, dernière chance 15 s. `dureeJeuSecondes: 145`, `dureeMaxSecondes: 180`. (Le spec dit 140 ; la révélation de 3 s à chaque manche donne 3 × 43 + 15 = 144 s : corriger la ligne du spec, §6.)
- Hasard : `new Alea(ctx.graine)` uniquement, jamais `Math.random()`.
- Le mini-jeu n’écrit jamais sur pièces, Blinks, objets ni plateau. Le classement est complet et sans ex æquo.
- `ctx.horloge.apres` ne s’annule pas : chaque minuteur d’étape vérifie un compteur d’étape avant d’agir.
- Textes en français : apostrophe ’, espace insécable U+00A0 avant « : », « ? » et « ! ». Télé ≥ 36 px, cibles tactiles ≥ 48 px, animations en `transform`/`opacity` seulement.
- Pas de commit sans demande de l’utilisateur. Les étapes « point de contrôle » listent les fichiers à vérifier avec `git status`.

## Review Focus

1. **Un joueur déconnecté pendant une étape** : l’étape se termine dès que tous les joueurs connectés et en jeu ont agi (test en tâche 3).
2. **Le moteur coupe le jeu pendant une manche** (`terminer()` appelé à tout moment) : le classement est valide, le passager non éliminé est traité comme survivant (test en tâche 3).
3. **Un minuteur d’étape périmé** qui se déclenche après une fin anticipée ne doit pas sauter une étape (test en tâche 3).
4. **Un indice ou une proposition hostile** (vide, 500 caractères, objet, espaces seuls, emoji) : refus avec un texte, jamais d’exception (test en tâche 3).
5. **Une vue téléphone qui trahit un rôle** : la vue d’un membre de l’équipage ne contient jamais le rôle d’un autre joueur ; la Télé ne contient le mot qu’en `resultats` (test en tâche 3).

---

### Task 1: bots qui rejouent à chaque nouvelle vue

**Files :**
- Modify : `apps/server/src/mini-jeux/contrat.ts:89-95` (signature de `messageBot`)
- Modify : `apps/server/src/bots/bots.ts:60-82` (`planifierMiniJeu`)
- Modify : `apps/server/src/moteur/mini-jeu-moteur.ts:81-87` (`telephone.afficher`) et `:166` (retirer l’appel de `finIntro`)
- Modify : `apps/server/src/mini-jeux/compte-juste.ts:167-168`
- Modify : `scripts/gabarits/mini-jeu/serveur.ts.tpl:187`, `scripts/gabarits/mini-jeu/test-serveur.ts.tpl:78,115`
- Modify : `apps/server/src/mini-jeux/README.md`, `docs/ajouter-un-mini-jeu.md:52`, `game-design/08-contrat-mini-jeu.md` (section 6, une phrase sur `messageBot` et la vue)
- Test : `apps/server/tests/bots-mini-jeu.test.ts`

**Interfaces :**
- Produces : `messageBot?(alea: () => number, joueur: JoueurMiniJeu, vue: unknown): unknown` ; renvoyer `undefined` = ne rien envoyer.
- Produces : `GestionnaireBots.planifierMiniJeu(seulement?: string): void` lit `p.miniJeuEnCours.dernieresVues.get(bot.id)` et passe la vue à `messageBot`. Un bot a au plus un envoi en attente : le précédent est annulé (garder une `Map<IdJoueur, Minuteur>`). Délai : `this.delai(1000, Math.max(2000, Math.min(dureeJeuSecondes * 600, 8000)))`.
- Produces : dans `telephone.afficher`, si `s.miniJeu?.sousPhase === "jeu"` et que `JSON.stringify(vue)` diffère de la vue précédente de ce joueur, appeler `p.bots.planifierMiniJeu(id)` (il ignore les non-bots).

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// apps/server/tests/bots-mini-jeu.test.ts
it("messageBot de Compte juste ne renvoie rien une fois la réponse envoyée", () => {
  const j = { id: "j1", pseudo: "J", avatar: "anneau", couleur: "tomate", connecte: true };
  expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "saisie", valeurEnvoyee: 42 })).toBeUndefined();
  expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "saisie", valeurEnvoyee: null })).toMatchObject({ valeur: expect.any(Number) });
  expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "intro" })).toBeUndefined();
});
it("les bots répondent à Compte juste à partir de leur vue", () => {
  // creerBanc({ humains: 0, bots: 2, graine: 1 }), lancer, avancerJusqua(sousPhase === "jeu"), puis avancer de 9 s :
  // la dernière vue Télé « jeu » de compte-juste (banc.partie.miniJeuEnCours.derniereVueTele) a les 2 bots dans `repondus`.
});
```

- [ ] **Étape 2 : lancer et constater l’échec** — `npm run test -w @blink/server -- bots-mini-jeu` : FAIL (le 1er test reçoit un nombre au lieu de `undefined`).
- [ ] **Étape 3 : implémenter** la signature, `planifierMiniJeu`, le déclencheur dans `telephone.afficher`, le retrait de l’appel dans `finIntro` (la vue envoyée par `demarrerJeu` suffit ; `reprendre` garde son appel). `compteJuste.messageBot` renvoie `undefined` sauf pour une vue `saisie` sans `valeurEnvoyee`. Même chose dans le gabarit serveur. Dans le gabarit de test, passer la dernière vue du joueur relevée dans `vues`.
- [ ] **Étape 4 : vérifier** — `npm run test -w @blink/server` et `npm run typecheck -w @blink/server` : tout passe, `partie-bots.test.ts` compris.
- [ ] **Étape 5 : point de contrôle** — `git status` montre les fichiers listés, rien d’autre.

### Task 2: squelette, types partagés et règles pures

**Files :**
- Generate : `npm run nouveau-mini-jeu -- passager-clandestin "Passager clandestin"` (4 fichiers et 3 registres)
- Modify : `packages/shared/src/mini-jeux/passager-clandestin.ts` (types)
- Create : `apps/server/src/mini-jeux/passager-clandestin-regles.ts`
- Test : `apps/server/tests/passager-clandestin-regles.test.ts`

**Interfaces :**
- Produces (shared) :

```ts
export const ID_PASSAGER_CLANDESTIN = "passager-clandestin";
export const PC_MOT_MAX = 24;
export type RolePassager = "equipage" | "passager";
export type MessagePassagerClandestin =
  | { type: "indice"; mot: string }
  | { type: "vote"; cible: IdJoueur }
  | { type: "deviner"; mot: string };
/** Indices d’un joueur, un par manche jouée ; null = rien envoyé. */
export interface IndicesJoueur { joueurId: IdJoueur; indices: (string | null)[] }
export interface Elimine { joueurId: IdJoueur; role: RolePassager; manche: number }
export type VueTelePassagerClandestin =
  | { etape: "intro"; regle: string; rappel: boolean }
  | { etape: "indices"; manche: number; finA: number; enJeu: IdJoueur[]; elimines: Elimine[]; ontEnvoye: IdJoueur[]; historique: IndicesJoueur[] }
  | { etape: "vote"; manche: number; finA: number; enJeu: IdJoueur[]; elimines: Elimine[]; aVote: IdJoueur[]; historique: IndicesJoueur[] }
  | { etape: "revelation"; manche: number; finA: number; voix: { joueurId: IdJoueur; voix: number }[]; elimine: Elimine | null }
  | { etape: "derniereChance"; finA: number; passager: IdJoueur }
  | { etape: "resultats"; mot: string; passager: IdJoueur; gagnant: RolePassager; proposition: string | null; classement: IdJoueur[]; faitsMarquants: string[] };
/** `mot` vaut null pour le passager. Aucune vue ne contient le rôle d’un autre joueur avant `resultats`. */
export type VueTelephonePassagerClandestin =
  | { etape: "intro"; regle: string; role: RolePassager; mot: string | null }
  | { etape: "indices"; manche: number; finA: number; role: RolePassager; mot: string | null; enJeu: boolean; monIndice: string | null }
  | { etape: "vote"; manche: number; finA: number; role: RolePassager; mot: string | null; enJeu: boolean; candidats: IdJoueur[]; monVote: IdJoueur | null }
  | { etape: "revelation"; manche: number; role: RolePassager; mot: string | null; elimine: Elimine | null }
  | { etape: "derniereChance"; finA: number; role: RolePassager; mot: string | null; moi: boolean; maProposition: string | null }
  | { etape: "resultats"; rang: number; gagnant: RolePassager; role: RolePassager; mot: string };
```

- Produces (règles, `passager-clandestin-regles.ts`) :
  - `normaliser(mot: string): string` : minuscules, NFD sans diacritiques, sans espaces ni tirets, un `s` ou `x` final retiré si la longueur reste ≥ 2.
  - `validerIndice(saisie: unknown, motSecret: string | null): { mot: string } | { erreur: string }` : une chaîne, `trim()`, 1 à `PC_MOT_MAX` caractères, aucune espace intérieure ; si `motSecret` (équipage) et `normaliser` égaux, erreur « Ton indice ne peut pas être le mot lui-même. »
  - `depouiller(votes: ReadonlyMap<IdJoueur, IdJoueur>): { voix: Map<IdJoueur, number>; elimine: IdJoueur | null }` : `null` si aucun vote ou égalité en tête.
  - `classer(e: EtatFinal): IdJoueur[]` avec `EtatFinal = { ids: IdJoueur[]; passager: IdJoueur; gagnant: RolePassager; elimineManche: Map<IdJoueur, number>; votesJustes: Map<IdJoueur, number>; votesRecus: Map<IdJoueur, number> }`, selon le spec §7 (passager gagnant : passager, puis encore en jeu, puis éliminés du plus tard au plus tôt, puis moins de voix reçues, puis id ; équipage gagnant : votes justes décroissants, encore en jeu, éliminé plus tard, id, passager dernier).

- [ ] **Étape 1 : générer** — `npm run nouveau-mini-jeu -- passager-clandestin "Passager clandestin"` ; vérifier que les trois registres (serveur, shared, web) le déclarent.
- [ ] **Étape 2 : écrire les tests des règles**

```ts
expect(normaliser("Éléphants")).toBe("elephant");
expect(normaliser("  Pomme-de-Terre ")).toBe("pommedeterre");
expect(normaliser("chevaux")).toBe("chevau");           // un seul suffixe retiré, des deux côtés : comparaison cohérente
expect(normaliser("s")).toBe("s");
expect(validerIndice("  fruit ", "pomme")).toEqual({ mot: "fruit" });
expect(validerIndice("Pommes", "pomme")).toHaveProperty("erreur");
expect(validerIndice("deux mots", null)).toHaveProperty("erreur");
expect(validerIndice("x".repeat(25), null)).toHaveProperty("erreur");
for (const m of [null, 42, {}, "", "   "]) expect(validerIndice(m, null)).toHaveProperty("erreur");
expect(depouiller(new Map([["a", "c"], ["b", "c"], ["c", "a"]])).elimine).toBe("c");
expect(depouiller(new Map([["a", "c"], ["c", "a"]])).elimine).toBeNull();
expect(depouiller(new Map()).elimine).toBeNull();
// classer : un cas « passager gagne » et un cas « équipage gagne » à 4 joueurs, ordre attendu écrit en dur.
```

- [ ] **Étape 3 : lancer et constater l’échec**, puis **écrire les types et les règles**, puis relancer — `npm run test -w @blink/server -- passager-clandestin-regles` : PASS.
- [ ] **Étape 4 : point de contrôle** — `npm run typecheck -w @blink/server` passe (le module généré compile encore avec ses `TODO`).

### Task 3: module serveur

**Files :**
- Modify : `apps/server/src/mini-jeux/passager-clandestin.ts` (remplace le gabarit)
- Modify : `docker/server.Dockerfile` (ajouter `COPY contenu contenu` à côté de `COPY apps/server apps/server`)
- Test : `apps/server/tests/mini-jeu-passager-clandestin.test.ts` (généré, à compléter)

**Interfaces :**
- Consumes : types et règles de la tâche 2 ; `messageBot(alea, joueur, vue)` de la tâche 1.
- Produces : `export const passagerClandestin: ModuleMiniJeu`.

Fonctionnement à respecter (spec §6) :
- Mots : `import contenu from "../../../../contenu/mot-de-travers.json"` ; liste = tous les `motA` et `motB`. Tirage : `alea.choisir(mots)`, puis passager = `alea.choisir(ids)`.
- État dans la fermeture : `etape`, `manche` (1 à 3), `numeroEtape` (compteur pour ignorer les minuteurs périmés), `enJeu: Set`, `connectes: Set`, indices par manche, votes de la manche (`Map`, un vote peut être remplacé), `elimineManche`, `votesJustes`, `votesRecus`, `proposition`, `gagnant`.
- Enchaînement : `indices` (20 s) → `vote` (20 s) → `revelation` (3 s) → passager éliminé ? `derniereChance` (15 s) → fin. Sinon, s’il reste 2 joueurs en jeu ou si c’était la manche 3 : fin, le passager gagne. Sinon manche suivante.
- Une étape `indices`, `vote` ou `derniereChance` se termine plus tôt quand tous les joueurs connectés et en jeu ont agi (pour le vote : tous ont un vote). `joueurDeconnecte` relance ce test.
- Fin : `gagnant` fixé, puis `ctx.signaler.jeuTermine()`. `terminer()` appelé avant la fin : le passager est traité comme gagnant s’il n’a pas été éliminé, sinon `gagnant = "equipage"` si la dernière chance n’a rien trouvé.
- `recevoir` : refus en texte si hors étape, joueur pas en jeu (« Tu es éliminé : regarde la suite. »), vote pour soi ou pour un joueur hors jeu, `deviner` par un autre que le passager, message mal formé. Une proposition se valide comme un indice sans mot secret, puis se compare avec `normaliser`.
- `messageBot(alea, joueur, vue)` : `indices` et `enJeu` sans `monIndice` → `{ type: "indice", mot: alea.choisir(INDICES_BOT) }` (une liste d’environ 10 mots neutres : « grand », « rond », « joli »…) ; `vote`, `enJeu` et `monVote === null` → un des `candidats` ; `derniereChance` et `moi` sans `maProposition` → un mot de la liste ; sinon `undefined`.
- Stats par joueur : `role`, `votesJustes`, `votesRecus`, `elimineManche`. Faits marquants : le mot, l’identité du passager, comment ça s’est fini.

- [ ] **Étape 1 : adapter les tests générés** (le message de bot reçoit la vue ; « les messages des bots sont acceptés » joue l’étape `indices`), puis **ajouter** :
  - `"élimine le passager au premier vote, dernière chance ratée : équipage gagne, passager dernier"` ;
  - `"dernière chance trouvée avec « Éléphants » pour « éléphant » : passager premier"` (fixer le mot par la graine, ou lire le mot dans la vue d’un membre de l’équipage) ;
  - `"égalité au vote : personne n’est éliminé, la manche suivante commence"` ;
  - `"à 3 joueurs, un membre de l’équipage éliminé : le passager gagne tout de suite"` ;
  - `"3 manches sans éliminer le passager : il gagne, puis rang de l’équipage selon le spec §7"` ;
  - `"un joueur déconnecté pendant le vote ne bloque pas l’étape"` (Review Focus 1) ;
  - `"terminer() en pleine manche 2 rend un classement complet, passager premier"` (Review Focus 2) ;
  - `"un minuteur d’étape périmé ne fait pas sauter d’étape"` : finir l’étape `indices` tôt, puis déclencher l’ancien rappel de 20 s ; l’étape reste `vote` (Review Focus 3). Le `lancer()` du test doit garder les rappels de `horloge.apres` pour pouvoir les déclencher ;
  - `"indices et propositions hostiles : refus en texte, jamais d’exception"` avec `""`, `"   "`, `"x".repeat(500)`, `{}`, `"🚀🚀"` (Review Focus 4) ;
  - `"aucune vue d’équipage ne contient le rôle d’un autre, la Télé ne contient le mot qu’en résultats"` : `JSON.stringify` des vues Télé hors `resultats` ne contient pas le mot ; les vues téléphone de l’équipage ne contiennent pas `"passager"` avant `resultats`, sauf dans `elimine.role` (Review Focus 5).
- [ ] **Étape 2 : lancer et constater l’échec** — `npm run test -w @blink/server -- mini-jeu-passager-clandestin` : FAIL.
- [ ] **Étape 3 : implémenter** le module et la ligne du Dockerfile.
- [ ] **Étape 4 : vérifier** — `npm run test -w @blink/server` et `npm run typecheck -w @blink/server` : PASS.

### Task 4: partie complète avec des bots

**Files :**
- Test : `apps/server/tests/bots-mini-jeu.test.ts` (créé en tâche 1)

- [ ] **Étape 1 : écrire le test** `"des bots jouent Passager clandestin jusqu’aux résultats"` : retirer temporairement `compte-juste` du registre (`(REGISTRE_MINI_JEUX as Map<string, ModuleMiniJeu>).delete(...)`, remis dans un `finally`), `creerBanc({ humains: 0, bots: 3, graine: 2 })`, lancer, avancer jusqu’à `sousPhase === "resultats"`. Assertions : une vue Télé `vote` a vu les 3 bots dans `aVote`, et la dernière vue Télé est `resultats`.
- [ ] **Étape 2 : lancer** — `npm run test -w @blink/server -- bots-mini-jeu` : PASS (sinon, corriger la tâche 1 ou 3, pas le test).

### Task 5: écrans web

**Files :**
- Modify : `apps/web/src/mini-jeux/passager-clandestin/index.tsx` (généré), sur le modèle de `apps/web/src/mini-jeux/compte-juste/index.tsx`

**Interfaces :**
- Consumes : `VueTelePassagerClandestin`, `VueTelephonePassagerClandestin`, `MessagePassagerClandestin` (tâche 2) ; `PropsMiniJeuTele`, `PropsMiniJeuTelephone` (`apps/web/src/mini-jeux/types.ts`) ; `useCompteARebours` (`src/lib/horloge.ts`) ; pseudos via `etat.joueurs`.

- [ ] **Étape 1 : Télé** — une branche par `etape`, selon le spec §8 et le croquis : manche « n/3 » et minuteur ; joueurs en jeu, éliminés barrés avec leur rôle ; pendant `indices`, une coche pour qui a envoyé, sans le texte ; pendant `vote`, le tableau des indices par joueur et par manche (« — » si rien), une coche pour qui a voté ; `revelation` avec le décompte des voix et le rôle de l’éliminé, ou « Égalité : personne ne descend » ; `derniereChance` avec « Le passager clandestin tente sa chance… » ; `resultats` avec le mot, le passager, sa proposition, le classement.
- [ ] **Étape 2 : téléphone** — bandeau fixe en haut : « Ton mot : PASTÈQUE » ou « Tu es le passager clandestin : tu n’as pas de mot ». Selon l’étape : champ d’indice (`maxLength={24}`, un mot) et bouton Envoyer ; un bouton de vote par candidat, le vote choisi en surbrillance et modifiable ; écran spectateur si `enJeu` est faux ; champ de proposition si `moi`, attente sinon ; rang et issue en `resultats`. Les erreurs du serveur s’affichent comme dans Compte juste.
- [ ] **Étape 3 : vérifier** — `npm run typecheck -w @blink/web` : PASS. Puis à la main : `npm run dev`, une salle avec 1 téléphone et 2 bots (retirer `compte-juste` du registre serveur le temps de l’essai pour tomber dessus), jouer une partie jusqu’aux résultats ; couper le téléphone pendant un vote et vérifier que rien ne bloque.

### Task 6: documentation

**Files :**
- Modify : `catalogue-mini-jeux/02-familles/03-deduction-sociale.md` (sous la fiche S1 : « Développé sous le nom Passager clandestin, voir `docs/superpowers/specs/2026-12-19-passager-clandestin-design.md` »)
- Modify : `contenu/README.md` (ligne Mot de travers : la liste sert aussi à Passager clandestin, chaque mot seul)
- Modify : spec §6, minutage : 145 s de jeu (voir Global Constraints)

- [ ] **Étape 1 : écrire les trois modifications.**
- [ ] **Étape 2 : vérification finale** — `npm run test -w @blink/server`, `npm run typecheck -w @blink/server`, `npm run typecheck -w @blink/web` : tout passe.

Hors plan : le simulateur (`outils/simulateur`) et les scénarios d’aperçu (`apps/web/src/apercu`), qui ne connaissent que Compte juste.
