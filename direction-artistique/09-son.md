# 09. Son

## Principe

Le son sort de la télé seulement. Les téléphones restent muets (on joue en parlant, huit téléphones qui sonnent en décalé feraient un vacarme) ; ils peuvent vibrer brièvement si le navigateur le permet, ce qu’il faut vérifier sur les téléphones de la partie de test.

Dans l’analyse de Pummel Party, un joueur remboursé citait l’absence presque totale de sons de retour : un domaine où Blink Party peut se distinguer à moindre coût.

## Ambiance

- **Musique du plateau** : boucle légère et chaude, tempo moyen, instruments doux (piano électrique, basse ronde, petites cloches, synthé discret). Une nuit d’été, pas un film de science-fiction. Volume à 40 % de celui des effets.
- **Musique des mini-jeux** : une boucle plus rythmée par mini-jeu, ou une seule boucle commune pour le 31.
- **Fin de partie** : une courte fanfare douce, sans trompettes de victoire militaire.
- Aucune musique pendant le blind test évoqué dans le PRD : elle couvrirait les extraits.

## Signatures sonores

| Événement | Son | Durée |
| --- | --- | --- |
| Clin d’œil du Blink | petit « tink » cristallin suivi d’un « pop » sourd à la réouverture | 0,4 s |
| Transition paupières | souffle court qui se ferme, clic doux dans le noir | 0,6 s |
| Joueur qui embarque | note montante, différente pour chacun des 8 astres (une gamme) | 0,3 s |
| Pas d’un pion | « tic » de bois léger, hauteur aléatoire dans une petite plage | 0,08 s |
| Case bleue, gain | deux notes montantes et un tintement de pièce | 0,5 s |
| Case rouge, perte | deux notes descendantes, « bloup » | 0,5 s |
| Achat d’un Blink | arpège de cloches + le « tink » du clin d’œil | 1,5 s |
| Le Blink change de place | le « tink » à l’ancien emplacement, glissando court, le « pop » au nouveau | 1,2 s |
| Chiper des pièces | sifflet à coulisse comique puis pièces qui tombent une à une | 2 à 4 s |
| Case Chaos | roulement de tambour bref, ressort | 1,5 s |
| Fin du minuteur (3 dernières secondes) | tic-tac qui accélère | 3 s |
| Blink filant | traînée scintillante descendante et « pop » | 1,2 s |
| Étoile de la soirée | fanfare douce | 4 s |

## Voix

**Depuis le 28 décembre 2026**, une voix dit les annonces sur la télé : 118 répliques courtes, dans `apps/web/public/voix/`, dont le texte est dans `packages/shared/src/voix.json`. Une à la fois, et la musique baisse pendant qu’elle parle. Le Capitaine peut couper le son. Les trois idées ci-dessous datent du 18 décembre.

- **Pour le 31 : pas de voix off.** Mira s’exprime par bulles de texte ; une voix ajoute du temps de production et des répétitions (critique d’Everybody 1-2-Switch!).
- **Option** : Mira « parle » en babillage (sons syllabiques aigus et courts, générés), une syllabe par mot affiché.
- **Option maison** : l’équipe enregistre une dizaine de répliques avec un téléphone (« À vos dés », « Tourbillon », « Le Blink a déménagé »). Gratuit, drôle entre amis, à garder pour la soirée privée.

## Sources libres

Vérifier la licence de chaque fichier au moment du téléchargement et la noter dans un fichier `CREDITS.md` du jeu.

| Source | Ce qu’on y prend | Licence |
| --- | --- | --- |
| [Kenney : UI Audio](https://kenney.nl/assets/ui-audio), [Interface Sounds](https://kenney.nl/assets/interface-sounds), [Digital Audio](https://kenney.nl/assets/digital-audio), [Music Jingles](https://kenney.nl/assets/music-jingles), [Casino Audio](https://kenney.nl/assets/casino-audio) | clics, pièces, jingles courts | CC0, usage commercial permis, attribution non requise ([page support](https://kenney.nl/support)) |
| [Freesound](https://freesound.org/help/faq/) | sifflet à coulisse, cloches, souffle ; filtrer `license:"Creative Commons 0"` | au choix de l’auteur, son par son : CC0, CC BY (créditer), CC BY-NC (pas d’usage commercial) |
| [Sonniss GameAudioGDC](https://sonniss.com/gameaudiogdc) | effets de qualité studio | sans redevance, sans attribution ; interdit de revendre ou redistribuer les sons bruts et d’entraîner une IA ([licence](https://sonniss.com/gdc-bundle-license/)) |
| [jsfxr](https://sfxr.me/) | « tink », « pop », bips générés sur mesure | outil sous Unlicense ([dépôt](https://github.com/chr15m/jsfxr)) ; la page annonce un usage commercial sans restriction pour les sons créés |
| [incompetech (Kevin MacLeod)](https://incompetech.com/music/royalty-free/faq.html) | boucles musicales | CC BY 4.0 : crédit obligatoire (« Titre Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0 ») ; certains anciens morceaux en CC BY 3.0, vérifier chacun |
| [Pixabay](https://pixabay.com/service/license-summary/) | musiques et effets | licence Pixabay : gratuit, sans attribution ; interdit de revendre le fichier seul |

Recommandation pour le 31 : les effets chez Kenney et jsfxr (aucune attribution, aucun risque), une boucle de plateau chez incompetech avec le crédit affiché sur l’écran de fin.

## Mixage

- Normaliser tous les effets au même niveau perçu avant intégration.
- Pas plus de 3 sons simultanés : au récap, un seul son de gain même si 5 joueurs gagnent.
- Un réglage de volume chez le Capitaine (musique et effets séparés) ; la télé garde son volume à elle.
- Le jeu reste compréhensible sans le son : chaque son double une image (PRD et principe d’accessibilité de la synthèse).
