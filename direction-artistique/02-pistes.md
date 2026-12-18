# 02 — Trois pistes

Chaque piste tient sur une page : idée, ambiance, palette, typographie, exemples de Blink, de pion et de case, risques. La piste A est recommandée et développée dans les fichiers 03 à 10.

## A. Ciel de poche (recommandée)

**Idée.** Un petit ciel où les étoiles font la fête et se reconnaissent à un clin d’œil. Chaque plateau est une constellation tracée autour d’une petite planète ; les cases sont les étoiles reliées en pointillés.

**Ambiance.** Nuit d’été dehors, entre amis. Fond bleu nuit uni, astres ronds à grands yeux, couleurs de fête franches. Drôle et doux, jamais inquiétant : l’espace d’un livre pour enfants plutôt que celui d’un film de science-fiction.

**Palette.** Fond repris d’Aperçu : outremer `#14206E`, nuit `#0E1652`, lampe `#FFF3D6`. Le jaune Blink `#FFD23F`, réservé. Huit couleurs de joueur calculées pour le daltonisme, de tomate `#FF3D2E` à lune `#F4F1E4`. Pièces argentées `#DCE3FF`.

**Typographie.** Unbounded (titres et chiffres : large, ronde, lisible de loin), Atkinson Hyperlegible Next (texte), Atkinson Hyperlegible Mono (code de partie). Toutes sous OFL.

**Blink.** Un œil en amande jaune, iris nuit, trois cils. Le clin d’œil : la paupière se ferme en croissant jaune, 470 ms.

**Pion.** Un petit astre à deux yeux : Anneau, Croissant, Comète, Caillou, Soleil, Nuage, Satellite, Fusée. Une silhouette par joueur, contour nuit épais.

**Case.** Disque bleu avec un « + », disque rouge avec un « − », grand disque jaune à rayons avec le Blink, carré vert à auvent pour la Station, disque festonné rose à spirale pour le Chaos.

**Risques.**
- Un ciel étoilé violet-bleu en dégradé est un cliché des interfaces générées : la piste l’évite par un fond uni et des étoiles rares.
- L’étoile à visage appartient à Mario Party : le Blink est un œil, et Mira, l’animatrice, est un disque à couronne, pas une étoile à cinq branches.
- Proximité avec Aperçu (même client) : assumée pour le fond et l’étoile ; le reste (couleurs de fête, formes rondes, Unbounded) sépare les deux marques.

## B. Le Grand Clin

**Idée.** Un jeu télévisé de samedi soir, version salon. La télé devient un plateau de studio : rampes d’ampoules qui clignotent, rideau, pupitres de candidats. Le clin d’œil, c’est l’ampoule qui s’éteint et se rallume.

**Ambiance.** Spectacle rétro, applaudissements, tension du « qui va gagner ». Plus bruyante et plus moqueuse que la piste A.

**Palette.** Rouge cerise `#E5383B`, crème `#FFF1D0`, bleu studio `#1B1F3B`, or `#F4B942`, turquoise `#2EC4B6`. Couleurs de joueur sur pupitres numérotés.

**Typographie.** Shrikhand (titres italiques très gras, OFL) et Atkinson Hyperlegible Next (texte).

**Blink.** Un œil dessiné en ampoules de chapiteau ; pour le clin d’œil, la rangée du haut s’éteint.

**Pion.** Un pupitre de candidat vu de face, à la couleur du joueur, avec une forme découpée (rond, carré, triangle…) et le pseudo en lettres lumineuses.

**Case.** Une tuile ronde cerclée d’ampoules ; la couleur et un pictogramme disent l’effet.

**Risques.**
- Le registre du jeu télévisé est celui de Jackbox (héritage de You Don’t Know Jack) et du Bowser Show de Jamboree : l’originalité est faible.
- Des dizaines d’ampoules animées coûtent cher sur un navigateur de télé.
- Roulette, or et rideau rouge glissent vite vers le casino, mauvais signal pour la case Chaos « roulette russe ».
- Le lien avec l’espace disparaît.

## C. Les Zieux

**Idée.** Le bric-à-brac de la maison prend vie avec des yeux mobiles collés partout : une chaussette, une tasse, un grille-pain jouent la partie. Le Blink est un œil mobile qui roule puis fait un clin d’œil.

**Ambiance.** Bricolage de dimanche, autocollants et papier découpé, humour absurde. Très drôle en photo, enfantine si on force.

**Palette.** Inspirée de la risographie : rose fluo `#FF48B0`, bleu `#0078BF`, jaune `#FFE800`, vert `#00A95C`, encre `#1D1D2B`, sur un fond papier `#F2E6D8`.

**Typographie.** Gluten (titres ronds et bricolés, OFL) et Atkinson Hyperlegible Next.

**Blink.** Un œil mobile blanc à pupille noire, posé sur une gommette jaune ; la paupière tombe pour le clin d’œil.

**Pion.** Un objet du quotidien en silhouette (chaussette, tasse, grille-pain, plante, cactus, ballon, théière, basket) avec deux yeux mobiles.

**Case.** Une gommette ronde au bord déchiré, avec un tampon dessiné à la main.

**Risques.**
- Un fond clair sur une grande télé éblouit dans un salon le soir.
- Les objets demandent un vrai dessinateur : chaque silhouette doit être juste et drôle.
- Les yeux mobiles sont un gag très vu (eyebombing).
- Un fond papier crème frôle un cliché des interfaces générées.
- L’espace disparaît, alors que le client y tient.

## Comparaison

| Critère | A. Ciel de poche | B. Le Grand Clin | C. Les Zieux |
| --- | --- | --- | --- |
| Clin d’œil | œil-Blink, transitions paupières, étoiles qui clignent | ampoules qui s’éteignent | yeux mobiles partout |
| Espace | au cœur (constellations, planètes) | absent | absent |
| Lisibilité à 3 m, le soir | fond sombre, couleurs franches | bonne, mais ampoules chargées | fond clair éblouissant |
| Huit joueurs | couleur + silhouette d’astre | couleur + forme découpée + numéro | couleur + objet |
| Production en 13 jours | formes géométriques, générateur prêt, réemploi d’Aperçu | ampoules nombreuses à animer | illustrations d’objets à dessiner |
| Performance télé | aplats, 40 étoiles animées au plus | lourde (ampoules) | légère |
| Originalité | précédents proches identifiés et évités | faible (jeux télévisés) | moyenne |
| Ton | doux et festif | moqueur, compétitif | absurde |

**Recommandation : A.** C’est la seule piste qui réunit les deux envies du client, la seule dont le fond convient à une télé le soir, et la moins chère à produire grâce aux formes simples et au réemploi d’Aperçu. B peut nourrir un mini-jeu façon jeu télévisé ; C, un mini-jeu photo où l’on colle des yeux sur des objets de la pièce.
