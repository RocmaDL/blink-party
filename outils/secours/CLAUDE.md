# Outil de secours : guide pour Claude

Serveur MCP « blink-secours » : il dépanne une partie en cours par le port privé du serveur du jeu. L’ordre des gestes et les interdits sont dans `src/consignes.ts`, que Claude Code te donne avec les outils. Ce fichier dit le reste.

## Pendant une partie

- **Aucun fichier du dépôt ne change.** En développement, écrire dans `apps/server/src` ou `packages/shared/src` redémarre le serveur en pleine partie. Un bug se note, il se corrige après.
- N’appelle jamais le port de secours à la main, n’ouvre pas `.secours/jeton`, ne touche pas à la base : les outils passent par les règles du jeu, un script non.
- Aucun outil ne convient ? Mets en pause, note le bug, dis-le franchement et propose ce qui s’en approche (rejouer le tour, sauter le mini-jeu).
- Le serveur ne répond plus : `docker ps`, puis les journaux du conteneur du serveur. Le redémarrer demande l’accord de la personne ; la partie repart du début du tour, en pause si elle l’était.

## Choisir le geste

| Constat dans « voir_partie » | Geste |
| --- | --- |
| « BLOQUÉE » | `passer_etape` « suite » : sans minuteur, elle recommence l’étape |
| Tourne, mais l’étape n’en finit pas | `passer_etape` « suite » |
| Le même blocage revient après « rejouer » | `passer_etape` « sauter » |
| Un nombre faux chez un joueur | `corriger_joueur`, en écart |
| Plusieurs joueurs touchés, ou un achat, un vol, un échange mal faits | `lister_sauvegardes`, puis `revenir_a_une_sauvegarde` |
| « TÉLÉPHONE DÉCONNECTÉ » | Demande d’abord de rouvrir la page ; sinon `confier_a_un_bot` |
| « attend un téléphone » après un redémarrage | Qu’un joueur rouvre la page ; rien d’autre à faire |

Un retour en arrière efface les corrections faites après la sauvegarde : l’essai les cite, refais celles qui valent encore. Les dés sont les mêmes que la première fois. Si le bug vient d’un tirage, `nouveaux_tirages`.

## Après la partie : corriger un bug noté

1. `lister_bugs`, puis le fichier `.md` du bug : récit, gestes, journal, erreurs du serveur.
2. Le `.json` à côté contient `avant.sauvegarde` (début du tour ou de la phase) et `avant.etat` (instant exact). Rejoue dans un test de `apps/server/tests` :

   ```ts
   const bug = JSON.parse(readFileSync("bugs-a-corriger/001-….json", "utf8"));
   const partie = Partie.restaurer({ code: "ABCD", horloge, ecouteur }, bug.avant.sauvegarde, { attendreRetourHumain: false });
   ```

   Les dés sont ceux de la vraie partie : mêmes actions, même résultat.
3. Une fois le bug corrigé et testé : `noter_bug` avec `numero` et `corrige: true`.

Un test ne lit jamais `bugs-a-corriger`, absent du dépôt : recopie dedans le strict nécessaire, sans les pseudos.

## Deux jeux lancés en même temps

L’outil trouve seul le serveur qui porte la partie. Le port habituel (2568) lit `.secours/jeton` ; tout autre serveur a son sous-dossier, nommé par son port. Pour une version de production lancée à côté du développement :

```sh
mkdir -p .secours/2668 && chmod 700 .secours/2668
PORT_SECOURS=2668 DOSSIER_SECOURS=./.secours/2668 docker compose -p AUTRE_NOM -f docker-compose.prod.yml up -d
```

Ajoute les autres ports de cette version (`PORT_WEB`, `PORT_SERVEUR`, `PORT_BASE`) et son volume. Crée le dossier avant : sinon Docker le crée pour root et l’outil reste éteint.

## Modifier l’outil

- Règles du dépannage : `apps/server/src/moteur/secours.ts`. Tout passe par `p.transaction`, et une correction s’applique aussi au point de reprise (`modifierPointReprise`), sinon un redémarrage l’efface.
- Port privé : `apps/server/src/secours/` (jeton, contrôles, commandes, journal). Outils et textes : `outils/secours/src/`.
- Paquet autonome, hors des espaces de travail : `npm ci --prefix outils/secours`, puis `npm run typecheck` et `npm test` avec le même `--prefix`. Node lit le TypeScript directement, sans étape de construction.
- Rien sur la sortie standard : elle porte le protocole. Consignes et descriptions sous 4 096 caractères, Claude Code coupe au-delà.
- Essai complet avec un vrai client MCP : `npx vitest run --root apps/server tests/secours-mcp.test.ts`.
