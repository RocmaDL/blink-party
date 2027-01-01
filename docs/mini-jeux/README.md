# Mini-jeux : guide du développeur (contrat v1)

Ce guide s’adresse à quelqu’un qui écrit un mini-jeu sans connaître le reste du projet. Il complète le pas-à-pas de `docs/ajouter-un-mini-jeu.md`. Ce qu’un jeu doit respecter pour être livré, et le comportement du bot : [normes.md](normes.md).

Un mini-jeu a deux moitiés :

- **un module serveur** (`apps/server/src/mini-jeux/<id>.ts`) : les règles, les minuteurs, le classement. Il ne voit jamais le navigateur. Référence : `apps/server/src/mini-jeux/contrat.ts` et `apps/server/src/mini-jeux/README.md` ;
- **un rendu** pour la télé et pour le téléphone : il affiche la dernière `vue` envoyée par le module et transmet les messages du joueur. Il ne calcule ni score ni classement.

Les écrans se montent avec une bibliothèque de composants commune, `apps/web/src/composants` : son [guide](../../apps/web/src/composants/README.md), son [registre](../../apps/web/src/composants/REGISTRE.md) et son catalogue, `/dev/composants`.

Le module rend un classement ; le moteur décide de ce qu’il rapporte (`game-design/08-contrat-mini-jeu.md`). Un mini-jeu ne touche jamais aux pièces, aux Blinks, aux objets ni au plateau.

## 1. Choisir le rendu

Chaque surface (télé, téléphone) déclare son type de rendu dans le registre web `apps/web/src/mini-jeux/index.ts`, avec `modulePourManifeste` (`apps/web/src/mini-jeux/rendu.tsx`).

| Rendu | Quand le choisir | Télé | Téléphone |
| --- | --- | --- | --- |
| `react` (par défaut) | Le cas général : formulaires, choix, listes, petites animations CSS | Oui | Oui |
| `iframe` HTML ou canvas | Dessin libre, jeu déjà écrit en JavaScript, PixiJS | Oui | Oui |
| `iframe` export Godot | Scène animée lourde sur la télé | Oui | Non : un export Godot est trop lourd pour un téléphone |

- **React.** Le composant est chargé en différé, au premier affichage du jeu : `modulePourManifeste(reactDiffere(() => import("./mon-jeu").then((m) => m.monJeu)))`. Le générateur écrit une entrée directe `"mon-jeu": monJeu` (composants `{ Tele, Telephone }` sans `rendu`) ; les deux formes fonctionnent.
- **Iframe.** `{ type: "iframe", url, titre, sons?, delaiPretMs? }`. La page vit dans une iframe isolée (`sandbox="allow-scripts"`, sans `allow-same-origin`) et parle au site par le protocole `blink-hote/1` : voir [protocole-blink-hote.md](protocole-blink-hote.md).

Dans tous les cas, le module serveur est le même : il ne sait pas ce qui le dessine.

## 2. Les trois exemples

| Exemple | Rendu | Fichiers |
| --- | --- | --- |
| `compte-juste` | React, télé et téléphone. Jeu de production, modèle à copier | `apps/server/src/mini-jeux/compte-juste.ts`, `packages/shared/src/mini-jeux/compte-juste.ts`, `apps/web/src/mini-jeux/compte-juste/` |
| `exemple-cibles` | Iframe HTML/canvas, une seule page pour les deux surfaces | `apps/server/src/mini-jeux/exemples/cibles.ts`, `apps/web/exemples/cibles/index.html` |
| `exemple-cibles-godot` | Télé en export Godot, téléphone en page HTML | `apps/server/src/mini-jeux/exemples/cibles-godot.ts`, `outils/mini-jeu-godot/` (projet Godot), export dans `apps/web/exemples/godot-cibles/` |

`exemple-cibles` montre les outils du contrat v1 : `ctx.finJeuA()`, cinq vagues (`ctx.manches`), dont une seule à l’entraînement, `ctx.classer`, un schéma `messages`, un schéma `vues.tele` et un `bot` qui envoie plusieurs messages. `exemple-cibles-godot` réutilise le même module serveur ; seuls l’identifiant et le nom changent.

Les exemples ne sont jamais au registre de production :

- côté serveur, ils n’entrent au registre que si `BLINK_MINI_JEUX_EXEMPLES=1` (`apps/server/src/mini-jeux/index.ts`). Pour en jouer un dans une vraie partie : `BLINK_MINI_JEUX_EXEMPLES=1 BLINK_MINI_JEU=exemple-cibles` ;
- côté web, ils ne sont ajoutés au registre qu’en développement (`apps/web/src/mini-jeux/exemples.ts`), et leurs pages sont servies par la route de développement `/dev/exemples/…` (fichiers dans `apps/web/exemples/`) ;
- la page « jouer seul » les propose toujours.

L’export Godot n’est pas versionné (`apps/web/exemples/godot-*/` est dans `.gitignore`). Pour le produire : `bash outils/mini-jeu-godot/exporter.sh` (détails dans [protocole-blink-hote.md](protocole-blink-hote.md#export-godot)).

## 3. Jouer un mini-jeu seul

Page de développement : `/dev/mini-jeu` (liste), puis `/dev/mini-jeu/<id>`. Lancer le site (`npm run dev` à la racine, ou `npm run dev -w @blink/web`) ; rien n’est nécessaire côté serveur. Les fichiers de ces pages portent l’extension `dev.tsx` : `next.config.ts` ne les compile pas en production.

La liste contient le registre réel (donc aussi les jeux créés par le générateur) et les exemples (`apps/web/src/dev/catalogue-mini-jeux.ts`). La page (`apps/web/src/dev/JouerSeul.tsx`) fait tourner le **vrai module serveur dans le navigateur**, piloté par l’hôte local (`apps/server/src/mini-jeux/hote-local.ts`), avec les vrais écrans : `HoteMiniJeu` pour la télé, `EcranTelephone` pour chaque téléphone.

Réglages (bouton « Appliquer et relancer ») :

- **Joueurs** : de `joueursMin` à `joueursMax` ;
- **Téléphones humains** : 0 à 4 téléphones simulés, pilotés à la souris ; les autres joueurs sont des bots ;
- **Graine** : 12345 par défaut. La même graine rejoue le même essai dans la page ;
- **Déjà joué** : intro courte (7 s) et `ctx.dejaJoue` à vrai.

Commandes pendant l’essai :

- **Vitesse de l’horloge** : ×1, ×2 ou ×4. L’horloge locale avance du temps réel multiplié par la vitesse ; les jeux en iframe reçoivent la vitesse dans `init.vitesseHorloge` ;
- **Forcer la fin de la phase** : intro → jeu, jeu → résultats, résultats → fin ;
- **Déconnecter / Reconnecter** chaque téléphone humain : le jeu reçoit `joueurDeconnecte` et `joueurReconnecte`, le minimum de joueurs est vérifié ;
- **Relancer** : nouvel essai avec les mêmes réglages.

Sous les écrans : le classement final (avec les joueurs partis en cours de jeu), la raison d’une annulation, les faits marquants et un journal (erreurs du jeu, vues refusées, messages refusés par le schéma, débit dépassé).

### Ce qui diffère du vrai moteur

L’hôte local recopie le chaînage des phases de `apps/server/src/moteur/mini-jeu-moteur.ts` et réutilise les mêmes fonctions pures (classement, schémas, tailles, vérification de la déclaration, horloge simulée). Il reprend les mêmes limites (2 Ko, 10 messages par seconde, 16 Ko par vue), les mêmes durées (`DUREES` de `apps/server/src/moteur/reglages.ts`), le même calcul de la durée du jeu, le même contrôle du classement, la même règle de minimum de joueurs et les mêmes textes de refus. Différences :

- **Pas de récompenses ni de plateau.** Après les résultats, la page s’arrête (« termine ») ; un tour annulé affiche sa raison, sans gain du rang ⌈N/2⌉.
- **Ni film, ni vote « Passer ».** L’entraînement se joue à part, avec l’option `entrainement` de l’hôte local ; le vrai moteur l’enchaîne avec le jeu.
- **Pas de sélection.** Le jeu est imposé ; ses `besoins` ne sont pas comparés à `CAPACITES_HOTE`. Un nombre de joueurs hors des bornes est refusé au démarrage.
- **Tous les joueurs participent.** Pas de spectateur, personne n’est absent au lancement.
- **Seuls les téléphones humains se déconnectent.** Un bot ne part jamais, et aucun bot ne reprend la place d’un humain parti (le moteur le fait avec `bots.reprendre`).
- **Les bots jouent toujours.** Dans une partie, ils ne jouent qu’en mode test (`botsActifs`). Le code qui les pilote est le même (`pilote-bots.ts`).
- **Contexte simplifié** : `reglages.sonTele` vaut `true`, `numeroTour` et `toursTotal` valent 1, `classementActuel` suit l’ordre j1, j2…
- **Graine** : la graine de la page n’est pas celle d’une partie (le moteur dérive la graine du tour de celle de la partie, du numéro du mini-jeu et du tour), et `ctx.alea` n’est pas initialisé de la même façon. Un essai se rejoue dans la page, pas dans une vraie partie.
- **Journal** : les erreurs vont dans le journal de la page, pas dans la console du serveur. Un message refusé par le schéma y est noté ; le moteur le refuse sans le journaliser.
- **Pas de reprise après redémarrage** : rien n’est sauvegardé.

## 4. Banc de conformité

Le test de chaque jeu (`apps/server/tests/mini-jeu-<id>.test.ts`) appelle `verifierMiniJeu`, qui contrôle tous [les critères « Tests »](normes.md#les-critères). `apps/server/tests/conformite-mini-jeux.test.ts` refuse un jeu du registre dont le test ne l’appelle pas, ou qui n’a pas de fiche.

Cette section détaille le critère « Conforme au contrat » : le banc commun (`apps/server/tests/conformite/banc.ts`, `verifierConformiteMiniJeu(module)`), compris dans `verifierMiniJeu` et lancé seul sur les exemples (`conformite-exemples.test.ts`). Il joue le mini-jeu par le **vrai moteur** (`Partie`), avec une horloge simulée qui exécute les minuteurs.

Ce qu’il vérifie, pour chaque module :

1. déclaration valide (`verifierDeclaration`) et présente au registre ;
2. typographie française des textes de déclaration ;
3. aucune occurrence de `Math.random`, `Date.now`, `new Date`, `performance.now`, `crypto.random…`, `setTimeout` ni `setInterval` dans le fichier du jeu (commentaires exclus). Le fichier doit s’appeler `src/mini-jeux/<id>.ts` (exemples : `src/mini-jeux/exemples/<id sans « exemple- »>.ts`) ;
4. un parcours complet à chaque nombre de joueurs de `joueursMin` à `joueursMax` : tour non annulé, classement complet sans doublon, messages des bots acceptés par le schéma, aucune erreur journalisée, au moins une vue, chaque vue sérialisable, de 16 Ko au plus et en typographie française ;
5. un parcours avec un humain muet et des bots seuls, sans blocage ;
6. chaque joueur qui part puis revient en intro, au début du jeu, au milieu du jeu et aux résultats : pas d’annulation, classement complet ; puis un joueur parti pour de bon à chacun de ces moments : la partie avance ;
7. des messages hostiles (nuls, énormes, imbriqués, `__proto__`…) envoyés par le moteur, puis directement à l’instance : jamais d’exception, rien de pollué ;
8. une exception injectée dans un minuteur du jeu : tour annulé, serveur intact ;
9. la première fois dans la partie : le film, l’entraînement jeté, puis le vrai jeu avec une instance neuve ;
10. deux parcours à graine identique : mêmes vues, même classement.

S’y ajoutent les règles de `DESIGN.md` vérifiables dans le code web (`apps/server/tests/conformite/design-web.ts`, qui appelle `apps/web/src/mini-jeux/design.ts`) sur `apps/web/src/mini-jeux/<id>/` et, pour un exemple, `apps/web/exemples/<id sans « exemple- »>/`.

Commandes (depuis la racine) :

```bash
npm run verifier-mini-jeu -- <id>                  # bilan complet de votre jeu
npm run test -w @blink/server -- mini-jeu-<id>     # ses essais seuls (banc compris)
npm run test -w @blink/server -- conformite        # exemples, et présence des essais de chaque jeu
npm run test -w @blink/server -- hote-local        # hôte local de la page « jouer seul »
npm run test -w @blink/web                         # règles de design, bibliothèque, générateur, protocole de l’iframe
```

Aides de test : `PartieEssai` (`tests/conformite/partie-essai.ts`, voir [Écrire les essais](normes.md#écrire-les-essais)), `apps/server/tests/aides-mini-jeu.ts` (`bancMiniJeu`, `contexteTest`, `avancerJusquaSousPhase`), `jouerParcours` dans `banc.ts`, et l’horloge simulée `HorlogeSimulee` (`apps/server/src/moteur/horloge.ts`), qui exécute les minuteurs quand on l’avance.

## 5. Erreurs fréquentes

Tirées de ce que vérifient `verification.ts`, `schema.ts`, le banc et `design.ts`.

**Déclaration refusée au démarrage du serveur** (`verifierDeclaration`, le message liste chaque problème) :

- identifiant pas en kebab-case (`Tape_Taupe`, accent, plus de 40 caractères) ou déjà enregistré ;
- `dureeMaxSecondes` inférieure à intro (15 s) + `dureeJeuSecondes` + résultats (15 s) ; `dureeJeuSecondes` hors de 30 à 900 ; `dureeMaxSecondes` au-delà de 930 ; `manches` hors de 1 à 12 ;
- `joueursMin` ou `joueursMax` hors de 3 à 10, ou `joueursMin` plus grand que `joueursMax` ;
- `nom`, `regleEnUnePhrase`, `rappelEnUnePhrase` ou `regleDepartage` sans texte `fr` ;
- `contrat` différent de 1, `absent` autre que `"dernier"` ou `"valeur_par_defaut"`, `besoins` inconnu, `retourAutorise` ou `contenuRenouvelable` non booléen.

**Module refusé au démarrage du serveur** (`verifierModule`) : `bot` absent ou incomplet, `messages` absent, ou un reste de `strategieBot` ou `messageBot`, remplacés par `bot`.

**Jeu jamais tiré** sans message d’erreur : un besoin `camera`, `micro` ou `capteurs`. Seuls `audioTele` et `saisieTexte` sont couverts (`CAPACITES_HOTE`).

**Le banc échoue** :

- `Math.random`, `Date.now`, `setTimeout`… dans le fichier, même dans du code mort. Utiliser `ctx.alea` et `ctx.horloge` ;
- fichier mal nommé : le banc cherche `src/mini-jeux/<id>.ts` ;
- espace normale ou absente avant « : ; ! ? », ou apostrophe droite, dans une déclaration ou dans une chaîne de vue qui contient une espace. Utiliser U+00A0 et ’ ;
- état gardé hors de `creer` (variable de module) : le rejeu à graine identique diverge ;
- `recevoir` qui lève une exception sur un message inattendu : le banc l’appelle aussi sans passer par le schéma. Valider entièrement le message, même avec un schéma ;
- vue refusée (non sérialisable, plus de 16 Ko, non conforme à `vues`) : elle est journalisée comme erreur, et le banc exige zéro erreur.

**Messages refusés** (le joueur voit « Message invalide. ») : le schéma `messages` est strict. Un champ inconnu est refusé ; un champ facultatif doit figurer dans `facultatifs` ; `S.nombre` refuse `NaN` et l’infini, `S.entier` refuse un décimal. Au-delà de 2 Ko : « Message trop gros ou invalide. ». Au-delà de 10 messages par seconde et par joueur, le surplus est ignoré sans réponse.

**Phase qui ne se termine qu’au chrono** : le jeu attend `ctx.joueurs` ou les joueurs `connecte`. Il faut attendre `ctx.presents()`, qui exclut les absents et un bot en panne.

**Entraînement qui ne finit pas** : le jeu compte ses manches avec une constante au lieu de `ctx.manches`, ou attend une durée. Le moteur coupe à 90 s et passe au vrai jeu ; le critère `entrainement` le refuse.

**Minuteur qui ne se déclenche pas** : le moteur annule tous les minuteurs du jeu à chaque changement de sous-phase. Un minuteur posé dans `demarrerIntro` et voulu pendant le jeu doit être reposé dans `demarrerJeu`.

**Compte à rebours faux** : affichez la fin de la manche en cours, bornée par `ctx.finJeuA()`, jamais « maintenant + durée déclarée » : le moteur peut raccourcir la phase. Côté web, `useCompteARebours(finA, maintenant)` ; dans une iframe, `hote.maintenant()`.

**Tour annulé** :

- classement incomplet, avec doublon ou avec un identifiant inconnu : utiliser `ctx.classer(scores, departage)` ;
- exception dans `creer`, `demarrerIntro`, `demarrerJeu`, `terminer` ou dans un rappel de minuteur ;
- trop de départs : présents (humains connectés et tous les bots) sous `joueursMin`.

**Règles de design** (`design.ts`, `npm run test -w @blink/web`) :

- `#FFD23F` (jaune du Blink) dans un mini-jeu ;
- transition ou `@keyframes` sur autre chose que `transform`, `translate`, `scale`, `rotate` et `opacity` ;
- texte de moins de 36 px dans un composant `Tele…` ou un fichier `tele*.css` ;
- bouton de moins de 48 px dans un composant `Telephone…` ou un fichier `telephone*.css` ;
- couleur, police, ombre ou rayon en dur : prendre un jeton de `apps/web/src/styles/tokens.css` ;
- rayon composé de plusieurs jetons, ou un jeton posé sur un seul coin : les jetons sont elliptiques, le navigateur jetterait la ligne ;
- `color-mix`, que la télé ne connaît pas, hors d’un composant `Telephone…` ou d’un fichier `telephone*.css`.

Les tailles de la télé et du téléphone ne se contrôlent qu’avec ces noms : appeler les composants `Tele…` et `Telephone…`. Le contrôle ne lit que les valeurs écrites en dur. Une ligne justifiée s’exempte avec le commentaire `design-ok: <raison>`, sur la ligne ou juste au-dessus. Dans une page HTML d’iframe, les règles de taille ne s’appliquent pas.

**Règles de la bibliothèque** (même commande) :

- `[balise]` : `<button>`, `<input>`, `<textarea>`, `<select>` ou un minuteur écrit à la main. Le message nomme le composant à prendre ;
- `[classe]` : classe `bp-…` écrite ou restylée dans un jeu, ou classe absente du `.css` du jeu ;
- `[copie]` : composant refait sous un autre nom, styles d’un composant recopiés, styles ou fonction repris d’un autre jeu. À mettre en commun dans `src/composants` ;
- registre périmé : `npm run composants`, puis versionner les fichiers modifiés.

Exemption motivée : `biblio-ok: <raison>`.

**Iframe** :

- écran de repli après 10 s (« L’écran de ce mini-jeu ne répond pas » sur la télé, « Ce mini-jeu ne se charge pas » sur le téléphone) : la page n’a pas appelé `hote.pret()` (Godot : `BlinkMiniJeu.pret()`), ou a signalé une erreur ;
- `envoyer` depuis la télé : ignoré, la télé n’envoie rien au serveur ;
- son qui ne joue pas : le son doit figurer dans `sons` du manifeste, et seule la télé joue des sons ;
- `fetch`, cookies ou `localStorage` vers le site : impossibles, l’iframe n’a pas d’origine. Tout ce dont le jeu a besoin passe par sa vue.
