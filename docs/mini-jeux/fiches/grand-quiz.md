# Fiche de qualité : Grand quiz

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Claude (agent), Chrome sur Mac, localhost:3000 : 13 des 15 scénarios /apercu relus (carte Liban et Brésil, drapeaux, quatre drapeaux, révélations, résultats, téléphone). Pseudos coupés sur les résultats, corrigé. Non vus : cadre téléphone de 390 px réel, tel-quiz-juste, tel-quiz-resultats, 8 joueurs. | 29/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Claude (agents de relecture) : textes télé et téléphone relus avec la typographie (U+00A0, apostrophe ’). Une réponse de plus d’environ 40 signes serait tronquée à la télé : le test de contenu borne les réponses à 40. | 29/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | À REMPLIR | À REMPLIR |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Claude (agents) : 522 questions écrites (13 catégories, 15/15/10 facile/moyen/difficile, sauf Histoire 16/15/10 et Sciences 15/16/10), écrites sans source extérieure puis vérifiées deux fois (détail : docs/mini-jeux/grand-quiz-verification.md) ; questions générées depuis 197 pays (ONU + cas connus). Drapeaux flag-icons MIT, carte world-atlas ISC / Natural Earth (CREDITS.md). Aucune base libre retenue faute de licence claire. Une relecture humaine reste conseillée. | 29/12/2026 |
