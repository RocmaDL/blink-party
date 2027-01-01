# 08. Contrat de mini-jeu

Destinataire : un développeur qui crée un mini-jeu **sans toucher au plateau ni aux autres mini-jeux**. Contexte supposé (PRD) : Next.js pour les téléphones, serveur temps réel Colyseus avec état centralisé, plateau 2D sur la télé. Les types ci-dessous sont une **ébauche** ; la version du code (contrat v1) est `apps/server/src/mini-jeux/contrat.ts`, qui ajoute notamment `ctx.alea`, `ctx.finJeuA()`, `ctx.presents()`, `ctx.classer()`, les schémas de messages et le bot, obligatoire et écrit par l’auteur du jeu. Ce qu’un jeu doit respecter pour être livré : `docs/mini-jeux/normes.md`. Durée, entraînement et film ont changé le 28 décembre 2026 (`docs/superpowers/specs/2026-12-28-retours-soiree.md`, §8 et §10).

Principe : le mini-jeu **joue**, le moteur **décide de ce que ça rapporte**. Un mini-jeu rend un classement ; il ne touche jamais aux pièces, Blinks, objets ou au plateau.

## 1. Ce que le moteur transmet

| Donnée | Contenu |
| --- | --- |
| `joueurs` | Les joueurs **présents au lancement** : `id`, `pseudo`, `avatar`, `couleur`, `connecte` |
| `classementActuel` | Rang général de chaque joueur dans la partie (information : un mini-jeu peut s’en servir pour l’équilibrage, par exemple un handicap, mais **jamais pour modifier le résultat**) |
| `nombreJoueurs` | Entier de 3 à 10 |
| `graine` | Nombre entier de 32 bits propre à ce lancement. Tout hasard du mini-jeu doit venir d’un générateur initialisé avec cette graine, pour rejouer une partie à l’identique |
| `reglages` | Langue, son de la télé coupé ou non, indice de difficulté éventuel |
| `langue` | `fr` ou `en` |
| `numeroTour`, `toursTotal` | Pour adapter la durée d’explication si le jeu a déjà été joué |
| `manches` | Nombre de manches à jouer : `declaration.manches`, ou 1 à l’entraînement |
| `entrainement` | Booléen : vrai pendant l’essai qui ne compte pas |
| `dejaJoue` | Booléen : le mini-jeu a déjà été joué dans cette partie (règle en une phrase au lieu de la démonstration) |
| `horloge` | Fonctions fournies par le moteur : heure serveur, minuteur |

Rien d’autre : pas d’accès aux pièces, aux Blinks, aux objets, ni au plateau.

## 2. Cycle de vie

Le moteur pilote les phases ; le mini-jeu les implémente.

| Phase | Durée | Contenu | Qui la termine |
| --- | --- | --- | --- |
| `intro` | La durée du film, ou 7 s | La première fois dans la partie, le film du jeu (`apps/web/public/presentations/<id>.mp4`), joué par le moteur. Mini-jeu déjà joué : rappel en une phrase, 7 s | Le moteur : fin du film, vote « Passer », ou les 7 s écoulées |
| `entrainement` | 90 s au plus | La première fois seulement : une instance à part joue une manche facile avec `ctx.entrainement`, son résultat est jeté | Le mini-jeu (appel `jeuTermine`), le vote « Passer » de tous les humains connectés, ou le moteur à 90 s |
| `jeu` | Le temps des manches ; `dureeJeuSecondes` n’est qu’un garde-fou | Le mini-jeu proprement dit | Le mini-jeu quand tout est fini (appel `jeuTermine`), ou le moteur à la fin du jeu (`finJeuA`) |
| `resultats` | 15 s au plus | Affichage du classement et de faits marquants, **sans** les récompenses (le moteur les affiche après) | Le moteur à 15 s |

**C’est le nombre de manches qui fait la longueur d’un mini-jeu** (règle de Rocma, 28 décembre 2026) : peu de manches, et du temps pour chacune. Plus aucune durée minimale. Une action laissée au joueur dure 60 s au moins, et la manche s’arrête dès que tous ont répondu. Le compte à rebours ne se montre que dans les 10 dernières secondes. Exception : les jeux où le temps est le jeu (une mèche, un extrait, un bocal, un dessin), qui l’écrivent dans `delaisCourts`, à côté de leurs essais.

- Bornes à l’enregistrement : `manches` de 1 à 12, `dureeJeuSecondes` de 30 à 900, `dureeMaxSecondes` au plus 930, et au moins 15 + `dureeJeuSecondes` + 15. Hors de ces bornes, la déclaration est refusée et le message dit quoi écrire.
- `dureeJeuSecondes` est un plafond : toutes les manches jouées jusqu’au bout quand personne ne répond. `apps/server/src/mini-jeux/manches.ts` fait le calcul (`dureeJeuManches`), dit si la manche qui commence est la dernière (`derniereManche`) et où en est la partie (`avancementManche`).
- Le banc joue le jeu à 3 et à 10 joueurs, avec des joueurs qui répondent aussitôt, puis qui ne répondent jamais (critères `manches`, `temps-de-jouer` et `entrainement` de `docs/mini-jeux/normes.md`).

Durée réelle du jeu, fixée par le moteur au début de la phase `jeu` : `dureeJeuSecondes`, ramenée si besoin pour que l’ensemble tienne dans `dureeMaxSecondes`. Le mini-jeu la lit avec `ctx.finJeuA()`.

### Déconnexion pendant le mini-jeu
- Le moteur prévient avec `joueurDeconnecte(id)`.
- Par défaut, le joueur est **classé dernier** (PRD). S’il y a plusieurs déconnectés, ils sont classés derniers, dans l’ordre où ils sont partis (le premier parti est le dernier).
- Le mini-jeu peut déclarer `retourAutorise: true`. Alors, si le joueur revient avant la fin de la phase `jeu`, `joueurReconnecte(id)` est appelé et le mini-jeu peut le replacer en jeu avec l’état courant (son classement n’est plus forcé au dernier rang). Sinon, il revient en spectateur.
- Un joueur déconnecté ne doit jamais bloquer la phase : le mini-jeu doit prévoir une saisie manquante (valeur par défaut ou tirage).

### Abandon
- Si le nombre de joueurs présents (humains connectés et tous les bots) tombe **sous le minimum déclaré**, le moteur annule le mini-jeu : tout de suite si `retourAutorise` est faux, sinon à la fin de la phase `jeu`. Aucun classement, aucune récompense d’objet. Chaque participant encore dans la partie reçoit les pièces du rang ⌈N/2⌉ (voir tableau). Le tour continue.
- Si le mini-jeu lève une erreur (à la création, dans une phase, dans `terminer` ou dans un minuteur) ou rend un classement invalide, le moteur traite le tour comme annulé (même règle) et consigne l’erreur. `terminer` est appelé de façon synchrone : il n’y a pas de délai de 5 s.
- Le chef n’a pas de bouton d’abandon : la durée maximale suffit.

## 3. Ce qu’un mini-jeu doit renvoyer

```ts
interface ResultatMiniJeu {
  // Classement COMPLET, sans ex æquo : un identifiant de joueur par rang, du 1er au dernier.
  classement: IdJoueur[];
  // Tous les joueurs du contexte apparaissent exactement une fois.
  // Statistiques utiles aux bonus de fin (facultatives, voir plus bas).
  stats?: Record<IdJoueur, StatsMiniJeu>;
  // Faits marquants pour l’écran de résultats (une phrase par fait, traduite).
  faitsMarquants?: string[];
}
```

**Départage.** Le mini-jeu écrit sa règle de départage et la déclare (`regleDepartage`). Elle doit être déterministe pour une graine donnée. Exemples : « le plus rapide à répondre », « le tirage de la graine ». Aucun ex æquo n’est accepté : si le classement contient un doublon ou omet un joueur, le moteur rejette le résultat et traite le tour comme annulé.

**Statistiques pour les bonus de fin.** Le moteur suit déjà les victoires et le rang moyen. Un mini-jeu peut ajouter des statistiques facultatives (`stats`), par exemple `reponsesCorrectes`, `fauxFrancs`. Elles ne rapportent rien d’elles-mêmes ; elles servent à des catégories de bonus futures (`06-bonus-de-fin.md`). Format libre mais sérialisable.

## 4. Ce qu’un mini-jeu fait gagner ou perdre

Le moteur applique les récompenses **à partir du classement**. Le mini-jeu ne choisit rien.

| Joueurs | 1er | 2e | 3e | 4e | 5e | 6e | 7e | 8e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 15 | 9 | 4 | | | | | |
| 4 | 15 | 11 | 8 | 4 | | | | |
| 5 | 15 | 12 | 10 | 7 | 4 | | | |
| 6 | 15 | 13 | 10 | 8 | 6 | 4 | | |
| 7 | 15 | 13 | 11 | 9 | 7 | 6 | 4 | |
| 8 | 15 | 14 | 12 | 10 | 9 | 7 | 6 | 4 |

Source : `apps/server/src/moteur/reglages.json`, clé `gains_mini_jeu_par_rang`.

- **Objet gratuit**, une fois la boutique ouverte : le gagnant en choisit un parmi 3 tirés par le moteur (`04-objets-et-boutique.md`).
- **Prime de rattrapage** : +2 pièces pour les derniers du classement général, ajoutée par le moteur, dans la limite de 6 pièces de rattrapage par tour et par joueur (`02-economie.md`).
- **Mini-jeu annulé** : tous les participants encore dans la partie reçoivent les pièces du rang ⌈N/2⌉ (3e pour 5 joueurs, 2e pour 4), pas d’objet.
- **Pièces négatives** : aucune. Un mini-jeu ne retire jamais de pièces.

### Interdictions

Un mini-jeu **n’a pas le droit** de :

1. modifier les pièces, les Blinks, les objets ou les positions d’un joueur ;
2. lire l’inventaire d’un joueur ;
3. décider de ses récompenses (le moteur lit le classement) ;
4. rendre un classement avec ex æquo ou incomplet ;
5. utiliser un hasard non dérivé de la graine ;
6. attendre indéfiniment un joueur (dépendance bloquante) ;
7. exiger plus de 10 joueurs ou moins de 3 ;
8. dépendre de réflexes (PRD : « aucun jeu de réflexes ») ;
9. envoyer au téléphone une information privée d’un autre joueur ;
10. écrire dans l’état global de la partie en dehors de son propre espace.

## 5. Ce qu’il déclare

Le mini-jeu s’enregistre auprès du moteur avec une déclaration, **un fichier par mini-jeu** (comme les cases et les objets).

```ts
interface DeclarationMiniJeu {
  id: string;                   // "compte-juste"
  nom: Traductions;             // { fr: "…", en: "…" }
  regleEnUnePhrase: Traductions;// affichée à la télé en intro
  rappelEnUnePhrase: Traductions;
  joueursMin: number;           // ≥ 3
  joueursMax: number;           // ≤ 8
  manches?: number;             // de 1 à 12 ; absent : 1
  dureeJeuSecondes: number;     // garde-fou de la phase jeu, de 30 à 900
  dureeMaxSecondes: number;     // ≤ 930, intro et résultats inclus
  retourAutorise: boolean;      // un joueur qui revient peut-il rejouer ?
  regleDepartage: Traductions;
  besoins: Besoin[];            // "audioTele" | "saisieTexte" | "camera" | "micro" | "capteurs"…
  contenuRenouvelable: boolean; // le contenu change à chaque partie ?
  sourceContenu?: string;       // ex. "api-deezer", "fichier:questions.json"
  etiquettes?: string[];        // "quiz", "bluff", "estimation"
}
```

**Besoins.** Un besoin que l’hôte ne gère pas écarte le mini-jeu (comme « joueurs sous le minimum »). Aujourd’hui, l’hôte gère `audioTele` et `saisieTexte` (`CAPACITES_HOTE`, `apps/server/src/mini-jeux/verification.ts`) ; `camera`, `micro` et `capteurs` écartent toujours le jeu. Le réglage du son de la télé n’entre pas dans ce tri : il est transmis au jeu (`reglages.sonTele`).

**Sélection.** Le moteur écarte un mini-jeu si le nombre de joueurs présents est sous son minimum ou sur son maximum, et ne tire jamais le même mini-jeu deux tours de suite (PRD).

## 6. Contrat technique

```ts
type IdJoueur = string;
type Traductions = { fr: string; en?: string };

interface JoueurMiniJeu {
  id: IdJoueur;
  pseudo: string;
  avatar: string;          // identifiant d’avatar, la DA fournit les images
  couleur: string;         // identifiant de couleur
  connecte: boolean;
}

interface ContexteMiniJeu {
  joueurs: JoueurMiniJeu[];            // présents au lancement
  classementActuel: IdJoueur[];        // classement général, du 1er au dernier
  nombreJoueurs: number;
  graine: number;                      // entier 32 bits
  reglages: { sonTele: boolean; difficulte?: "facile" | "normal" };
  langue: "fr" | "en";
  numeroTour: number;
  toursTotal: number;
  dejaJoue: boolean;
  horloge: { maintenant(): number; apres(ms: number, rappel: () => void): { annuler(): void } };
  alea: { suivant(): number; entier(min: number, max: number): number; choisir<T>(liste: readonly T[]): T }; // dérivé de la graine
  finJeuA(): number | null;            // le moteur coupe le jeu à cette heure
  manches: number;                     // manches à jouer, 1 à l’entraînement
  entrainement: boolean;               // l’essai qui ne compte pas
  presents(): Set<IdJoueur>;           // ceux dont on peut attendre une réponse
  classer(scores: ReadonlyMap<IdJoueur, number>, departage?: (a: IdJoueur, b: IdJoueur) => number): IdJoueur[];
  // Outils fournis par le moteur : envoi d’état à la télé et aux téléphones.
  tele: { afficher(vue: unknown): void };
  telephone: (id: IdJoueur) => { afficher(vue: unknown): void };
  // Fin de phase : à appeler quand la dernière manche est finie.
  signaler: { introTerminee(): void; jeuTermine(): void };
}

interface StatsMiniJeu { [nom: string]: number | string | boolean }

interface InstanceMiniJeu {
  demarrerIntro(): void;
  demarrerJeu(): void;
  // Message d’un téléphone (saisie, choix). Rejeter ce qui est hors phase ou invalide.
  // Renvoyer un texte français refuse le message (affiché au joueur) ; ne rien renvoyer l’accepte ou l’ignore.
  recevoir(joueur: IdJoueur, message: unknown): void | string;
  joueurDeconnecte(joueur: IdJoueur): void;
  joueurReconnecte(joueur: IdJoueur): void;
  // Appelé à la fin de la phase jeu (naturelle ou forcée) : rend le résultat.
  terminer(): ResultatMiniJeu;
  // Appelé à la phase résultats : aucune règle côté moteur sur l’affichage.
  demarrerResultats(): void;
  // Libère minuteurs et ressources. Appelé quoi qu’il arrive.
  detruire(): void;
}

interface ModuleMiniJeu {
  declaration: DeclarationMiniJeu;
  creer(contexte: ContexteMiniJeu): InstanceMiniJeu;
}
```

Les téléphones et la télé reçoivent des « vues » (données d’affichage) produites par le mini-jeu ; le moteur ne connaît pas leur forme. Les interfaces d’affichage restent hors de ce contrat (elles dépendent de la DA et de Next.js).

**Rôle de Colyseus.** L’instance vit dans la salle de partie, côté serveur : l’état est tenu par le serveur, ce qui rend possible le retour d’un joueur déconnecté. Le mini-jeu n’ouvre jamais de connexion de son côté.

## 7. Exemple minimal : « Compte juste » (fictif)

Règle : « Combien de pièces y a-t-il dans le pot ? Le plus proche gagne. » Chaque joueur envoie un nombre ; le plus proche l’emporte. Un point par pot gagné, deux au dernier ; cinq pots en tout, un seul à l’entraînement. Aucun réflexe, aucun contenu externe.

```ts
// Mini-jeu fictif pour illustrer le contrat. Pas du code de production.
import type { ModuleMiniJeu, ContexteMiniJeu, ResultatMiniJeu, IdJoueur } from "./contrat";
import { ACTION_MIN_MS, derniereManche, dureeJeuManches } from "./manches";

const POTS = 5;
const POT_MS = ACTION_MIN_MS;  // au plus : un pot se ferme dès que tous ont répondu
const REVELATION_MS = 5_000;
const DUREE_JEU_S = dureeJeuManches(POTS, POT_MS + REVELATION_MS); // 335

export const compteJuste: ModuleMiniJeu = {
  declaration: {
    id: "compte-juste",
    nom: { fr: "Compte juste", en: "Spot On" },
    regleEnUnePhrase: { fr: "Devine le nombre de pièces dans le pot : le plus proche gagne." },
    rappelEnUnePhrase: { fr: "Même règle : le plus proche du bon nombre l’emporte." },
    joueursMin: 3,
    joueursMax: 10,
    manches: POTS,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,           // l’explication et les résultats
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, un tirage au sort." },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["estimation"],
  },

  creer(ctx: ContexteMiniJeu) {
    const points = new Map<IdJoueur, number>();
    // Le pot en cours. Hasard dérivé de la graine du moteur, jamais Math.random().
    let pot: { nombre: number; dernier: boolean; ouvert: boolean; reponses: Map<IdJoueur, { valeur: number; heure: number }> } | null = null;
    let minuteur: { annuler(): void } | null = null;
    let numero = 0;

    const ouvrir = (): void => {
      if (pot?.dernier || ctx.presents().size === 0) return ctx.signaler.jeuTermine();
      pot = { nombre: ctx.alea.entier(20, 200), dernier: derniereManche(ctx, ++numero), ouvert: true, reponses: new Map() };
      /* envoyer la vue de saisie ; annoncer le dernier pot, qui compte double */
      minuteur = ctx.horloge.apres(POT_MS, fermer);
    };

    const fermer = (): void => {
      const p = pot;
      if (!p?.ouvert) return;
      minuteur?.annuler();
      p.ouvert = false;
      const [gagnant] = [...p.reponses].sort(([, a], [, b]) =>
        Math.abs(a.valeur - p.nombre) - Math.abs(b.valeur - p.nombre) || a.heure - b.heure); // écart égal : le plus rapide
      if (gagnant) points.set(gagnant[0], (points.get(gagnant[0]) ?? 0) + (p.dernier ? 2 : 1));
      /* afficher le nombre, les réponses et les points */
      minuteur = ctx.horloge.apres(REVELATION_MS, ouvrir);
    };

    return {
      demarrerIntro() { /* afficher la règle, ou le rappel si dejaJoue */ },
      demarrerJeu() { ouvrir(); },

      recevoir(joueur, message) {
        if (!pot?.ouvert || pot.reponses.has(joueur)) return;     // hors phase ou déjà répondu
        const valeur = Number((message as { valeur: unknown }).valeur);
        if (!Number.isFinite(valeur)) return;                     // saisie invalide ignorée
        pot.reponses.set(joueur, { valeur, heure: ctx.horloge.maintenant() });
        if ([...ctx.presents()].every(id => pot?.reponses.has(id))) fermer();
      },

      joueurDeconnecte() { /* si tous les présents ont répondu, fermer le pot */ },
      joueurReconnecte() { /* renvoyer la vue du pot en cours */ },

      terminer(): ResultatMiniJeu {
        return { classement: ctx.classer(points) };               // complet, sans ex æquo : tirage au sort en dernier recours
      },

      demarrerResultats() { /* afficher le classement */ },
      detruire() { pot = null; },
    };
  },
};
```

Remarques sur l’exemple : il n’écrit rien en dehors de son instance ; il ne touche aucune pièce ni aucun objet ; son départage est déterministe pour une graine et un ordre de réponse donnés ; son classement contient chaque joueur une fois.

Le module réel, `apps/server/src/mini-jeux/compte-juste.ts`, déclare aussi son `bot` et la forme de ses `messages`, obligatoires et absents de l’ébauche ci-dessus.

## 8. Avant de livrer un mini-jeu

La liste de contrôle est devenue une commande : `npm run verifier-mini-jeu -- <id>`. Critères et raisons : `docs/mini-jeux/normes.md`.
