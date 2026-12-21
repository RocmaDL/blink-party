# Registre et contrat des mini-jeux (contrat v1)

Un mini-jeu = un fichier `apps/server/src/mini-jeux/<id>.ts` qui exporte un `ModuleMiniJeu` (types dans `contrat.ts`).
Le plus simple : `npm run nouveau-mini-jeu -- <id> "<Nom>"` (voir `docs/ajouter-un-mini-jeu.md`). À la main : écrire le
fichier, l’ajouter à `MODULES` dans `index.ts`, déclarer les types de vues dans `packages/shared/src/mini-jeux/`.

Un mini-jeu **joue** ; le moteur décide de ce que ça rapporte (barème `gains_mini_jeu_par_rang` de `reglages.json`).
Il ne touche jamais aux pièces, Blinks, objets ni au plateau. Modèle complet : `compte-juste.ts`.

## Ce que le cœur garantit

1. **Aucune exception ne sort.** Tout appel au jeu (`creer`, `demarrer*`, `terminer`, `recevoir`, …) et tout minuteur
   posé par `ctx.horloge.apres` sont rattrapés. Une exception annule le tour (`erreurMiniJeu` : journal, message à la
   télé, récompenses « tour annulé »), jamais le serveur. Une exception d’un minuteur du moteur est journalisée (salle,
   phase) ; mini-jeu en cours : tour annulé ; sinon retour au point de reprise de la phase et nouvelle entrée (3 essais).
2. **Messages** : `recevoir` n’est appelé que pour un participant, en phase **jeu**, avant `finJeuA`, avec un message
   sérialisable de **2 Ko** au plus, au débit de **10 messages par seconde et par joueur** au plus (le surplus est ignoré
   et journalisé une fois), et conforme au schéma `messages` si le module en déclare un.
3. **Vues** (`ctx.tele.afficher`, `ctx.telephone(id).afficher`) : sérialisables en JSON, **16 Ko** au plus, conformes au
   schéma `vues.tele` / `vues.telephone` s’il existe. Une vue invalide est journalisée et **non envoyée** (le jeu continue).
4. **Fin de phase** : le moteur coupe le jeu à `finJeuA` (connu dès `demarrerJeu`). Le classement rendu est contrôlé
   (complet, sans doublon, participants seulement) ; sinon tour annulé. Les joueurs partis et non revenus sont classés
   derniers (le premier parti est le dernier).
5. **Minimum de joueurs** : si les joueurs présents (humains connectés non partis + tous les bots) tombent sous
   `joueursMin`, le tour est annulé : tout de suite si `retourAutorise` est faux, sinon à la fin du jeu (le joueur a pu
   revenir).
6. **Déclaration vérifiée à l’enregistrement** (`verifierDeclaration`) : id en kebab-case unique, 3 ≤ joueursMin ≤
   joueursMax ≤ 8, `dureeJeuSecondes` ≤ 150, `dureeMaxSecondes` ≤ 240 et ≥ intro (15 s) + jeu + résultats (15 s), textes
   français obligatoires. Le serveur refuse de démarrer avec une déclaration invalide, message à l’appui.

## Déclaration (`DeclarationMiniJeu`)

Champs v1 ajoutés (les anciens restent) :
- `contrat?: 1` : version du contrat visée (mettre `1`).
- `absent?: "dernier" | "valeur_par_defaut"` (défaut `"dernier"`, comportement actuel) : le moteur classe toujours un
  joueur parti en fin de classement ; `"valeur_par_defaut"` déclare que le jeu applique une réponse neutre aux absents.
- `besoins` : capacités exigées de l’hôte. Le cœur déclare `CAPACITES_HOTE = ["audioTele", "saisieTexte"]`
  (`verification.ts`) ; un jeu n’est **tirable que si tous ses besoins sont couverts** (`camera`, `micro`, `capteurs`
  ne le sont pas). Quand l’hôte saura gérer une capacité, l’ajouter à `CAPACITES_HOTE`.

## Contexte (`ContexteMiniJeu`)

Champs d’origine inchangés (`joueurs`, `classementActuel`, `nombreJoueurs`, `graine`, `numeroTour`, `toursTotal`,
`dejaJoue`, `horloge`, `tele`, `telephone`, `signaler`). Ajouts et précisions :

| Champ | Rôle |
| --- | --- |
| `reglages.sonTele` | Réglage réel de la partie (`s.sonTele`, `true` par défaut) |
| `langue` | `"fr"` (seule langue servie aujourd’hui) |
| `alea` | `suivant()`, `entier(min, max)` inclus, `choisir(liste)` : dérivé de `graine`. Seule source de hasard autorisée |
| `horloge.apres(ms, rappel)` | Renvoie `{ annuler() }` (l’ignorer reste permis). Rappel protégé par le cœur |
| `finJeuA()` | Heure de fin **réelle** du jeu (repère de `horloge.maintenant()`), `null` avant le jeu. À afficher dans la vue (`finA`), jamais « maintenant + durée » : le moteur peut raccourcir la durée déclarée |
| `presents()` | Ids dont on peut attendre un message : humains connectés non partis + bots actifs **qui ont une stratégie**. Recalculé à chaque appel |
| `classer(scores, departage?)` | Classement complet sans ex æquo : plus grand score d’abord ; `departage(a, b) < 0` met `a` devant ; sinon ordre de `joueurs`. Un joueur absent de `scores` est derrière |

### Minuteurs : ce qui se passe au changement de sous-phase

Le moteur **annule tous les minuteurs du jeu** quand la sous-phase change (intro → jeu, jeu → résultats). Un minuteur
posé en intro et voulu en jeu doit être reposé dans `demarrerJeu` (idem pour les résultats). Le minuteur renvoyé permet
d’annuler soi-même un minuteur précis avant. `detruire()` est toujours appelé en fin de parcours.

## Bots

- `messageBot(alea, joueur)` : un seul message entre 1 s et min(durée × 0,6 ; 20 s) après le début du jeu.
- `strategieBot(ctx): Iterable<{ apresMs, message }>` (prioritaire) : plusieurs messages ; `apresMs` est un délai **depuis
  le début du jeu**, ignoré s’il dépasse la durée du jeu ; 50 messages au plus par bot. `ctx` = `{ joueur, joueurs, alea
  (propre au bot, reproductible), dureeJeuMs, graine }`. Les messages passent par le même chemin qu’un humain (taille,
  débit, schéma).
- **Bot passif** : sans `strategieBot` ni `messageBot`, le bot ne joue pas et `ctx.presents()` l’exclut. Un jeu qui
  attend « tous les présents » (`[...ctx.presents()].every(...)`) ne dépend donc jamais d’un bot muet. En revanche
  `ctx.joueurs` contient tous les bots : classer un bot muet est normal (il n’a rien joué).

## Schémas (`schema.ts`)

Format minimal maison, sans dépendance, construit avec `S` : `S.objet({ champs }, { facultatifs, libre })`,
`S.chaine(max, min?)`, `S.nombre(min, max)`, `S.entier(min, max)`, `S.enum(...)`, `S.tableau(items, max)`,
`S.booleen()`, `S.nul()`, `S.ou(...)`, `S.tout()`. Un objet est strict par défaut (champ inconnu refusé, `__proto__`
compris). `validerSchema(schema, valeur)` renvoie `null` ou la raison. Déclarez-les dans le module : `messages` (vers
le jeu) et `vues: { tele, telephone }` (vers les clients, facultatif). Le schéma vérifie la **forme** ; les règles du
jeu (« déjà répondu », bornes fines, texte d’erreur affiché au joueur) restent dans `recevoir`.

## Développement

- `BLINK_MINI_JEU=<id>` (variable d’environnement du serveur) force ce mini-jeu à chaque tour. Identifiant inconnu, ou
  nombre de joueurs hors de ses bornes : ignoré avec un avertissement au journal (sélection normale).
- Banc de conformité : `apps/server/tests/conformite/banc.ts` (`verifierConformiteMiniJeu(module)`), exécuté pour chaque
  jeu du registre par `tests/conformite-mini-jeux.test.ts`. Point d’accroche : `verificationsSupplementaires`, branché par `tests/conformite/design-web.ts` (règles de
  `DESIGN.md` vérifiables dans le code web du jeu). Aides : `tests/aides-mini-jeu.ts` (`bancMiniJeu`, `instanceTest`,
  `contexteTest`), `jouerParcours` dans `tests/conformite/banc.ts`, `HorlogeSimulee` (exécute vraiment les minuteurs)
  dans `src/moteur/horloge.ts`. Documentation complète du contrat : [docs/mini-jeux/README.md](../../../../docs/mini-jeux/README.md).
- Convention : le fichier du jeu s’appelle `<id>.ts` dans ce dossier (le banc y cherche `Math.random`, `Date.now`,
  `setTimeout`).

## Règles du jeu à respecter

Hasard par `ctx.alea` seulement ; ni `Math.random`, `Date.now`, `setTimeout`, ni accès réseau ou fichier ; classement
complet sans ex æquo ; un absent ou un bot passif ne bloque jamais la phase (`ctx.presents()`) ; textes visibles en
français avec espace insécable avant « : ; ! ? » et apostrophe ’ ; l’état de l’instance reste dans la fermeture. Une
instance n’est pas sérialisée : après un redémarrage du serveur, la phase recommence à son début (d’après l’analyse du
code, non vérifié par un essai).
