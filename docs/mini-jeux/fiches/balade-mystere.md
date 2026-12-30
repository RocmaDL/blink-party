# Fiche de qualité : Balade ministère

Règles du 28/12/2026, d’après les retours de Rocma : quatre balades, la dernière à points doubles. Chaque balade laisse 90 secondes au plus et s’arrête dès que tout le monde a appuyé sur « J’ai fini ». Une épingle posée compte aussitôt, même sans ce bouton, et se déplace jusqu’à la fin. Un indice arrive pour tous à 35 secondes, un autre à 60. Le temps restant ne se montre que dans les 10 dernières secondes.

Points : 1 000 à moins de 50 km, 984 à 100 km, 742 à 1 000 km, 232 à 5 000 km, jamais moins de 50. Le bonus de rapidité a disparu : il punissait ceux qui cherchent. L’entraînement se joue toujours à Paris, qui ne sort plus dans le vrai jeu.

Le pincement ne marchait pas pour une raison précise : l’écart des doigts était remis à jour avant que React ne calcule le zoom, si bien que presque chaque pas se comparait à lui-même. Mesuré dans Chromium avec un vrai pincement à deux points, doigts écartés quatre fois : l’ancien code zoomait de 1,04 à 1,84 fois selon la cadence, le nouveau zoome de 4,00 fois. Le geste est dans `apps/web/src/lib/gestes-carte.ts`.

La carte vient de `outils/balade-carte/` : contours de `world-atlas` (Natural Earth, domaine public), 1 018 villes et tout le relief écrits à la main. `node outils/balade-carte/fabriquer.mjs --controle` refuse une ville hors de son pays, un fleuve en mer ou une ligne maritime sur terre. 305 Ko compressés, contours compris, chargés pendant l’introduction.

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Écrans refaits le 30/12/2026 (direction « Clin d’œil »), relus par Claude sur les aperçus : 14 de la télé, à 4 et 8 joueurs, et 15 du téléphone, en 390 × 664. Un rideau pose la question, « Où sommes-nous ? », puis la vidéo prend tout l’écran. À la réponse, le nom du lieu s’ouvre en géant. Sur la carte, chaque pion tient sur son épingle et un drapeau marque le bon endroit ; à droite, le plus proche en grand, puis les distances et les points. Au téléphone, la carte occupe toute la feuille, un seul bouton en bas ; à l’essai, deux doigts dessinés montrent le pincement. La vidéo des aperçus est factice : la vraie image reste à voir sur la télé. Deux parties entières jouées sur le serveur, sans la vraie vidéo. Non vu : un vrai téléphone. | 30/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude, tous les textes de la télé et du téléphone, avec la grille de /slop-check. Le téléphone dit que l’épingle compte dès qu’elle est posée, et le bouton dit « J’ai fini », pas « Valider ». L’entraînement donne un geste à la fois. | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | À REMPLIR | À REMPLIR |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude : 115 lieux, vidéos vérifiées les 21 et 22/12/2026, dont Paris réservé à l’entraînement. Carte : 1 018 villes, 679 positions comparées à une seconde source, 60 fleuves, 18 lacs, 20 axes, 28 mers. À REMPLIR : une personne relit les noms de pays et de territoires disputés. | 28/12/2026 |
