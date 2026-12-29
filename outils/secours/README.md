# Outil de secours : Claude dépanne la partie

Pendant une partie, tu dis à Claude ce qui cloche et il répare : il met en pause, rend des pièces, débloque, revient en arrière. Il répare la partie, jamais le code. Chaque bug est rangé dans une liste pour plus tard.

## L’activer, avant la soirée

1. Lance le jeu comme d’habitude : `npm run dev`, ou `npm run soiree` pour la vraie soirée. L’outil s’allume avec le jeu.
2. Ouvre une **nouvelle** session de Claude Code dans le dossier BlinkParty (dans un terminal : `cd ~/Dev/BlinkParty && claude`). S’il demande la première fois si tu fais confiance à « blink-secours », réponds oui.
3. Lance une partie et dis à Claude : « Regarde la partie ». S’il te cite les joueurs, tout marche. Laisse cette session ouverte.

L’outil n’est joignable que depuis ce PC. Personne d’autre sur le Wi-Fi ne peut s’en servir.

## Quoi dire à Claude

| Ce qui se passe | Ce que tu dis |
| --- | --- |
| Il faut tout arrêter, vite | « Pause » |
| Un joueur a perdu des pièces à tort | « Lou a perdu 10 pièces à cause d’un bug, rends-les » |
| Il manque un Blink ou un objet | « Max a acheté un Blink et il ne l’a pas eu » |
| Un pion est sur la mauvaise case | « Remets Zoé sur la case P12 » |
| Plus rien ne bouge | « La partie est bloquée » |
| Un tour s’est mal passé | « Rejoue le tour de Lou » |
| Un téléphone est mort | « Le téléphone de Max est en panne, mets un bot à sa place » |
| Claude s’est trompé | « Annule ta dernière correction » |
| C’est réparé | « On reprend » |
| Un bug sans gravité | « Note ce bug : le classement clignote » |

Pendant la pause, la télé et les téléphones affichent « Partie en pause » et les chronos s’arrêtent. La partie ne repart que quand tu dis « on reprend ». Chaque correction s’affiche en une ligne à la télé : personne ne peut tricher en douce.

Claude voit les objets de tout le monde. Il ne te les dit pas, sauf si tu insistes.

## Si Claude ne répond pas

1. Ouvre une nouvelle session de Claude Code dans le dossier BlinkParty. Elle retrouve la partie, il n’y a rien à lui réexpliquer.
2. Dans un terminal, tu peux aussi taper `/mcp`, choisir « blink-secours », puis « Reconnect ».
3. La télé affiche « Reconnexion… » pendant plus d’une minute : relance le jeu avec la commande du départ. La partie est enregistrée, elle repart au début du tour en cours. Ne recharge pas les pages, elles reviennent seules.
4. En attendant, on peut toujours jouer : le jeu attend chaque joueur, sans limite de temps. Si quelqu’un ne répond pas, le Capitaine voit après 30 secondes un bouton pour jouer à sa place.

## Après la partie

Les bugs sont dans le dossier `bugs-a-corriger`, liste dans `LISTE.md`. Dis à Claude : « Montre-moi les bugs à corriger ». Ce dossier reste sur ton PC : il contient les pseudos de tes amis, git l’ignore.

## Ce que l’outil ne sait pas faire

- Revenir au milieu d’un tour : on revient au début du tour ou de la phase, puis on rejoue.
- Corriger le classement une fois le podium affiché. Claude revient avant les Blinks filants, corrige, et le podium est recalculé.
- Réparer un bug pour de bon : il reviendra tant que le code n’est pas corrigé.
