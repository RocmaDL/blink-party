# Simulateur de joueurs

De faux téléphones jouent une vraie partie : ils reçoivent ce que reçoivent les vrais et répondent à tout ce que le serveur demande (dé, route, Blink, halte, Station, attraction, objets, paris du moment et d’avance, votes « Passer », mini-jeux). Le plateau n’a plus de délai : une demande que le simulateur ne connaît pas arrêterait la partie, il la signale donc comme une anomalie.

## Par le réseau

```sh
# Une partie entière contre un serveur d’essai (port 2777, en mémoire), 25 fois plus vite : environ 2 minutes
npx tsx outils/simulateur/src/index.ts --essai --acceleration 25 --joueurs 4 --resume /tmp/resume.json

# La même, dans de mauvaises conditions
npx tsx outils/simulateur/src/index.ts --essai --acceleration 25 --joueurs 4 --bots 1 --couper 2 --dormir 3 --film mixte --entrainement passer

# Trois faux joueurs dans une partie ouverte sur la vraie télé
npx tsx outils/simulateur/src/index.ts --code K7PX --joueurs 3
```

`--aide` donne toutes les options. Le processus finit avec le code 2 s’il a vu une anomalie.

Aux mini-jeux, chaque faux joueur joue avec le bot du jeu (`module.bot`) : un mini-jeu du registre est joué sans rien ajouter ici. De l’autre côté du réseau, il ne connaît pas la bonne réponse et se trompe plus qu’un bot du serveur.

`src/creer-partie.ts` ouvre seulement une salle et affiche son code.

## Sans réseau, en accéléré

```sh
npx tsx outils/simulateur/src/equilibre.ts                     # 200 parties, les chiffres pour régler l’équilibre
npx tsx outils/simulateur/src/equilibre.ts --parties 50 --joueurs 4,8 --duree 90 --json /tmp/equilibre.json
npx tsx outils/simulateur/src/equilibre.ts --plateau potager   # ou port-brume ; sans l’option, l’ancien plateau de 78 cases
cd apps/server && npx vitest run tests/parties-completes.test.ts # parties entières, aucune anomalie permise
```

Une partie prend 2 à 8 secondes : le vrai moteur, une horloge simulée et les mêmes faux téléphones (`src/partie-rapide.ts`). Un faux joueur choisit presque au hasard et répond en 1,5 à 6 s : ses durées sont celles d’une table rapide.

## Ce qui est vérifié

`src/controle.ts` ne regarde que ce que reçoivent les clients : pièces négatives ou inexpliquées, partie figée, attente dont le téléphone n’a pas la demande, case, Blink, objet ou phase incohérents, prix du Blink, nouveauté annoncée deux fois ou case fermée qui agit, astuce dite plus de deux fois, trois Blinks filants, classement final, refus reçu par un joueur. Chaque anomalie porte l’heure et l’état. Une règle du jeu qui change se change là aussi.
