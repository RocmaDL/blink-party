# Ajouter un mini-jeu

Un mini-jeu se branche par contrat (`game-design/08-contrat-mini-jeu.md`) : un module serveur, des types partagés, deux écrans web. Un générateur crée tout le squelette ; vous n’écrivez que la logique et les écrans.

Documentation détaillée dans `docs/mini-jeux/` : [vue d’ensemble pour développeur](mini-jeux/README.md) (rendus, exemples, page « jouer seul », banc de conformité, erreurs fréquentes) et [protocole des jeux en iframe](mini-jeux/protocole-blink-hote.md). Référence des types : `apps/server/src/mini-jeux/contrat.ts` et `apps/server/src/mini-jeux/README.md`.

## 1. Créer le squelette

```bash
npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"
# exemple
npm run nouveau-mini-jeu -- tape-taupe "Tape-taupe"
```

L’identifiant est en minuscules, sans accent, avec des tirets (`tape-taupe`). Le générateur refuse un identifiant invalide ou déjà pris et n’écrase jamais rien. Il crée quatre fichiers et les déclare dans les trois registres.

| Fichier | Rôle |
| --- | --- |
| `apps/server/src/mini-jeux/<id>.ts` | Module serveur : déclaration, règles, classement, bots |
| `packages/shared/src/mini-jeux/<id>.ts` | Types des vues et des messages (exportés par `packages/shared/src/index.ts`) |
| `apps/web/src/mini-jeux/<id>/index.tsx` | Écrans `Tele` et `Telephone` (registre `apps/web/src/mini-jeux/index.ts`) |
| `apps/server/tests/mini-jeu-<id>.test.ts` | Appel du banc de conformité commun, puis vos tests de règle |

Le gabarit est jouable tout de suite : une cible secrète, chacun envoie un nombre, le plus proche gagne. Cherchez les `TODO` et remplacez la règle par la vôtre. Pour tout retirer : `npm run nouveau-mini-jeu -- --supprimer <id>` (fichiers et déclarations, seulement ceux créés par le générateur).

## 2. Coder la logique serveur

Dans `apps/server/src/mini-jeux/<id>.ts`, dans l’ordre.

1. **Déclaration** : nom, règle et rappel en une phrase, 3 à 8 joueurs, durées (jeu ≤ 150 s, total ≤ 240 s), règle de départage écrite.
2. **`creer(ctx)`** : tout l’état vit dans la fermeture. Le hasard vient de `ctx.alea` (dérivé de la graine), le temps de `ctx.horloge`, jamais de `Math.random()`, `Date.now()` ni `setTimeout`.
3. **`recevoir(joueur, message)`** : le message est de type `unknown`. Le cœur a déjà vérifié la taille, le débit et le schéma `messages` du module ; validez quand même le message entièrement. Renvoyez un texte français pour refuser, rien pour ignorer.
4. **Fin de phase** : appelez `ctx.signaler.jeuTermine()` quand tous les joueurs de `ctx.presents()` ont joué (humains connectés et bots qui jouent), sinon un absent fait durer la phase jusqu’au chrono. Affichez `ctx.finJeuA()` comme fin du jeu.
5. **`terminer()`** : classement complet, sans ex æquo : `ctx.classer(scores, departage)` le garantit. Le moteur décide des récompenses ; le mini-jeu n’écrit jamais sur pièces, Blinks, objets ni plateau.
6. **`detruire()`** : libère minuteurs et ressources.

## 3. Écrire les vues et les messages

- **Types** : dans `packages/shared/src/mini-jeux/<id>.ts`, une vue par étape (`intro`, `jeu`, `resultats`) pour la Télé et pour le téléphone, plus le type du message. Le serveur les produit, le web les lit.
- **Écrans** : dans `apps/web/src/mini-jeux/<id>/index.tsx`. Le web n’affiche que ce que la vue contient, sans calculer de score. Le téléphone envoie avec `envoyer(message)`. Les comptes à rebours passent par `useCompteARebours` et `useFractionRestante` (`src/lib/horloge.ts`).
- **Choix du rendu** : React par défaut (le gabarit). Pour un dessin libre ou un jeu JavaScript existant, une page HTML ou canvas dans une iframe ; pour une scène lourde sur la télé seulement, un export Godot. Le module serveur ne change pas. Voir [Choisir le rendu](mini-jeux/README.md#1-choisir-le-rendu) et [le protocole](mini-jeux/protocole-blink-hote.md).
- **Règles d’interface** : texte Télé de 36 px au moins, cibles tactiles de 48 px au moins, mouvement en `transform` et `opacity` seulement. Détails dans `apps/web/src/mini-jeux/README.md` et `DESIGN.md`. Avant de livrer, lancez `/slop-check`.
- **Aperçu sans serveur** : ajoutez des scénarios dans `apps/web/src/apercu/scenarios.ts` (page `/apercu`, développement seulement).

## 4. Tester

```bash
npm run typecheck -w @blink/server
npm run test -w @blink/server -- mini-jeu-<id>
npm run test -w @blink/server
npm run typecheck -w @blink/web
npm run test -w @blink/web
```

Complétez `apps/server/tests/mini-jeu-<id>.test.ts` avec les cas de votre règle (départage, bornes, messages invalides).

**Banc de conformité.** Le test généré appelle `verifierConformiteMiniJeu` (`apps/server/tests/conformite/banc.ts`), qui joue votre jeu par le vrai moteur : de `joueursMin` à `joueursMax` joueurs, bots seuls, départ et retour de chaque joueur à chaque sous-phase, messages hostiles, exception dans un minuteur, rejeu à graine identique, typographie des textes et des vues, absence de `Math.random`, `Date.now` et `setTimeout` dans le fichier. Il tourne aussi pour tout le registre, avec les règles de `DESIGN.md` vérifiables dans le code web : `npm run test -w @blink/server -- conformite`. Détails et erreurs fréquentes : [Banc de conformité](mini-jeux/README.md#4-banc-de-conformité).

**Jouer seul.** Lancez le site (`npm run dev -w @blink/web`) et ouvrez `/dev/mini-jeu/<id>` (page de développement, absente de la production). Le vrai module serveur tourne dans le navigateur avec la télé, 0 à 4 téléphones simulés et des bots : graine fixe, horloge à ×1, ×2 ou ×4, fin de phase forcée, déconnexion et retour de chaque téléphone, journal des erreurs. Aucun serveur à lancer. Écarts avec une vraie partie : [Ce qui diffère du vrai moteur](mini-jeux/README.md#ce-qui-diffère-du-vrai-moteur).

**Avec les bots, dans une vraie partie.** Si le module définit `strategieBot` (plusieurs messages, délais depuis le début du jeu) ou `messageBot` (un seul message), les bots du mode test jouent seuls : ils n’envoient que ce qu’un vrai joueur pourrait envoyer. Sans l’un ni l’autre, les bots ne jouent pas. Lancez la pile (`npm run dev`), créez une salle, ajoutez des bots (3 à 8 joueurs en tout), puis lancez la partie. Le mini-jeu est tiré au sort parmi ceux du registre qui acceptent le nombre de joueurs et dont les `besoins` sont couverts, jamais deux fois de suite. Pour l’imposer à chaque tour, lancez le serveur avec `BLINK_MINI_JEU=<id>`. Vérifiez aussi à la main qu’un téléphone déconnecté en cours de jeu ne bloque rien.

## 5. Liste de contrôle du contrat

Reprise de la section 8 de `game-design/08-contrat-mini-jeu.md`. Cochez chaque ligne avant de livrer.

- [ ] Déclaration complète, 3 à 8 joueurs gérés (ou un minimum et un maximum assumés).
- [ ] Intro de 15 s au plus, résultats de 15 s au plus, durée maximale respectée.
- [ ] Rappel court si déjà joué.
- [ ] Classement complet, sans ex æquo, départage écrit dans la déclaration.
- [ ] Un joueur déconnecté ne bloque jamais la phase.
- [ ] Hasard dérivé de la graine seulement.
- [ ] Aucune écriture sur pièces, Blinks, objets ou plateau.
- [ ] Textes en français (accents, apostrophe ’, espace insécable avant « : », « ? » et « ! ») et anglais si déclaré.
- [ ] Testé à 3 et à 8 joueurs, avec un joueur déconnecté en cours de jeu.
- [ ] La règle tient en une phrase.

Le banc de conformité couvre déjà : déclaration, chaque nombre de joueurs, déconnexions, graine, messages des bots, typographie des textes. Le reste (sens des textes, lisibilité, jeu à 8 en vrai) se vérifie à la main, sur la page « jouer seul » puis en partie.
