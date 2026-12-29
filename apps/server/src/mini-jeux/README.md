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
6. **Module vérifié à l’enregistrement** (`verifierModule`) : `bot` et `messages` obligatoires, déclaration valide (`verifierDeclaration`) : id en kebab-case unique, 3 ≤ joueursMin ≤
   joueursMax ≤ 8, `manches` de 1 à 12, `dureeJeuSecondes` de 30 à 900, `dureeMaxSecondes` ≤ 930 et ≥ intro (15 s) + jeu +
   résultats (15 s), textes français obligatoires. Sinon le serveur refuse de démarrer, et son message dit quoi écrire.

## Cycle

| Dans la partie | Sous-phases |
| --- | --- |
| Première fois | `intro` (film `presentations/<id>.mp4`), `entrainement` (une manche pour de faux), `jeu`, `resultats` |
| Déjà joué | `intro` (rappel de 7 s, sans film), `jeu`, `resultats` |

Le film s’arrête quand tous les humains connectés ont voté « Passer », quand la télé dit qu’il est fini, ou 3 s après sa
durée (`moteur/presentation-moteur.ts`). L’entraînement s’arrête sur `signaler.jeuTermine()`, sur le même vote, ou au bout
de 90 s. Il a sa propre instance : `ctx.entrainement` vaut `true`, `ctx.manches` vaut 1, la graine est différente. Son
résultat, ses souvenirs et ses départs sont jetés ; une exception y mène au vrai jeu, sans annuler le tour. Une fois
remplacée, l’instance n’a plus aucun effet. Sans humain connecté, ni film ni entraînement.

## Souvenirs

`terminer` peut rendre `souvenirs` (dessins, mèmes ; types dans `packages/shared/src/souvenirs.ts`). Le moteur vérifie
chacun (64 Ko au plus, 200 par partie), journalise ce qu’il écarte et enregistre le reste. Ils se relisent sur
`GET /souvenirs/<jeton>`, dont le jeton est montré au podium. Les images de fond des mèmes sont servies par
`GET /souvenirs/image/<id du modèle>`.

## Déclaration (`DeclarationMiniJeu`)

Champs v1 ajoutés (les anciens restent) :
- `manches?: number` (défaut 1) : c’est lui qui fixe la longueur du jeu. `dureeJeuSecondes` n’est qu’un garde-fou, au cas
  où personne ne répond jamais : `dureeJeuManches(manches, mancheMaxMs)` le calcule.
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
| `manches` | Nombre de manches à jouer : `declaration.manches`, ou 1 à l’entraînement. `manches.ts` s’en sert (`derniereManche`, `avancementManche`) |
| `entrainement` | `true` pendant la manche pour de faux jouée avant le vrai jeu. La faire courte et facile, puis `signaler.jeuTermine()` |
| `presents()` | Ids dont on peut attendre un message : humains connectés non partis + bots actifs, sauf un bot en panne. Recalculé à chaque appel |
| `classer(scores, departage?)` | Classement complet sans ex æquo : plus grand score d’abord ; `departage(a, b) < 0` met `a` devant ; à 0, tirage au sort dérivé de la graine du tour. Un joueur absent de `scores` est derrière |

### Minuteurs : ce qui se passe au changement de sous-phase

Le moteur **annule tous les minuteurs du jeu** quand la sous-phase change (intro → jeu, jeu → résultats ; de l’entraînement au vrai jeu, l’instance change aussi). Un minuteur
posé en intro et voulu en jeu doit être reposé dans `demarrerJeu` (idem pour les résultats). Le minuteur renvoyé permet
d’annuler soi-même un minuteur précis avant. `detruire()` est toujours appelé en fin de parcours.

## Bots

`bot.question(vue)` et `bot.repondre(ctx)` sont écrits par l’auteur du jeu : ce que le bot reçoit, renvoie et n’a pas le
droit de savoir est dans [normes.md](../../../../docs/mini-jeux/normes.md#le-bot). Types : `BotMiniJeu` dans `contrat.ts`.

`pilote-bots.ts` fait le reste, avec une seule logique pour la vraie partie, « jouer seul », les essais et le simulateur :
il montre à chaque bot la vue de son téléphone, appelle `repondre` une fois par question, annule les messages en attente
quand la question change et envoie les autres par le même chemin qu’un humain (taille, débit, schéma), 50 au plus par
question. Un bot dont le code lève une exception se tait jusqu’à la fin et sort de `ctx.presents()` ; la partie continue.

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
- Vérifier un jeu : `npm run verifier-mini-jeu -- <id>`. Critères : [normes.md](../../../../docs/mini-jeux/normes.md).
  Banc, aides de test, erreurs fréquentes : [docs/mini-jeux/README.md](../../../../docs/mini-jeux/README.md).
- Convention : le fichier du jeu s’appelle `<id>.ts` dans ce dossier (le banc y cherche `Math.random`, `Date.now`,
  `setTimeout`).

## Règles du jeu à respecter

Hasard par `ctx.alea` seulement ; ni `Math.random`, `Date.now`, `setTimeout`, ni accès réseau ou fichier ; classement
complet sans ex æquo ; un absent ne bloque jamais la phase (`ctx.presents()`) ; textes visibles en
français avec espace insécable avant « : ; ! ? » et apostrophe ’ ; l’état de l’instance reste dans la fermeture. Une
instance n’est pas sérialisée : après un redémarrage du serveur, la phase recommence à son début (d’après l’analyse du
code, non vérifié par un essai).
