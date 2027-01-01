<!-- Fichier généré par « npm run composants » : ne pas modifier à la main. -->
# Registre des composants

Avant d’écrire un élément d’interface, chercher ici. Règle de contribution : `CLAUDE.md`, dans ce dossier.

| Composant | Rôle | Surfaces | Variantes | Mini-jeux |
| --- | --- | --- | --- | --- |
| [Annonce](#annonce) | Ce qui se dit une fois, en grand, puis s’en va : elle s’ouvre comme un œil et se referme. À poser dans `Presence` pour qu’elle joue sa fermeture. | telephone, tele | mot, lentille, carton | trait-pour-trait |
| [BandeauTour](#bandeautour) | À qui c’est de jouer, en haut de l’écran d’un mini-jeu : sur chaque téléphone, du début à la fin ; à la télé, quand un joueur joue seul. | tele, telephone | tour, tous, attente | balade-mystere, blind-test, ca-va-sauter, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme, trait-pour-trait |
| [BlocTitre](#bloctitre) | Le texte principal d’un écran de télé : la question posée, puis la réponse révélée. | tele | question, reponse, chiffre | balade-mystere, blind-test, compte-juste, grand-quiz, passager-clandestin |
| [Bouton](#bouton) | Le bouton d’action : envoyer, valider, continuer. Il prend la couleur du joueur sur son téléphone. | telephone, tele | principal, secondaire, blink | balade-mystere, blind-test, ca-va-sauter, meme-pas-peur, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme |
| [CadreMedia](#cadremedia) | Le cadre d’une image, d’une carte ou d’une vidéo, avec son crédit et ce qui la remplace en cas d’erreur. | tele, telephone | image, libre | blind-test, grand-quiz |
| [CartePlateau](#carteplateau) | Le plateau à explorer du doigt : pincer, glisser, double appui, recentrer sur soi ou sur le Blink, et toucher une case pour en savoir plus. | telephone | aucune | aucun |
| [Champ](#champ) | Un champ à remplir au clavier du téléphone, avec son étiquette, son aide et son message d’erreur. | telephone | texte, nombre | blind-test, meme-pas-peur, passager-clandestin |
| [Choix](#choix) | Une réponse à prendre parmi quelques-unes : une durée, un mode, une réponse de quiz. | telephone | rangee, cartes, reponses, vignettes | grand-quiz, meme-pas-peur, tout-pour-ma-pomme, trait-pour-trait |
| [Classement](#classement) | Le résultat d’un mini-jeu, du premier au dernier : rang, joueur, explication et score. | tele, telephone | insere, ecran | balade-mystere, blind-test, ca-va-sauter, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme, trait-pour-trait |
| [Clavier](#clavier) | Un clavier dessiné par le jeu, pour écrire un mot ou un nombre sans ouvrir celui du téléphone : il est déjà là, rien ne bouge, ni correcteur ni suggestions. | telephone | lettres, chiffres | ca-va-sauter, compte-juste, trait-pour-trait |
| [Colline](#colline) | L’équipe debout au bas de la télé : chaque pion à sa place, les yeux sur ce qui se passe. Celui qui a joué se dresse d’un bond et garde une coche. À la révélation, un mot au-dessus de chacun (« +300 ») et son humeur. Avec `sommet`, la colline monte et porte ce que tous regardent. | tele | aucune | balade-mystere, blind-test, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, tout-pour-ma-pomme, trait-pour-trait |
| [Colonnes](#colonnes) | L’écran de jeu de la télé en deux colonnes : le sujet à gauche, les joueurs à droite. | tele | moities, etroite, large, classement | meme-pas-peur, trait-pour-trait |
| [DemandeAction](#demandeaction) | Le jeu attend ce joueur : sa couleur, « À toi ! » si c’est son tour ou la question en titre, un gros bouton et un bouton calme. Elle occupe tout l’écran sous l’en-tête. | telephone | ample, serree | aucun |
| [EcranCentre](#ecrancentre) | Un écran entier sans rien à faire : l’introduction du jeu, « Réponse envoyée », le rang final, une panne. | telephone, tele | intro, envoye, resultat | balade-mystere, blind-test, ca-va-sauter, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme, trait-pour-trait |
| [Feuille](#feuille) | La modale du téléphone : une feuille qui monte du bas, avec l’astre de la personne dont on parle. Elle suit le doigt et se ferme d’un geste, sur le voile ou avec Échap. À poser dans `Presence` pour qu’elle joue sa sortie. | telephone | simple, haute | meme-pas-peur |
| [Gabarit](#gabarit) | L’écran de jeu du téléphone, en trois bandes : la consigne et le temps en haut, le jeu au milieu, l’action sous le pouce. | telephone | centre, plein, clavier | balade-mystere, blind-test, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, tout-pour-ma-pomme, trait-pour-trait |
| [Icone](#icone) | Une petite icône au trait, dans la couleur du texte : coche, croix, plus, moins, alerte, info, carte, sac, ticket, viser, enregistrer, quatre chevrons. | tele, telephone | aucune | balade-mystere, blind-test, ca-va-sauter, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, roulette-a-tartes, trait-pour-trait |
| [Interrupteur](#interrupteur) | Allumer ou couper un réglage, avec effet immédiat : le son de la télé, l’introduction. Une paupière glisse dans sa course. | telephone | aucune | aucun |
| [Ligne](#ligne) | Une rangée d’une liste : un signe à gauche, un titre et son détail, un état ou une action à droite. | telephone, tele | pleine, nue | aucun |
| [ListeJoueurs](#listejoueurs) | Où en est chaque joueur pendant une manche : qui a répondu, qui cherche, ce que chacun vient de gagner. | tele, telephone | cartes, compacte, rangee | aucun |
| [Message](#message) | Un retour court juste après une action : trouvé, raté, problème de son. | telephone, tele | info, succes, erreur | blind-test, tout-pour-ma-pomme |
| [MiniCarte](#minicarte) | Le plateau vu de haut, avec les couleurs du sien (`decor`) : où sont les pions, le Blink, les attractions et les Pousses, quelles routes sont ouvertes, où mène chaque trajet et jusqu’où va le prochain dé. | telephone | petite, grande | aucun |
| [Minuteur](#minuteur) | Le temps qui reste avant la fin d’une manche, à l’heure du serveur. | telephone, tele | barre, chiffre | balade-mystere, blind-test, compte-juste, grand-quiz, meme-pas-peur, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme, trait-pour-trait |
| [Onglets](#onglets) | Deux à quatre vues toujours accessibles, en bas du téléphone : la carte, les paris, mes objets. | telephone | aucune | aucun |
| [Panneau](#panneau) | Un cadre qui regroupe des éléments d’un même sujet, avec un titre si besoin. | tele, telephone | releve, nuit, contour | aucun |
| [PionJoueur](#pionjoueur) | Un joueur reconnaissable d’un coup d’œil : son astre à sa couleur, avec son pseudo et une coche quand il a joué. | tele, telephone | seul, pastille, colonne | balade-mystere, blind-test, ca-va-sauter, grand-quiz, passager-clandestin, roulette-a-tartes, tout-pour-ma-pomme, trait-pour-trait |

## Annonce

Ce qui se dit une fois, en grand, puis s’en va : elle s’ouvre comme un œil et se referme. À poser dans `Presence` pour qu’elle joue sa fermeture. Dossier : `src/composants/annonce`. Famille : message. États : ouverture, lecture, fermeture.

Pas pour : Un message qui reste près d’un champ (Message). Une question (Feuille).

Mots-clés : annonce, toast, lentille, carton, notification.

- `mot` : Une pastille blanche avec quelques mots, en haut de la télé ou d’un jeu du téléphone : « Image : moyenne », « Crayon usé ».
- `lentille` : Télé : un œil à la couleur d’un joueur traverse la scène, par-dessus ce qui se joue.
- `carton` : Télé : tout l’écran annonce la suite, un jeu ou un moment, avec l’équipe qui passe la tête en bas. L’écran qui le suit la garde à sa place avec `Tetes`.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `titre` | `ReactNode` | requis | Le mot qui claque : « Dernier tour », le nom d’un joueur, celui d’un jeu. |
| `surtitre?` | `ReactNode` |  | Petite ligne au-dessus : « C’est à », « Clin d’œil n° 2 ». |
| `children?` | `ReactNode` |  | Une phrase, dessous. |
| `joueur?` | `JoueurAffiche` |  | La personne dont on parle : la lentille prend sa couleur, son pion ouvre la marche. |
| `equipe?` | `readonly JoueurAffiche[]` | `[]` | Les joueurs qui passent la tête en bas d’un carton. |
| `variante?` | `"mot" \| "lentille" \| "carton"` | `"mot"` |  |

```tsx
// Un mot (telephone)
<Annonce titre="Crayon usé">Annule un trait pour continuer.</Annonce>

// À qui le tour (tele)
<div style={{ position: "relative", height: 700, overflow: "hidden" }}>
  <Annonce variante="lentille" surtitre="C’est à" titre={joueurs[0]!.pseudo} joueur={joueurs[0]} />
</div>

// Le carton d’un jeu (tele)
<div style={{ position: "relative", height: 788, overflow: "hidden" }}>
  <Annonce variante="carton" surtitre={"Clin d’œil n°\u00a02"} titre="Compte juste" equipe={joueurs}>Compte les pièces du pot avant qu’il se ferme.</Annonce>
</div>
```

## BandeauTour

À qui c’est de jouer, en haut de l’écran d’un mini-jeu : sur chaque téléphone, du début à la fin ; à la télé, quand un joueur joue seul. Dossier : `src/composants/bandeau-tour`. Famille : joueurs. États : repos, à moi, tout le monde a répondu.

Pas pour : Le nom du mini-jeu ou la question posée (BlocTitre). Qui a répondu, quand l’équipe est déjà debout en bas de l’écran (Colline) : ne pas le dire deux fois.

Mots-clés : bandeau, tour de jeu, à toi, au tour de.

- `tour` : Un seul joueur joue. Télé : « Au tour de Léa » sur sa couleur. Téléphone : « À toi ! » avec `moi`, sinon « Au tour de Léa ».
- `tous` : Tout le monde joue en même temps. Télé : `consigne` en grand, et avec `joueurs` et `faits` les pions qu’on attend. Sans `joueurs`, un compte anonyme (un vote). Téléphone : `moi` reste vrai tant que ce joueur n’a pas répondu.
- `attente` : Au téléphone, quand personne n’a rien à faire : `consigne` dit ce qui se passe. Sur la télé, s’en passer : un bandeau y veut dire « à vous ».

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `joueur?` | `JoueurAffiche \| null` |  | Celui qui joue, pour la variante `tour`. Absent : le bandeau dit d’attendre. |
| `moi?` | `boolean` |  | Au téléphone seulement : est-ce à ce téléphone de jouer ? Vrai, il dit « À toi ! ». Sur la télé, ne rien passer. |
| `variante?` | `"tour" \| "tous" \| "attente"` | `"tour"` |  |
| `repondu?` | `number` |  | Variante `tous` : combien ont déjà répondu. |
| `attendus?` | `number` |  | Variante `tous` : combien de réponses on attend. |
| `consigne?` | `ReactNode` |  | Ce qu’il y a à faire, en quelques mots : « Vise un joueur ». En `attente`, et sur la télé pour `tous`, c’est le texte principal. |
| `joueurs?` | `readonly JoueurAffiche[]` |  | Télé, variante `tous` : ceux dont on attend la réponse. Leurs pions remplacent les points. À dix au plus. |
| `faits?` | `ReadonlySet<string>` |  | Avec `joueurs` : les identifiants de ceux qui ont répondu. Leur pion saute et prend une coche. |

```tsx
// Un joueur joue (tele)
<BandeauTour joueur={joueur} />

// Tout le monde joue : la consigne, et ceux qu’on attend (tele)
<BandeauTour variante="tous" consigne="Répondez sur vos téléphones" joueurs={joueurs} faits={new Set([joueurs[1]?.id ?? "", joueurs[2]?.id ?? ""])} />

// Personne ne joue (tele)
<BandeauTour variante="attente" consigne="On découvre la réponse" />
```

## BlocTitre

Le texte principal d’un écran de télé : la question posée, puis la réponse révélée. Dossier : `src/composants/bloc-titre`. Famille : message. États : repos, arrivée.

Pas pour : Le nom du mini-jeu et sa règle : l’hôte les affiche. Le téléphone (EcranCentre).

Mots-clés : titre, question, revelation, reponse.

- `question` : Ce qu’on demande aux joueurs. Il est là dès le début, sans animation.
- `reponse` : Ce qu’il fallait trouver, en mots : un titre, une ville. Il arrive avec un rebond.
- `chiffre` : Ce qu’il fallait trouver, en un nombre.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `titre` | `ReactNode` | requis | La question, la réponse ou le nombre. |
| `surtitre?` | `ReactNode` |  | Petite ligne au-dessus : « Extrait 7 », « Le bon nombre ». |
| `sousTitre?` | `ReactNode` |  | Ligne sous le titre : l’artiste, le pays. |
| `media?` | `ReactNode` |  | Un CadreMedia entre le surtitre et le titre. |
| `variante?` | `"question" \| "reponse" \| "chiffre"` | `"question"` |  |
| `centre?` | `boolean` | `false` | Centre le texte : quand l’écran ne montre rien d’autre. |

```tsx
// La question (tele)
<BlocTitre titre={"Combien de pièces dans le pot\u00a0?"} />

// La réponse, avec une image (tele)
<BlocTitre variante="reponse" surtitre="Extrait 7" media={<CadreMedia src="/da/mira.svg" taille={240} />} titre="Here Comes Santa Claus" sousTitre="Doris Day" />

// La réponse est un nombre (tele)
<BlocTitre variante="chiffre" surtitre="Le bon nombre" titre={107} />
```

## Bouton

Le bouton d’action : envoyer, valider, continuer. Il prend la couleur du joueur sur son téléphone. Dossier : `src/composants/bouton`. Famille : action. États : repos, appui, appel, désactivé, attente, fait.

Pas pour : Choisir une réponse parmi plusieurs (Choix). Lancer le dé (disque du téléphone).

Mots-clés : bouton, button, envoyer, valider.

- `principal` : L’action de l’écran. Un seul par écran.
- `secondaire` : Une action possible mais pas attendue : annuler, passer.
- `blink` : Acheter un Blink, et rien d’autre : c’est le seul bouton jaune. Interdit dans un mini-jeu.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `children` | `ReactNode` | requis | Le verbe de l’action : « Envoyer », « Valider mon épingle ». |
| `variante?` | `"principal" \| "secondaire" \| "blink"` | `"principal"` |  |
| `taille?` | `"grand" \| "moyen" \| "compact" \| "carre"` | `"grand"` | `grand` : 68 px. `moyen` : 58 px. `compact` : 52 px, dans une ligne. `carre` : 58 × 58 px, un seul signe. |
| `large?` | `boolean` | `false` | Prend toute la largeur. |
| `etat?` | `"repos" \| "attente" \| "fait"` | `"repos"` | `attente` : la réponse du serveur n’est pas arrivée. `fait` : c’est envoyé. Les deux bloquent l’appui. |
| `icone?` | `ReactNode` |  | Icône avant le texte. |
| `appelle?` | `boolean` | `false` | L’écran n’attend que lui : il cligne deux fois, puis se tait. Un seul par écran. |

Accepte aussi les attributs de `<button>`.

```tsx
// Action de l’écran (telephone)
<Bouton large>Envoyer</Bouton>

// Action secondaire (telephone)
<Bouton variante="secondaire" taille="moyen">Passer</Bouton>

// Acheter un Blink (telephone)
<Bouton variante="blink" large>Acheter un Blink</Bouton>
```

## CadreMedia

Le cadre d’une image, d’une carte ou d’une vidéo, avec son crédit et ce qui la remplace en cas d’erreur. Dossier : `src/composants/cadre-media`. Famille : media. États : repos, erreur.

Pas pour : Regrouper du texte ou des boutons (Panneau). Une vidéo plein écran, sans cadre.

Mots-clés : cadre, image, photo, pochette, media.

- `image` : Une image carrée : pochette, photo. Un mot ou un dessin la remplace si elle ne se charge pas.
- `libre` : Un contenu dessiné par le jeu : carte, vidéo, SVG. Il prend la largeur disponible.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `variante?` | `"image" \| "libre"` | `"image"` |  |
| `src?` | `string` |  | Adresse de l’image (variante `image`). |
| `alt?` | `string` | `""` | Ce que montre l’image. Vide si le texte à côté le dit déjà. |
| `taille?` | `number` | `360` | Côté de l’image carrée, en pixels (variante `image`). |
| `repli?` | `ReactNode` | `"Image indisponible"` | Ce qu’on voit si l’image ne se charge pas : un mot, ou un dessin. |
| `legende?` | `ReactNode` |  | Crédit ou légende, sous le cadre. |
| `children?` | `ReactNode` |  | Une carte, une vidéo, un dessin (variante `libre`). |

```tsx
// Une image (tele)
<CadreMedia src="/da/mira.svg" alt="Mira, la lune qui anime la partie" taille={360} />

// Un dessin du jeu (telephone)
<CadreMedia variante="libre" legende="Vidéo : Fragile Rovers sur YouTube">
  <svg viewBox="0 0 300 140" role="img" aria-label="Un chemin entre deux points">
    <path d="M40 100 Q150 10 260 70" fill="none" stroke="var(--encre)" strokeWidth={4} strokeDasharray="10 9" />
  </svg>
</CadreMedia>
```

## CartePlateau

Le plateau à explorer du doigt : pincer, glisser, double appui, recentrer sur soi ou sur le Blink, et toucher une case pour en savoir plus. Dossier : `src/composants/carte-plateau`. Famille : media. États : repos, geste, case choisie, focus.

Pas pour : Un aperçu dans un écran déjà plein, ou deux trajets à comparer (MiniCarte) ; la carte du monde d’un mini-jeu.

Mots-clés : carte-plateau, explorer, zoom, pincer, parcours.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `etiquette` | `string` | requis | Ce que la carte montre, pour les lecteurs d’écran. |
| `caseChoisie` | `string \| null` | requis | La case touchée, ou null. |
| `surCase` | `(id: string \| null) => void` | requis | On touche une case, ou le vide (null). |
| `distanceBlink?` | `number \| null` | `null` | Cases jusqu’au Blink, écrites sur le bouton qui y mène : « 7 cases ». Absent : « Blink ». |
| `aide?` | `ReactNode` |  | Un mot en haut de la carte, le temps d’apprendre : « Touche une case ». |
| `reperes?` | `readonly RepereCarte[]` | `[]` | Les cases qui comptent, dans l’ordre : des boutons, visibles au clavier seulement. |
| `reprendre?` | `() => VueGardee \| null` |  | La carte repart de cette vue au lieu de se centrer sur soi. Lue une fois, à l’ouverture. |
| `aMontrer?` | `readonly string[] \| null` | `null` | Cases à montrer toutes ensemble : la carte s’y cadre quand la liste change. Null : elle revient sur soi. |
| `surVue?` | `(vue: VueGardee) => void` |  | Appelée à chaque mouvement : de quoi rouvrir la carte où on l’a laissée. |
| `children?` | `ReactNode` |  | La fiche de la case touchée : posée sous la carte, qui se resserre pour lui laisser la place. |

```tsx
// Explorer le parcours (telephone)
const [choisie, setChoisie] = useState<string | null>(null);
return (
  <div style={{ display: "flex", width: "100%", maxWidth: 360, height: 460 }}>
    <CartePlateau
      plateau={plateau}
      joueurs={joueurs.map((j, i) => ({ ...j, position: cases[(i * 9 + 2) % cases.length]! }))}
      moiId={joueur.id}
      actifId={joueurs[1]?.id}
      caseBlink={cases[20]!}
      prixBlink={20}
      distanceBlink={7}
      aide={choisie === null && "Touche une case"}
      navettes={[1, 2]}
      tournesol="est"
      citerne={17}
      atteignables={new Map([[cases[4]!, [2]], [cases[7]!, [5]]])}
      caseChoisie={choisie}
      surCase={setChoisie}
      reperes={[{ caseId: cases[20]!, libelle: "Le Blink" }]}
      etiquette="Le plateau"
    />
  </div>
);
```

## Champ

Un champ à remplir au clavier du téléphone, avec son étiquette, son aide et son message d’erreur. Dossier : `src/composants/champ`. Famille : saisie. États : repos, saisie, désactivé, erreur.

Pas pour : Une réponse à choisir dans une liste (Choix). Rien à saisir sur la télé.

Mots-clés : champ, saisie, input, formulaire.

- `texte` : Un mot, un titre, un pseudo.
- `nombre` : Un nombre à deviner : clavier numérique, chiffres géants, tout le reste est filtré.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `etiquette` | `string` | requis | Ce qu’on demande : « Ton estimation (0 à 999) ». Toujours là, même masquée. |
| `etiquetteMasquee?` | `boolean` | `false` | Cache l’étiquette à l’écran ; elle reste lue par les lecteurs d’écran. |
| `valeur` | `string` | requis |  |
| `surChange` | `(valeur: string) => void` | requis | Reçoit la nouvelle valeur (déjà réduite aux chiffres pour la variante `nombre`). |
| `surValide?` | `() => void` |  | Touche « Entrée » du clavier. |
| `variante?` | `"texte" \| "nombre"` | `"texte"` |  |
| `action?` | `ReactNode` |  | Un bouton sur la même ligne que le champ : avec le clavier ouvert, il reste visible. |
| `aide?` | `ReactNode` |  | Une ligne d’aide sous le champ. |
| `erreur?` | `string \| null` |  | Message d’erreur : remplace l’aide et marque le champ. |

Accepte aussi les attributs de `<input>`.

```tsx
// Un texte (telephone)
const [texte, setTexte] = useState("");
return <Champ etiquette="Titre (ou artiste, pour la moitié)" valeur={texte} surChange={setTexte} placeholder="Tape ta réponse" maxLength={60} />;

// Un nombre à deviner (telephone)
const [saisie, setSaisie] = useState("87");
return <Champ variante="nombre" etiquette="Ton estimation (0 à 999)" valeur={saisie} surChange={setSaisie} maxLength={3} />;
```

## Choix

Une réponse à prendre parmi quelques-unes : une durée, un mode, une réponse de quiz. Dossier : `src/composants/choix`. Famille : saisie. États : repos, appui, choisie, désactivée, verrouillée.

Pas pour : Plus de six options, huit en vignettes (liste de Ligne). Une action immédiate (Bouton).

Mots-clés : choix, option, qcm, quiz, segment, vignette.

- `rangee` : Des options très courtes côte à côte : 15, 30, 45 min.
- `cartes` : Deux colonnes, avec une précision sous chaque option.
- `reponses` : Des réponses de quiz, une par ligne, avec leur lettre.
- `vignettes` : Des images à reconnaître, avec leur numéro dans le coin. Elles remplissent la hauteur donnée : huit au plus. Avec `remplir` à « contenir », elles se montrent en entier, sans être rognées (un drapeau carré).

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `etiquette` | `string` | requis | Ce qu’on choisit, pour les lecteurs d’écran : « Durée ». |
| `options` | `readonly OptionChoix<T>[]` | requis | Deux à six options ; huit au plus pour les vignettes. |
| `valeur` | `T \| null` | requis | L’option choisie, ou `null`. |
| `surChoix` | `(valeur: T) => void` | requis | Reçoit la valeur touchée. |
| `variante?` | `"rangee" \| "cartes" \| "reponses" \| "vignettes"` | `"rangee"` |  |
| `colonnes?` | `number` |  | Nombre de colonnes. Par défaut : toutes sur une rangée, deux pour les cartes et les vignettes, une pour les réponses. |
| `verrouille?` | `boolean` | `false` | La réponse est partie : le choix reste visible, on ne peut plus en changer. |
| `remplir?` | `"couvrir" \| "contenir"` | `"couvrir"` | Vignettes : `couvrir` remplit la touche quitte à rogner l’image ; `contenir` la montre en entier (un drapeau carré). |

```tsx
// Options courtes (telephone)
const [duree, setDuree] = useState<number | null>(30);
return <Choix etiquette="Durée" options={[15, 30, 45].map((d) => ({ valeur: d, libelle: `${d}\u00a0min` }))} valeur={duree} surChoix={setDuree} />;

// Avec une précision (telephone)
const [mode, setMode] = useState<string | null>("fete");
return (
  <Choix
    variante="cartes"
    etiquette="Esprit de la partie"
    options={[
      { valeur: "fete", libelle: "Fête", detail: "Avec rattrapage" },
      { valeur: "competition", libelle: "Compétition", detail: "Sans rattrapage" },
    ]}
    valeur={mode}
    surChoix={setMode}
  />
);

// Réponses de quiz (telephone)
const [reponse, setReponse] = useState<string | null>("b");
return (
  <Choix
    variante="reponses"
    etiquette="Quelle est la capitale de l’Australie ?"
    options={[
      { valeur: "a", libelle: "Sydney" },
      { valeur: "b", libelle: "Canberra" },
      { valeur: "c", libelle: "Melbourne" },
    ]}
    valeur={reponse}
    surChoix={setReponse}
  />
);

// Images à reconnaître (telephone)
const [image, setImage] = useState<string | null>("bouclier");
return (
  <div style={{ height: 200 }}>
    <Choix
      variante="vignettes"
      etiquette="Ton image préférée"
      // eslint-disable-next-line @next/next/no-img-element -- image locale déjà à sa taille, rien à optimiser.
      options={["Ancre", "Bouclier", "Graine", "Paquet"].map((nom, i) => ({ valeur: nom.toLowerCase(), libelle: <img src={`/objets/${nom.toLowerCase()}.webp`} alt={nom} />, detail: i + 1 }))}
      valeur={image}
      surChoix={setImage}
    />
  </div>
);
```

## Classement

Le résultat d’un mini-jeu, du premier au dernier : rang, joueur, explication et score. Dossier : `src/composants/classement`. Famille : joueurs. États : arrivée, premier, le mien.

Pas pour : L’état des joueurs pendant une manche (ListeJoueurs). Le classement général du plateau, dessiné par Godot.

Mots-clés : classement, podium, resultats, scores.

- `insere` : La liste seule, à poser dans Colonnes ou au téléphone.
- `ecran` : Tout l’écran final de la télé : la liste au centre, une ligne au-dessus et une au-dessous si besoin.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `lignes` | `LigneClassement[]` | requis | Du premier au dernier, dans l’ordre donné par le serveur. |
| `etiquette?` | `string` | `"Classement du clin d’œil"` | Nom de la liste pour les lecteurs d’écran. |
| `unite?` | `string` |  | Écrit après chaque score : « pts ». |
| `moi?` | `string` |  | Identifiant du joueur à mettre en avant : le sien, sur son téléphone. |
| `variante?` | `"insere" \| "ecran"` | `"insere"` |  |
| `issue?` | `IssueMiniJeu` |  | `issue` de la vue des résultats : personne en avant si personne n’a marqué, et ce qui départage une égalité. |
| `surtitre?` | `ReactNode` |  | Ligne au-dessus du classement (variante `ecran`) : le thème, le catalogue. |
| `note?` | `ReactNode` |  | Ligne sous le classement (variante `ecran`). |

```tsx
// L’écran final d’un jeu (tele)
<Classement variante="ecran" surtitre="Films cultes" note="6 extraits joués" unite="pts" lignes={joueurs.map((joueur, i) => ({ joueur, detail: `${6 - i} titres`, valeur: 400 - i * 85 }))} />

// Avec une explication seulement (tele)
<Classement lignes={joueurs.map((joueur, i) => ({ joueur, detail: i ? `${107 + i * 11} (écart ${i * 11})` : "107 (pile)" }))} />
```

## Clavier

Un clavier dessiné par le jeu, pour écrire un mot ou un nombre sans ouvrir celui du téléphone : il est déjà là, rien ne bouge, ni correcteur ni suggestions. Dossier : `src/composants/clavier`. Famille : saisie. États : repos, appui, désactivé (Envoyer).

Pas pour : Une réponse libre où l’orthographe ne compte pas, ou un pseudo (Champ).

Mots-clés : clavier, azerty, touches, lettres, chiffres, nombre, pavé.

- `lettres` : Un mot : AZERTY, au bas de l’écran, sur toute la largeur.
- `chiffres` : Un nombre : un pavé de dix chiffres, sur la feuille d’un `Gabarit`.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `variante?` | `"lettres" \| "chiffres"` | `"lettres"` |  |
| `peutEnvoyer` | `boolean` | requis | Le mot peut partir. Sinon la touche se grise, mais prévient quand même `surEnvoyer`, au jeu de décider. |
| `surLettre` | `(lettre: string) => void` | requis | Une lettre de A à Z, sans accent, ou un chiffre, dès que le doigt se pose. Garder la même fonction d’un rendu à l’autre. |
| `surEffacer` | `() => void` | requis | Retire la dernière lettre. Se répète tant que la touche est tenue. |
| `surEnvoyer` | `() => void` | requis | Le joueur envoie son mot. |
| `reperes?` | `ReperesClavier` |  | Des lettres à faire remarquer : celles qui manquent au joueur, par exemple. |

```tsx
// Un mot en cours (telephone)
<Clavier peutEnvoyer={false} surLettre={rien} surEffacer={rien} surEnvoyer={rien} />

// Un nombre à envoyer (telephone)
<Clavier variante="chiffres" peutEnvoyer surLettre={rien} surEffacer={rien} surEnvoyer={rien} />
```

## Colline

L’équipe debout au bas de la télé : chaque pion à sa place, les yeux sur ce qui se passe. Celui qui a joué se dresse d’un bond et garde une coche. À la révélation, un mot au-dessus de chacun (« +300 ») et son humeur. Avec `sommet`, la colline monte et porte ce que tous regardent. Dossier : `src/composants/colline`. Famille : joueurs. États : attend, a joué, a gagné des points, écoute de la musique, en orbite.

Pas pour : Un classement (Classement). Plus de six signes par joueur (ListeJoueurs). Un écran déjà plein jusqu’en bas (BandeauTour et ses points).

Mots-clés : colline, equipe, public, qui a repondu.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `joueurs` | `readonly JoueurAffiche[]` | requis | L’équipe, toujours dans le même ordre : on se retrouve à sa place d’un écran à l’autre. |
| `faits?` | `ReadonlySet<string>` |  | Identifiants de ceux qui ont joué : ils sautent sur place et gardent une coche. |
| `statut?` | `string` | `"a répondu"` | Ce que veut dire la coche, pour les lecteurs d’écran. |
| `attente?` | `string` |  | Ce que veut dire son absence, lu aussi : « réfléchit ». |
| `regard?` | `Regard` | `"haut"` | Où regardent ceux qui cherchent encore. |
| `vers?` | `number` |  | Ce que tous regardent, de 0 (bord gauche de l’écran) à 1 (bord droit) : chacun tourne les yeux de son côté. Remplace `regard`. |
| `regards?` | `ReadonlyMap<string, Regard>` |  | Ceux qui ont une autre humeur : le gagnant fait un clin d’œil, le perdant la tête. |
| `mots?` | `ReadonlyMap<string, ReactNode>` |  | Un mot au-dessus d’un pion, à la place de sa coche : « +300 », « 32 ». Six signes au plus à huit joueurs, moins au-delà. Passer une liste vide dès l’écran d’avant : personne ne change de place quand les mots arrivent. |
| `danse?` | `boolean` | `false` | Ils hochent la tête, l’un après l’autre : il y a de la musique. |
| `sommet?` | `ReactNode` |  | Ce qu’il y a tout en haut, debout sur la colline, derrière l’équipe : le pot à compter, celui qu’on accuse. La colline monte pour lui. |

```tsx
// Qui a répondu (tele)
<div style={{ position: "relative", height: 460, overflow: "hidden" }}>
  <Colline joueurs={joueurs} faits={new Set([joueurs[1]!.id])} />
</div>
```

## Colonnes

L’écran de jeu de la télé en deux colonnes : le sujet à gauche, les joueurs à droite. Dossier : `src/composants/colonnes`. Famille : structure. États : repos.

Pas pour : Le téléphone (Gabarit). Une image plein écran, avec une bande en bas.

Mots-clés : colonnes, deux colonnes, page tele, mise en page.

- `moities` : Deux moitiés. Le choix par défaut : une question et une liste de joueurs.
- `etroite` : Petite colonne à gauche : un nombre, un dessin. Le classement prend le reste.
- `large` : Grande colonne à gauche : une carte, une image. La liste compacte à côté.
- `classement` : Une image à gauche, le Classement final à droite, pseudos et scores entiers.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `gauche` | `ReactNode` | requis | Ce qu’on regarde d’abord : la question, la réponse, une carte. |
| `droite` | `ReactNode` | requis | Les joueurs : ListeJoueurs ou Classement. |
| `variante?` | `"moities" \| "etroite" \| "large" \| "classement"` | `"moities"` |  |

```tsx
// Une question et les réponses (tele)
<Colonnes
  gauche={<BlocTitre titre={"Combien de pièces dans le pot\u00a0?"} />}
  droite={<ListeJoueurs etiquette="Réponses" lignes={joueurs.map((joueur) => ({ joueur, statut: "réfléchit" }))} />}
/>

// Un nombre et le classement (tele)
<Colonnes
  variante="etroite"
  gauche={<BlocTitre variante="chiffre" surtitre="Le bon nombre" titre={107} />}
  droite={<Classement lignes={joueurs.map((joueur, i) => ({ joueur, detail: `écart ${i * 11}` }))} />}
/>

// Une grande image et les points (tele)
<Colonnes
  variante="large"
  gauche={<CadreMedia variante="libre" legende="Une carte, un dessin, une vidéo"><div style={{ height: 420, background: "var(--sol-vif)" }} /></CadreMedia>}
  droite={<ListeJoueurs variante="compacte" etiquette="Points" lignes={joueurs.map((joueur, i) => ({ joueur, valeur: `+${240 - i * 50}` }))} />}
/>

// Le gagnant en image et le classement final (tele)
<Colonnes
  variante="classement"
  gauche={<CadreMedia variante="libre" legende="Le meilleur de la partie"><div style={{ height: 420, background: "var(--sol-vif)" }} /></CadreMedia>}
  droite={<Classement lignes={joueurs.map((joueur, i) => ({ joueur, valeur: 10_250 - i * 1_300 }))} />}
/>
```

## DemandeAction

Le jeu attend ce joueur : sa couleur, « À toi ! » si c’est son tour ou la question en titre, un gros bouton et un bouton calme. Elle occupe tout l’écran sous l’en-tête. Dossier : `src/composants/demande-action`. Famille : action. États : repos, attente, désactivé, inerte.

Pas pour : Un écran où personne n’est attendu (EcranCentre), un choix pendant un mini-jeu (Choix), une confirmation par-dessus l’écran (Feuille).

Mots-clés : demande, a-toi, appel-joueur, decision.

- `ample` : Une question simple : un grand dessin, puis oui ou non.
- `serree` : Le contenu a besoin de place : une carte, un étal, des joueurs à viser.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `phrase?` | `ReactNode` |  | Une phrase courte, si le titre ne suffit pas. |
| `titre?` | `ReactNode` |  | La question posée : « Quelle route ? ». Par défaut « À toi ! », en très grand : seulement quand c’est son tour. |
| `detail?` | `ReactNode` |  | Une seconde ligne, plus calme : ce qu’il faut savoir avant de répondre. |
| `variante?` | `"ample" \| "serree"` | `"ample"` | `ample` : le haut occupe l’écran, avec un grand dessin. `serree` : le haut tient en deux lignes, le contenu a la place. |
| `visuel?` | `ReactNode` |  | Le dessin de la demande, en grand. Sans lui, le pion du joueur dépasse derrière la feuille. |
| `regard?` | `Regard` | `"bas"` | Où regarde le pion. Par défaut, les réponses. |
| `children?` | `ReactNode` |  | Ce qui aide à choisir, juste au-dessus des boutons. |
| `principal?` | `ReponseDemande` |  | Le gros bouton. Sans lui, la réponse est dans `children` (un dé, une liste). |
| `secondaire?` | `ReponseDemande` |  | Le bouton calme, dessous : dire non, ou plus tard. |
| `cle?` | `string` | `""` | Change à chaque nouvelle demande : les boutons ne répondent qu’après un court instant, contre les doubles appuis. |
| `inerte?` | `boolean` | `false` | Hors ligne, ou la télé joue la scène : tout reste lisible, rien ne répond. |

```tsx
// C’est son tour (telephone)
<DemandeAction phrase="Lance ton dé." principal={{ libelle: "Lancer le dé", surAppui: () => undefined }} />

// Avec du contenu (telephone)
<DemandeAction variante="serree" titre="Qui vises-tu ?" secondaire={{ libelle: "Le garder", surAppui: () => undefined }}>
  <div>{joueurs.slice(0, 3).map((j) => <PionJoueur key={j.id} joueur={j} />)}</div>
</DemandeAction>
```

## EcranCentre

Un écran entier sans rien à faire : l’introduction du jeu, « Réponse envoyée », le rang final, une panne. Dossier : `src/composants/ecran-centre`. Famille : message. États : repos, perte.

Pas pour : Une réponse à donner (Gabarit, DemandeAction). Un message court au-dessus d’un champ (Message).

Mots-clés : reponse envoyee, intro, attente, rang, verdict.

- `intro` : Avant de jouer : le grand pion, le nom du jeu, la règle en une phrase.
- `envoye` : La réponse est partie : le pion saute, on relit ce qu’on a envoyé. Se pose aussi au milieu d’un Gabarit.
- `resultat` : Un verdict ou un rang, en géant.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `variante?` | `"intro" \| "envoye" \| "resultat"` | `"resultat"` |  |
| `joueur?` | `JoueurAffiche` |  | L’astre qui dépasse derrière la feuille. Par défaut, au téléphone, celui du joueur. |
| `surtitre?` | `ReactNode` |  | Petite ligne au-dessus : « Ton rang », « Extrait 7 ». |
| `titre?` | `ReactNode` |  | Le titre de l’écran : le nom du mini-jeu. |
| `geant?` | `ReactNode` |  | Le mot ou le nombre géant : le rang, la réponse envoyée, « Raté ». « … » : trois pupilles, le temps que la télé parle. |
| `ton?` | `"neutre" \| "perte"` | `"neutre"` | `perte` : le géant prend la couleur des pertes. Le mot doit le dire aussi. |
| `children?` | `ReactNode` |  | Une ou deux phrases. |
| `note?` | `ReactNode` |  | Dernière ligne, plus discrète : « Regarde la télé ». |
| `visuel?` | `ReactNode` |  | Un dessin à la place du pion : la mascotte d’un écran d’accueil, un coffre. |
| `bas?` | `ReactNode` |  | S’il reste une chose à faire : un ou deux Bouton `large`, sous le pouce. |
| `coche?` | `boolean` |  | Une coche sur le pion, comme à la télé : ma réponse est partie. |
| `regard?` | `Regard` |  | Où regarde le pion. Par défaut, vers la télé. `clin` : bravo, à garder pour qui a gagné. |

```tsx
// Avant de jouer (telephone)
<EcranCentre variante="intro" joueur={joueur} titre="Compte juste" note="Regarde la télé">
  Devine le nombre de pièces dans le pot{"\u00a0"}: le plus proche gagne.
</EcranCentre>

// Réponse envoyée (telephone)
<EcranCentre variante="envoye" joueur={joueur} coche geant={42}>
  Réponse envoyée. Regarde la télé.
</EcranCentre>

// Rang final (telephone)
<EcranCentre surtitre="Ton rang" geant={3} note="Tu as dit 42, écart 65.">
  Le bon nombre était <b>107</b>
</EcranCentre>
```

## Feuille

La modale du téléphone : une feuille qui monte du bas, avec l’astre de la personne dont on parle. Elle suit le doigt et se ferme d’un geste, sur le voile ou avec Échap. À poser dans `Presence` pour qu’elle joue sa sortie. Dossier : `src/composants/feuille`. Famille : structure. États : ouverture, tenue, fermeture.

Pas pour : Ce que le jeu demande à son tour (DemandeAction). Un retour qui s’efface seul (Annonce).

Mots-clés : feuille, modale, dialogue, confirmation, tiroir.

- `simple` : Une question ou quelques réglages : la feuille a la hauteur de son contenu.
- `haute` : Une liste longue : la feuille monte presque jusqu’en haut et son contenu défile.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `titre` | `ReactNode` | requis | Ce qu’elle demande, en quelques mots : « Quitter la partie ? ». |
| `fermer` | `() => void` | requis | Appelé par le voile, le geste vers le bas et la touche Échap. |
| `children` | `ReactNode` | requis |  |
| `joueur?` | `JoueurAffiche` |  | L’astre qui dépasse au-dessus : la personne dont on parle, ou soi. |
| `regard?` | `Regard` | `"bas"` | Où cet astre regarde. |
| `variante?` | `"simple" \| "haute"` | `"simple"` | `haute` : le contenu défile dessous, jusqu’en haut de l’écran. |

```tsx
// Une question (telephone)
<Feuille titre={"Quitter la partie\u00a0?"} fermer={() => undefined} joueur={joueur}>
  <p>Un bot jouera à ta place.</p>
  <Bouton large data-focus-initial>Je reste</Bouton>
  <Bouton large variante="secondaire">Quitter</Bouton>
</Feuille>

// Une liste longue (telephone)
<Feuille variante="haute" titre={"Qui devient Capitaine\u00a0?"} fermer={() => undefined}>
  {[...joueurs, ...joueurs].map((j, i) => <Ligne key={i} titre={j.pseudo} debut={<PionJoueur joueur={j} taille={44} />} surAppui={() => undefined} />)}
</Feuille>
```

## Gabarit

L’écran de jeu du téléphone, en trois bandes : la consigne et le temps en haut, le jeu au milieu, l’action sous le pouce. Dossier : `src/composants/gabarit`. Famille : structure. États : repos, réponse envoyée.

Pas pour : Un écran sans action (EcranCentre). La télé : chaque jeu y compose sa page.

Mots-clés : gabarit, mise en page, trois bandes, layout.

- `centre` : Le jeu est petit et centré : un nombre, quelques boutons.
- `plein` : Le jeu prend toute la place qui reste : une carte, un dessin.
- `clavier` : On tape du texte : le champ reste en haut, le clavier couvre le bas.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `consigne` | `ReactNode` | requis | La consigne, en une phrase, tout en haut. |
| `minuteur?` | `ReactNode` |  | Un Minuteur, sous la consigne. |
| `children` | `ReactNode` | requis | La zone du jeu. |
| `bas?` | `ReactNode` |  | L’action, sous le pouce : un Bouton `large`, ou une note. |
| `variante?` | `"centre" \| "plein" \| "clavier"` | `"centre"` |  |
| `envoye?` | `boolean` | `false` | La réponse est partie et le jeu reste affiché : le pion saute et lève les yeux vers la télé. |

```tsx
// Un nombre à envoyer (telephone)
const [saisie, setSaisie] = useState("");
return (
  <Gabarit
    consigne={<><b>Combien de pièces dans le pot{"\u00a0"}?</b> Le plus proche gagne.</>}
    minuteur={<Minuteur finA={finA} maintenant={maintenant} />}
    bas={<Bouton large disabled={saisie === ""}>Envoyer</Bouton>}
  >
    <Champ variante="nombre" etiquette="Ton estimation (0 à 999)" valeur={saisie} surChange={setSaisie} maxLength={3} />
  </Gabarit>
);

// Un dessin qui prend la place (telephone)
<Gabarit variante="plein" consigne={<b>Où se passe la balade{"\u00a0"}?</b>} minuteur={<Minuteur finA={finA} maintenant={maintenant} />} bas={<Bouton large disabled>Valider mon épingle</Bouton>}>
  <div style={{ flex: 1, borderRadius: "var(--r-carte)", background: "var(--creux)" }} />
</Gabarit>

// Un texte à taper (telephone)
const [texte, setTexte] = useState("");
return (
  <Gabarit variante="clavier" consigne={<b>Quel est ce titre{"\u00a0"}?</b>} minuteur={<Minuteur finA={finA} maintenant={maintenant} />} bas={<p>Aucune pénalité pour une erreur</p>}>
    <Champ etiquette="Titre (ou artiste, pour la moitié)" valeur={texte} surChange={setTexte} placeholder="Tape ta réponse" />
    <Bouton large disabled={texte === ""}>Envoyer</Bouton>
  </Gabarit>
);
```

## Icone

Une petite icône au trait, dans la couleur du texte : coche, croix, plus, moins, alerte, info, carte, sac, ticket, viser, enregistrer, quatre chevrons. Dossier : `src/composants/icone`. Famille : structure. États : repos.

Pas pour : Un astre de joueur (PionJoueur), une pièce ou un Blink (src/da), un dessin propre à un jeu. Jamais un émoji.

Mots-clés : icone, coche, chevron, pictogramme.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `nom` | `NomIcone` | requis | `coche`, `croix`, `plus`, `moins`, `alerte`, `info`, `carte`, `autre`, `sac`, `ticket`, `viser`, `enregistrer`, `tele`, `telephone`, `bas`, `haut`, `gauche`, `droite`. |
| `taille?` | `number` |  | Côté en pixels. Par défaut, la taille du texte autour (1,2 em). |
| `etiquette?` | `string` |  | Texte lu par les lecteurs d’écran. Sans lui, l’icône est décorative. |

```tsx
// Une icône (telephone)
<Icone nom="coche" taille={32} etiquette="Fait" />
```

## Interrupteur

Allumer ou couper un réglage, avec effet immédiat : le son de la télé, l’introduction. Une paupière glisse dans sa course. Dossier : `src/composants/interrupteur`. Famille : saisie. États : allumé, coupé, appui.

Pas pour : Choisir entre deux réponses (Choix). Une action qui part une fois (Bouton).

Mots-clés : interrupteur, switch, allumer, couper.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `children` | `ReactNode` | requis | Ce qu’il allume ou coupe : « Son de la télé ». |
| `actif` | `boolean` | requis | Allumé. |
| `surChange` | `(actif: boolean) => void` | requis | Reçoit le nouvel état. |
| `mots?` | `readonly [actif: string, coupe: string]` | `["activé", "coupé"]` | Les deux états dits aux lecteurs d’écran, accordés avec le libellé : « activée », « passée ». |

Accepte aussi les attributs de `<button>`.

```tsx
// Allumé (telephone)
const [son, setSon] = useState(true);
return <Interrupteur actif={son} surChange={setSon}>Son de la télé</Interrupteur>;
```

## Ligne

Une rangée d’une liste : un signe à gauche, un titre et son détail, un état ou une action à droite. Dossier : `src/composants/ligne`. Famille : structure. États : repos, appui, choisie, désactivée, partiel, fait.

Pas pour : Une liste de joueurs (ListeJoueurs). Un classement (Classement). Un bouton seul (Bouton).

Mots-clés : ligne, rangee, item.

- `pleine` : Avec un fond. Pour des rangées qui se choisissent ou se comparent.
- `nue` : Sans fond. Pour une liste secondaire, à côté d’une image.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `titre` | `ReactNode` | requis | Le nom de la rangée, sur deux lignes au plus. |
| `detail?` | `ReactNode` |  | Seconde ligne, plus discrète. |
| `debut?` | `ReactNode` |  | À gauche : un PionJoueur, une icône d’objet. |
| `fin?` | `ReactNode` |  | À droite : un état, un prix, un Bouton `compact`. |
| `variante?` | `"pleine" \| "nue"` | `"pleine"` |  |
| `accent?` | `"aucun" \| "partiel" \| "fait"` | `"aucun"` | `fait` : la ligne se remplit de la couleur du joueur. `partiel` : la même, pâle. Toujours avec un mot dans la ligne qui dit la même chose. |
| `surAppui?` | `() => void` |  | Rend toute la ligne tactile. |
| `choisie?` | `boolean` |  | Ligne choisie (avec `surAppui`). |
| `desactivee?` | `boolean` |  | Bloque l’appui (avec `surAppui`). |

```tsx
// Avec une action (telephone)
<Ligne debut={<PionJoueur joueur={joueur} />} titre={joueur.pseudo} detail="À 4 cases de toi" fin={<Bouton taille="compact">Choisir</Bouton>} />

// Sans fond (telephone)
<Ligne variante="nue" titre="Extraits trouvés" fin="4 sur 6" />
```

## ListeJoueurs

Où en est chaque joueur pendant une manche : qui a répondu, qui cherche, ce que chacun vient de gagner. Dossier : `src/composants/liste-joueurs`. Famille : joueurs. États : repos, partiel, fait, déconnecté.

Pas pour : Le résultat final avec les rangs (Classement).

Mots-clés : liste de joueurs, joueurs, reponses, repondus.

- `cartes` : Une rangée par joueur, bien lisible. Le choix par défaut, jusqu’à dix joueurs en hauteur sur la télé. Un état et des pastilles sur la même ligne : ajouter `chargee`.
- `compacte` : Sans fond, plus serrée. À côté d’une grande image ou d’une carte.
- `rangee` : Les pions seuls, côte à côte, avec une coche. Quand l’image doit garder toute la place.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `lignes` | `LigneListe[]` | requis | Une entrée par joueur, dans l’ordre d’affichage. |
| `etiquette` | `string` | requis | Nom de la liste pour les lecteurs d’écran : « Réponses ». |
| `variante?` | `"cartes" \| "compacte" \| "rangee"` | `"cartes"` |  |
| `chargee?` | `boolean` | `false` | Télé, `cartes` ou `compacte` : la ligne porte beaucoup (un état et des vies, deux pastilles). Textes à 36 px, marges serrées, et un pseudo trop long passe à la ligne : il ne finit jamais par « … ». |

```tsx
// Qui a répondu (tele)
const repondus = [joueurs[1]?.id, joueurs[2]?.id];
return (
  <ListeJoueurs
    etiquette="Réponses"
    lignes={joueurs.map((joueur) => {
      const fait = repondus.includes(joueur.id);
      return { joueur, statut: fait ? "a répondu" : "réfléchit", accent: fait ? "fait" : "aucun" };
    })}
  />
);

// Points de la manche (tele)
<ListeJoueurs variante="compacte" etiquette="Points de la manche" lignes={joueurs.map((joueur, i) => ({ joueur, statut: `${3 + i * 2} km`, valeur: `+${240 - i * 50}` }))} />

// Pions seuls (tele)
<ListeJoueurs
  variante="rangee"
  etiquette="Épingles posées"
  lignes={joueurs.map((joueur, i) => ({ joueur, accent: i % 2 ? "fait" : "aucun", statut: i % 2 ? "a posé son épingle" : "cherche" }))}
/>
```

## Message

Un retour court juste après une action : trouvé, raté, problème de son. Dossier : `src/composants/message`. Famille : message. États : arrivée.

Pas pour : L’erreur d’un champ (prop `erreur` de Champ). Un écran entier (EcranCentre).

Mots-clés : message, retour, toast, notification.

- `info` : Une information, ou une réussite partielle.
- `succes` : C’est bon.
- `erreur` : Ça n’a pas marché, et quoi faire. Lu tout de suite par les lecteurs d’écran.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `variante?` | `"info" \| "succes" \| "erreur"` | `"info"` |  |
| `children` | `ReactNode` | requis | Une phrase, deux au plus. |

```tsx
// Trouvé (telephone)
<Message variante="succes">Titre trouvé{"\u00a0"}! +100</Message>

// À moitié (telephone)
<Message>C’est l’artiste{"\u00a0"}: +50, la moitié. Et le titre{"\u00a0"}?</Message>

// Raté (telephone)
<Message variante="erreur">«{"\u00a0"}presque{"\u00a0"}»{"\u00a0"}: non, essaie encore.</Message>
```

## MiniCarte

Le plateau vu de haut, avec les couleurs du sien (`decor`) : où sont les pions, le Blink, les attractions et les Pousses, quelles routes sont ouvertes, où mène chaque trajet et jusqu’où va le prochain dé. Dossier : `src/composants/mini-carte`. Famille : media. États : repos, joueur dont c’est le tour, trajets à comparer, trajet choisi, quartiers à toucher, quartier choisi, case choisie, appui.

Pas pour : Une carte à explorer du doigt (CartePlateau) ; une carte du monde ou une image (CadreMedia) ; l’ordre des joueurs (Classement, ListeJoueurs).

Mots-clés : mini-carte, minicarte, bifurcation, trajet, quartier, attraction, pousse.

- `petite` : Les lieux et les pions en grand, le reste du chemin en perles : l’essentiel en un regard. Le choix par défaut.
- `grande` : Chaque case garde sa forme et son signe. Quand la carte prend l’écran.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `plateau` | `Pick<Plateau, "cases" \| "liens">` | requis | Les cases et les liens du plateau, tels que `@blink/shared` les publie. |
| `joueurs` | `readonly JoueurSurCarte[]` | requis | Les joueurs et leur case. Plusieurs sur la même case se rangent autour. |
| `moiId?` | `string` |  | Le joueur de ce téléphone : son pion est plus grand, dans un repère clair. |
| `actifId?` | `string \| null` | `null` | Le joueur dont c’est le tour : un anneau bat autour de son pion. |
| `caseBlink` | `string` | requis | Case où attend le Blink. |
| `navettes?` | `readonly number[]` | `[]` | Navettes à quai ce tour-ci : une courbe fléchée, du départ à l’arrivée. Les autres ne sont pas dessinées. |
| `gains?` | `ReadonlyMap<number, number>` |  | Cases qu’une navette fait gagner, écrites au milieu de sa courbe : « −7 cases ». Absente ou 0 : rien d’écrit. |
| `itineraire?` | `{ cases: readonly string[]; blink: boolean } \| null` | `null` | Le chemin à suivre, tracé sous les cases : jaune quand il mène au Blink, à la couleur du joueur sinon. |
| `tournesol?` | `CoteTournesol \| null` | `null` | Route ouverte à la sortie de la Clairière ; l’autre est barrée. Absent : les deux se ressemblent. |
| `citerne?` | `number \| null` | `null` | Pièces dans la Citerne, écrites à côté d’elle. 0 ou absent : rien. |
| `pousses?` | `readonly PousseSurCarte[]` | `[]` | Pousses plantées par les joueurs. |
| `variante?` | `"petite" \| "grande"` | `"petite"` |  |
| `decor?` | `"ciel" \| "port"` | `"ciel"` | Couleurs du sol : le lilas du Potager, ou l’eau et les quais de Port-Brume. Les cases ne changent pas. |
| `quartiers?` | `readonly QuartierSurCarte[]` | `[]` | Quartiers à toucher : la carte n’en montre plus que les noms, les pions et le Blink. |
| `quartierChoisi?` | `string \| null` | `null` | Quartier retenu. |
| `surQuartier?` | `(id: string) => void` |  | On touche un quartier, au doigt ou au clavier. |
| `trajets?` | `readonly TrajetCarte[]` | `[]` | Trajets à comparer : la carte se cadre sur eux. |
| `trajetChoisi?` | `string \| null` | `null` | Trajet retenu : les autres pâlissent. |
| `surTrajet?` | `(id: string) => void` |  | On touche un trajet. Prévoir aussi un bouton par trajet : la carte seule ne se lit pas au clavier. |
| `pieges?` | `readonly PiegeSurCarte[]` | `[]` | Pièges connus de tous : une peau de banane au bord de la case. |
| `atteignables?` | `ReadonlyMap<string, readonly number[]>` |  | Cases où le prochain dé peut m’arrêter, avec les nombres qui y mènent : un anneau clair, et le nombre à côté. |
| `nombres?` | `boolean` | `true` | Écrire ces nombres. Faux quand la carte est trop petite pour les lire : il reste les anneaux. |
| `caseChoisie?` | `string \| null` | `null` | Case touchée : un grand anneau à la couleur du joueur. |
| `sens?` | `boolean` | `false` | Un chevron par lien : le sens de la marche. |
| `prixBlink?` | `number \| null` | `null` | Prix du Blink pour ce joueur, écrit sous lui. |
| `cotePion?` | `number` |  | Côté du pion du joueur, en unités du dessin ; les autres en ont les trois quarts. Par défaut, selon la variante. |
| `tailleCases?` | `number` | `1` | Taille des cases, face à celle du dessin : plus de 1 quand la carte est vue de loin et qu’elles ont la place. Par défaut 1. |
| `tailleNombres?` | `number` |  | Taille des nombres écrits en 16, posée par CartePlateau pour qu’ils fassent toujours 16 px à l’écran au moins. |
| `echelle?` | `number` | `E` | Unités du dessin par unité du plateau : plus grand, les cases s’écartent sans grossir. Par défaut ECHELLE_PLAN. |
| `cadrage?` | `CadrePlan` |  | Partie du plan à montrer (`cadreDuPlan`). Par défaut, tout ce que la variante doit montrer. |
| `surAppui?` | `() => void` |  | La carte devient un bouton, par exemple pour ouvrir la grande. |
| `etiquette?` | `string` | `"Carte du plateau"` | Ce que la carte montre, pour les lecteurs d’écran. |

```tsx
// Au repos (telephone)
<div style={boite(240)}><MiniCarte plateau={plateau} joueurs={placer(joueurs)} moiId={joueur.id} actifId={joueurs[1]?.id} caseBlink={cases[20]!} navettes={[1]} tournesol="est" citerne={17} pousses={([1, 2, 3] as const).map((stade, i) => ({ caseId: cases[9 + 4 * i]!, couleur: joueur.couleur, stade }))} surAppui={() => {}} etiquette="Agrandir la carte" /></div>

// Plein écran (telephone)
<div style={boite(340)}><MiniCarte variante="grande" plateau={plateau} joueurs={placer(joueurs)} moiId={joueur.id} actifId={joueur.id} caseBlink={cases[20]!} navettes={[1, 2]} tournesol="ouest" citerne={32} pousses={([1, 2, 3] as const).map((stade, i) => ({ caseId: cases[9 + 4 * i]!, couleur: joueur.couleur, stade }))} /></div>
```

## Minuteur

Le temps qui reste avant la fin d’une manche, à l’heure du serveur. Dossier : `src/composants/minuteur`. Famille : temps. États : repos, fin proche, caché (discret, plus de 10 s).

Pas pour : Le compte à rebours du haut de la télé : l’hôte du mini-jeu l’affiche déjà.

Mots-clés : minuteur, chrono, timer, rebours.

- `barre` : Une barre qui se vide. Le choix par défaut : elle se lit sans quitter le jeu des yeux.
- `chiffre` : Les secondes dans un œil dont la paupière descend. Pour une manche dont la durée compte dans la stratégie, ou les dix dernières secondes (`discret`).

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `finA` | `number \| null` | requis | Fin, à l’heure du serveur (la valeur `finA` de la vue). `null` : rien ne s’affiche. |
| `maintenant` | `() => number` | requis | L’heure du serveur, reçue dans les props du mini-jeu. Jamais `Date.now`. |
| `dureeMs?` | `number` |  | Durée totale, pour la barre. Par défaut : le temps qui reste quand le minuteur apparaît. |
| `variante?` | `"barre" \| "chiffre"` | `"barre"` |  |
| `urgentMs?` | `number` |  | Seuil de la fin proche. Par défaut 3 s pour la barre, 5 s pour le chiffre. |
| `discret?` | `boolean` |  | Invisible tant qu’il reste plus de 10 s, puis il apparaît (la barre est alors pleine). Sa place reste gardée. Le réglage d’un mini-jeu où le temps n’est pas le jeu. |
| `etiquette?` | `string` |  | Texte lu par les lecteurs d’écran. |

```tsx
// Barre du téléphone (telephone)
<Minuteur finA={finA} maintenant={maintenant} />

// Secondes (telephone)
<Minuteur variante="chiffre" finA={finA} maintenant={maintenant} />
```

## Onglets

Deux à quatre vues toujours accessibles, en bas du téléphone : la carte, les paris, mes objets. Dossier : `src/composants/onglets`. Famille : structure. États : repos, ouvert, appui, signal, compte.

Pas pour : Une réponse à une question (Choix), une seule vue à ouvrir puis refermer (Bouton).

Mots-clés : onglets, barre-bas, tabs, navigation.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `etiquette` | `string` | requis | Le nom du groupe, pour les lecteurs d’écran. |
| `onglets` | `readonly Onglet[]` | requis | Les onglets, de gauche à droite. |
| `valeur` | `string` | requis | L’onglet ouvert. |
| `surChoix` | `(valeur: string) => void` | requis | On ouvre un onglet, au doigt ou aux flèches du clavier. |
| `panneau?` | `string` |  | `id` de la zone que les onglets changent (elle porte `role="tabpanel"`). |

```tsx
// Pendant le parcours (telephone)
const [valeur, setValeur] = useState("carte");
return (
  <Onglets
    etiquette="En attendant ton tour"
    valeur={valeur}
    surChoix={setValeur}
    onglets={[
      { valeur: "carte", libelle: "Carte", icone: <Icone nom="carte" /> },
      { valeur: "paris", libelle: "Paris", icone: <Icone nom="ticket" />, signal: "un dé à parier" },
      { valeur: "objets", libelle: "Mes objets", icone: <Icone nom="sac" />, compte: 2 },
    ]}
  />
);
```

## Panneau

Un cadre qui regroupe des éléments d’un même sujet, avec un titre si besoin. Dossier : `src/composants/panneau`. Famille : structure. États : repos.

Pas pour : Une image, une carte ou une vidéo (CadreMedia). Une rangée d’une liste (Ligne). Un message (Message). Pas de panneau dans un panneau.

Mots-clés : panneau, encadre, boite.

- `releve` : Aplat clair. Sur le fond outremer de la télé ou nuit du téléphone.
- `nuit` : Aplat sombre. Pendant un mini-jeu, le fond de la télé est déjà relevé : prendre celui-ci.
- `contour` : Bordure seule. Pour un groupe secondaire.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `titre?` | `string` |  | Titre affiché en haut ; il nomme aussi le panneau pour les lecteurs d’écran. |
| `variante?` | `"releve" \| "nuit" \| "contour"` | `"releve"` |  |
| `serre?` | `boolean` | `false` | Marges intérieures réduites. |
| `children` | `ReactNode` | requis |  |

Accepte aussi les attributs de `<section>`.

```tsx
// Au téléphone (telephone)
<Panneau titre="Réglages">
  <p>12 tours, fin vers 23{"\u00a0"}h{"\u00a0"}40</p>
</Panneau>

// Groupe secondaire (telephone)
<Panneau variante="contour" serre>Tu peux encore changer d’avis.</Panneau>

// Pendant un mini-jeu (tele)
<Panneau variante="nuit" titre="Les indices">
  <p>Ce pays a trois langues officielles.</p>
</Panneau>
```

## PionJoueur

Un joueur reconnaissable d’un coup d’œil : son astre à sa couleur, avec son pseudo et une coche quand il a joué. Dossier : `src/composants/pion-joueur`. Famille : joueurs. États : repos, coché, déconnecté.

Pas pour : Une liste de joueurs avec un état ou un score (ListeJoueurs, Classement).

Mots-clés : pion, astre, avatar, pseudo.

- `seul` : L’astre seul ; le pseudo est lu par les lecteurs d’écran. Pour une rangée « qui a joué ».
- `pastille` : Astre et pseudo dans une pastille de sa couleur. Pour montrer du doigt un joueur.
- `colonne` : Astre au-dessus du pseudo. Pour une grille ou un podium.

| Prop | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `joueur` | `JoueurAffiche` | requis |  |
| `variante?` | `"seul" \| "pastille" \| "colonne"` | `"seul"` |  |
| `taille?` | `number` |  | Côté du pion en pixels. Par défaut : 48 au téléphone, 84 sur la télé. |
| `coche?` | `boolean` | `false` | Une coche sur le pion : il a joué, il est prêt. |
| `statut?` | `string` |  | Ce que la coche ou son absence veut dire, pour les lecteurs d’écran : « a répondu ». |
| `delai?` | `number` | `0` | Décalage du clignement, de 0 à 1, pour que les pions ne clignent pas ensemble. |
| `regard?` | `Regard` |  | Où il regarde : ce qui se passe, celui qui joue. Absent : droit devant lui. |

```tsx
// Qui a joué (tele)
<div style={{ display: "flex", gap: "var(--e-5)" }}>
  {joueurs.map((j, i) => (
    <PionJoueur key={j.id} joueur={j} coche={i < 2} statut={i < 2 ? "a répondu" : "réfléchit"} delai={(i * 0.3) % 1} />
  ))}
</div>

// En pastille (tele)
<PionJoueur variante="pastille" joueur={joueur} taille={88} />

// En colonne (tele)
<PionJoueur variante="colonne" joueur={joueur} taille={120} />
```
