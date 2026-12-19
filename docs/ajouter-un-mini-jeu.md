# Ajouter un mini-jeu

Un mini-jeu se branche par contrat (`game-design/08-contrat-mini-jeu.md`) : un module serveur, des types partagés, deux écrans web. Un générateur crée tout le squelette ; vous n’écrivez que la logique et les écrans.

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
| `apps/server/tests/mini-jeu-<id>.test.ts` | Tests du contrat (déclaration, 3 et 8 joueurs, déconnexion, graine, bots) |

Le gabarit est jouable tout de suite : une cible secrète, chacun envoie un nombre, le plus proche gagne. Cherchez les `TODO` et remplacez la règle par la vôtre. Pour tout retirer : `npm run nouveau-mini-jeu -- --supprimer <id>` (fichiers et déclarations, seulement ceux créés par le générateur).

## 2. Coder la logique serveur

Dans `apps/server/src/mini-jeux/<id>.ts`, dans l’ordre.

1. **Déclaration** : nom, règle et rappel en une phrase, 3 à 8 joueurs, durées (jeu ≤ 150 s, total ≤ 240 s), règle de départage écrite.
2. **`creer(ctx)`** : tout l’état vit dans la fermeture. Le hasard vient de `new Alea(ctx.graine)`, jamais de `Math.random()`.
3. **`recevoir(joueur, message)`** : le message est de type `unknown`, validez-le entièrement. Renvoyez un texte français pour refuser, rien pour ignorer.
4. **Fin de phase** : appelez `ctx.signaler.jeuTermine()` quand tout le monde a joué. Ne comptez que les joueurs connectés (`joueurDeconnecte` / `joueurReconnecte`), sinon un absent bloque la phase.
5. **`terminer()`** : classement complet, sans ex æquo, avec un départage total (dernier recours : l’identifiant). Le moteur décide des récompenses ; le mini-jeu n’écrit jamais sur pièces, Blinks, objets ni plateau.
6. **`detruire()`** : libère minuteurs et ressources.

## 3. Écrire les vues et les messages

- **Types** : dans `packages/shared/src/mini-jeux/<id>.ts`, une vue par étape (`intro`, `jeu`, `resultats`) pour la Télé et pour le téléphone, plus le type du message. Le serveur les produit, le web les lit.
- **Écrans** : dans `apps/web/src/mini-jeux/<id>/index.tsx`. Le web n’affiche que ce que la vue contient, sans calculer de score. Le téléphone envoie avec `envoyer(message)`. Les comptes à rebours passent par `useCompteARebours` et `useFractionRestante` (`src/lib/horloge.ts`).
- **Règles d’interface** : texte Télé de 36 px au moins, cibles tactiles de 48 px au moins, mouvement en `transform` et `opacity` seulement. Détails dans `apps/web/src/mini-jeux/README.md` et `DESIGN.md`. Avant de livrer, lancez `/slop-check`.
- **Aperçu sans serveur** : ajoutez des scénarios dans `apps/web/src/apercu/scenarios.ts` (page `/apercu`, développement seulement).

## 4. Tester

```bash
npm run typecheck -w @blink/server
npm run test -w @blink/server
npm run typecheck -w @blink/web
```

Complétez `apps/server/tests/mini-jeu-<id>.test.ts` avec les cas de votre règle (départage, bornes, messages invalides).

**Avec les bots.** Si le module définit `messageBot(alea, joueur, vue)` (rappelé à chaque nouvelle vue téléphone du bot ; `undefined` = ne rien envoyer), les bots du mode test jouent seuls : ils n’envoient que ce qu’un vrai joueur pourrait envoyer. Lancez la pile (`npm run dev`), créez une salle, ajoutez des bots (3 à 8 joueurs en tout), puis lancez la partie. Le mini-jeu est tiré au sort parmi ceux du registre qui acceptent le nombre de joueurs, jamais deux fois de suite. Pour le voir plus souvent, essayez avec un nombre de joueurs que les autres mini-jeux n’acceptent pas, ou jouez plusieurs tours. Vérifiez aussi à la main qu’un téléphone déconnecté en cours de jeu ne bloque rien.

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

Le test généré couvre déjà : déclaration dans les limites, 3 et 8 joueurs, déconnexion, graine, messages des bots. Le reste (textes, durées réelles d’intro et de résultats, jeu à 8 en vrai) se vérifie à la main.
