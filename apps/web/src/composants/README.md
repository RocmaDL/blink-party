# Bibliothèque de composants

Les boutons, minuteurs, listes de joueurs et écrans de résultat de tous les mini-jeux vivent ici. Quand quelqu’un en améliore un, tous les jeux en profitent. Quand un jeu a besoin d’un autre aspect, il ajoute une variante, et le suivant la trouve toute prête.

- **Trouver un composant** : [REGISTRE.md](REGISTRE.md), ou `npm run composants -- --chercher minuteur`.
- **Le voir** : `/dev/composants` (site de développement). Chaque variante, sur la télé et au téléphone, avec le code à copier et les jeux qui s’en servent.
- **Contribuer** : [CLAUDE.md](CLAUDE.md). La même règle vaut pour un développeur et pour un agent IA.

## S’en servir dans un mini-jeu

```tsx
import { Bouton, Champ, Gabarit, Minuteur } from "../../composants";

<Gabarit
  consigne={<b>Tape le titre</b>}
  minuteur={<Minuteur finA={v.finA} maintenant={maintenant} />}
  bas={<Bouton large onClick={valider}>Envoyer</Bouton>}
>
  <Champ etiquette="Titre" valeur={saisie} surChange={setSaisie} surValide={valider} />
</Gabarit>
```

Rien à importer pour les styles. Un composant posé dans la télé prend ses tailles de télé, sans prop à passer.

Un écran courant se monte ainsi :

| Écran | Composants |
| --- | --- |
| Téléphone, introduction ou rang final | `EcranCentre` |
| Téléphone, en jeu | `BandeauTour`, puis `Gabarit` avec `Minuteur` en haut, `Champ` ou `Choix` au milieu, `Bouton` en bas |
| Téléphone, réponse partie | `BandeauTour`, puis `EcranCentre` variante `envoye` |
| Télé, en jeu | `BlocTitre` en haut, le dessin du jeu au milieu, `Minuteur` variante `chiffre`, `Colline` en bas (`faits` : qui a répondu). `Colonnes` quand le sujet a besoin d’un côté |
| Télé, révélation | `BlocTitre` variante `reponse` ou `chiffre`, puis `Colline` avec `mots` (les points) et `regards` (l’humeur) |
| Télé, écran final | `BlocTitre`, puis `Classement` variante `ecran` |
| Une question par-dessus, un mot qui passe | `Feuille` ou `Annonce`, dans `Presence` pour qu’elle joue sa sortie |

## Jeux en HTML, en canvas ou en Godot

Ils prennent les mêmes jetons. Une page HTML lie `/mini-jeux/sdk/blink.css`, qui contient les polices, les jetons et les classes `bp-…` d’ici. Un canvas lit `hote.jeton("encre")`, un jeu Godot `BlinkMiniJeu.couleur("encre")`. Détails : [protocole](../../../../docs/mini-jeux/protocole-blink-hote.md#11-couleurs-polices-et-composants).

## Ce que les tests refusent

`npm run test -w @blink/web` échoue, avec le fichier, la ligne et la correction, dans ces cas :

| Dans un mini-jeu | Dans la bibliothèque |
| --- | --- |
| Couleur, police, ombre ou rayon écrit en dur | Les mêmes valeurs en dur |
| `<button>`, `<input>`, `role="timer"`… bruts | Composant sans fiche, sans exemple, ou variante non décrite |
| Classe `bp-…` écrite à la main ou restylée | Registre ou index périmé |
| Composant refait sous un autre nom (`ChronoRouge`) | Animation sans arrêt sous `prefers-reduced-motion` |
| Styles recopiés d’un composant, ou d’un autre jeu | Texte de télé sous 36 px |
| Fonction reprise d’un autre jeu | Bouton, champ ou image sans nom pour un lecteur d’écran |

Une exception se justifie sur la ligne : `design-ok: <raison>` pour une valeur, `biblio-ok: <raison>` pour un composant. Sans raison, elle ne compte pas.

La comparaison des copies est faite sur le texte du code (80 % de lignes ou de déclarations communes). Une copie réécrite en profondeur peut passer : la relecture reste utile.

## Fichiers générés

`npm run composants` lit les fiches et le code, puis écrit `REGISTRE.md` (à lire), `registre.json` (pour un programme), `index.ts`, `index.css`, `catalogue.generated.ts`, `jetons.json` et `public/mini-jeux/sdk/blink.css`. Ils sont versionnés : le build n’a rien à générer.

## Inventaire de départ (22 décembre 2026)

Ce que les trois premiers jeux avaient écrit chacun de leur côté, et ce qui l’a remplacé.

| Besoin | Compte juste | Blind test | Balade ministère | Maintenant |
| --- | --- | --- | --- | --- |
| Temps restant au téléphone | oui | oui | oui | `Minuteur` |
| Bouton d’envoi et son état « Envoyé » | oui | oui | oui | `Bouton` |
| Champ de saisie | nombre | texte | non | `Champ` |
| Écran « Réponse envoyée », rang, introduction | oui | oui | oui | `EcranCentre` |
| Trois bandes du téléphone | oui | oui | oui | `Gabarit` |
| État des joueurs à la télé | oui | oui | oui | `ListeJoueurs` |
| Classement à la télé | oui | oui | oui | `Classement` |
| Télé en deux colonnes | oui | oui | oui | `Colonnes` |
| Grand titre, réponse révélée | oui | oui | oui | `BlocTitre` |
| Pochette, carte, crédit | non | oui | oui | `CadreMedia` |
| Retour « trouvé », « raté », son coupé | non | oui | non | `Message` |
| Lecture prudente de la vue | oui | oui | oui | `lireVue` (`src/mini-jeux/vue.ts`) |

Restent propres à un jeu : le pot de pièces, l’égaliseur, la carte du monde et ses épingles, les lecteurs de son et de vidéo. Le podium n’a qu’un usage, l’écran de fin de partie (`src/tele/Fin.tsx`) : il entrera ici le jour où un mini-jeu en aura besoin.
