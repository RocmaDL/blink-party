// Mini-jeu « Tout pour ma pomme » : un coffre de pièces en chocolat, des promesses à voix haute, un choix en secret.
// Tout le monde partage : chacun sa part, et le prochain coffre de table grossit. Un seul rafle : il a tout. Plusieurs
// raflent : ils se cognent, et ceux qui partageaient ramassent la moitié.
//
// Le secret d’abord. Un choix n’existe que dans la vue de son auteur jusqu’à la révélation. Ni la télé, ni un autre
// téléphone, ni une heure, ni le hasard du jeu n’en dépendent avant : deux parties où un seul choix diffère envoient les
// mêmes vues aux mêmes heures jusque-là (essai « secret »). Seul le coup « fuite » compte les mains, sans dire lesquelles.
import type {
  ChoixPomme,
  CoupPomme,
  GroupePomme,
  IssueMiniJeu,
  JoueurPomme,
  ManchePomme,
  MessagePomme,
  PromessePomme,
  VerdictPomme,
  VueTelephonePomme,
  VueTelePomme,
} from "@blink/shared";
import { ID_TOUT_POUR_MA_POMME, POMME_PIECES_PAR_JOUEUR } from "@blink/shared";
import { issueDuClassement } from "./classement.js";
import type { BotMiniJeu, IdJoueur, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { dureeJeuPour, estDerniereManche, type DureesDeManche } from "./manches.js";
import { S } from "./schema.js";
import { botPomme } from "./tout-pour-ma-pomme-bot.js";
import { creerConteur, type InstantPomme } from "./tout-pour-ma-pomme-phrases.js";

type Mode = Extract<VueTelePomme, { etape: "jeu" }>["mode"];

// Les trois issues (tous partagent, une seule main rafle, plusieurs raflent) sont montrées à côté de la règle, à la télé.
const REGLE = "Promets à voix haute, puis choisis en secret\u00a0: partager le coffre, ou le rafler.";
const RAPPEL = "Une seule main rafle tout, mais plusieurs mains se cognent et n’ont rien.";
const DEPARTAGE = "À égalité\u00a0: le moins de promesses rompues, puis le plus gros coup.";
const PERSONNE = "Personne n’a gagné de pièce\u00a0: rangs tirés au sort.";
const TROP_TARD = "Trop tard, la partie a avancé.";

/** Durées (ms). `n` : joueurs. À trois, tout s’enchaîne assez vite pour que personne n’attende plus de 15 s. */
const D = {
  annonce: (n: number) => (n === 3 ? 3_600 : 5_000),
  parole: 18_000,
  /** Tout le monde a promis : on se parle encore, au moins ce temps depuis le début, et ce temps après la dernière promesse. */
  paroleAuMoins: 10_000,
  paroleApres: 4_000,
  /** De quoi lire les deux boutons sans courir. Presque jamais atteint : dès que tout le monde a choisi, on avance. */
  choix: 14_000,
  /** Tout le monde a choisi : on n’attend pas la fin. */
  choixApres: 800,
  /** Coup « fuite » : le temps de lire le compte et de changer d’avis. */
  fuiteApres: 5_000,
  /** Coup « fuite » : le compte des mains ne bouge qu’à ces instants, pour ne pas suivre un doigt. */
  fuiteToutes: 2_000,
  /** Première cloche à 1,8 s, une autre toutes les 1,2 s, puis 1,7 s pour ouvrir le dernier coffre. */
  revelation: (n: number) => 1_800 + 1_200 * (n - 1) + 1_700,
  bilan: (n: number) => 3_760 + 280 * n,
} as const;

const dureesPour = (n: number): DureesDeManche => {
  const autour = D.annonce(n) + D.revelation(n) + D.bilan(n);
  return { mancheMaxMs: autour + D.parole + D.choix, finaleMinMs: autour + D.paroleAuMoins + D.choixApres, finaleMaxMs: autour + D.parole + D.choix };
};
const DUREE_JEU_S = Math.max(...[3, 4, 5, 6, 7, 8].map((n) => dureeJeuPour(dureesPour(n))));

/** Le coffre grossit de tant par joueur à chaque manche (10, 13, 16…) : le premier coup réussi ne décide pas de la partie. */
const PIECES_DE_PLUS = 3;
/** La confiance rapporte : le coffre de table qui suit une manche sans rafle contient moitié plus. */
const CONFIANCE = 1.5;
/** « Je partage », promis et tenu : une part de ce que donne le partage, pour que la confiance paie autant qu’un coup réussi. */
const PRIME_PARTAGE = 0.4;
/** « Je rafle », promis et tenu. Peu : l’annoncer à chaque coffre ne doit pas suffire pour gagner. Le moins qu’une prime vaille. */
const PRIME_RAFLE = 2;
/** La cagnotte des bagarres ne dépasse pas un premier coffre : elle donne envie, elle ne décide pas seule. */
const CAGNOTTE_MAX_PAR_JOUEUR = POMME_PIECES_PAR_JOUEUR;

interface Joueur {
  id: IdJoueur;
  pieces: number;
  rafles: number;
  mensonges: number;
  plusGrosCoup: number;
}

export const toutPourMaPomme: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "valeur_par_defaut",
    id: ID_TOUT_POUR_MA_POMME,
    nom: { fr: "Tout pour ma pomme" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["bluff", "humour"],
  },

  creer(ctx) {
    const pseudos = new Map(ctx.joueurs.map((x) => [x.id, x.pseudo]));
    const maintenant = (): number => ctx.horloge.maintenant();
    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const k = ctx.alea.entier(0, i);
        [copie[i], copie[k]] = [copie[k] as T, copie[i] as T];
      }
      return copie;
    };

    /** Le cercle : tiré au sort une fois, il ne change plus. */
    const ids = melanger(ctx.joueurs.map((x) => x.id));
    const n = ids.length;
    const joueurs = new Map(ids.map((id): [IdJoueur, Joueur] => [id, { id, pieces: 0, rafles: 0, mensonges: 0, plusGrosCoup: 0 }]));
    const j = (id: IdJoueur): Joueur => joueurs.get(id) as Joueur;
    const durees = dureesPour(n);
    const conter = creerConteur(melanger);

    let etape: "intro" | "jeu" | "fini" = "intro";
    let mode: Mode = "annonce";
    let manche: ManchePomme = { numero: 0, titre: "", format: "table", coup: null, derniere: false };
    let groupes: GroupePomme[] = [];
    let coup = 0;
    let finA = 0;
    let dureeMs = 0;
    let modeDepuis = 0;
    let phrase = "";
    /** Pièces tombées dans les bagarres, en attente du prochain coffre de table. */
    let tombees = 0;
    /** Celles qui sont dans le coffre montré. */
    let cagnotte = 0;
    let primes: Record<ChoixPomme, number> = { partage: PRIME_RAFLE, rafle: PRIME_RAFLE };
    /** Personne n’a raflé à la manche d’avant. */
    let confiance = false;
    let dernierCoup: CoupPomme | null = null;
    let promesses = new Map<IdJoueur, PromessePomme>();
    let choix = new Map<IdJoueur, ChoixPomme>();
    let fuite: number | null = null;
    let verdicts: VerdictPomme[] = [];
    let gains = new Map<IdJoueur, number>();

    let minuteur: MinuteurMiniJeu | null = null;
    let battement: MinuteurMiniJeu | null = null;
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const ligne = (x: Joueur): JoueurPomme => ({ joueurId: x.id, pieces: x.pieces, rafles: x.rafles, mensonges: x.mensonges });
    const commun = () => ({
      etape: "jeu" as const,
      mode,
      manche,
      coup,
      joueurs: ids.map((id) => ligne(j(id))),
      groupes,
      cagnotte,
      primes,
      promesses: ids.flatMap((id) => (promesses.has(id) ? [{ joueurId: id, promesse: promesses.get(id) as PromessePomme }] : [])),
      fuite,
      verdicts,
      finA,
      dureeMs,
    });
    const afficherTele = (): void => {
      // « Fuite » : voir qui vient de choisir au moment où le compte bouge dirait ce qu’il a choisi.
      const ontChoisi = mode === "choix" && manche.coup !== "fuite" ? [...choix.keys()] : [];
      ctx.tele.afficher({ ...commun(), ontChoisi, phrase } satisfies VueTelePomme);
    };
    const afficherTelephone = (id: IdJoueur): void => {
      const groupe = groupes.findIndex((g) => g.membres.includes(id));
      const { coffre, membres } = groupes[groupe] as GroupePomme;
      const vue: VueTelephonePomme = {
        ...commun(),
        moi: ligne(j(id)),
        groupe,
        maPromesse: promesses.get(id) ?? null,
        monChoix: choix.get(id) ?? null,
        gain: mode === "bilan" ? (gains.get(id) ?? 0) : 0,
        siTousPartagent: Math.floor(coffre / membres.length),
        siSeulARafler: coffre,
      };
      ctx.telephone(id).afficher(vue);
    };
    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // ─── Temps ────────────────────────────────────────────────────────────────────────────────────────────────────
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, suite);
    };
    const passerA = (m: Mode, ms: number, suite: () => void): void => {
      battement?.annuler();
      mode = m;
      coup++;
      modeDepuis = maintenant();
      dureeMs = ms;
      finA = modeDepuis + ms;
      programmer(ms, suite);
    };
    /** Tout le monde a répondu : le mode finit plus tôt. `dureeMs` suit, la jauge à l’écran reste juste. */
    const abreger = (dans: number, suite: () => void): boolean => {
      if (maintenant() + dans >= finA) return false;
      finA = maintenant() + dans;
      dureeMs = finA - modeDepuis;
      programmer(dans, suite);
      return true;
    };
    const tousOnt = (reponses: ReadonlyMap<IdJoueur, unknown>): boolean => [...ctx.presents()].every((id) => reponses.has(id));

    // ─── Manche ───────────────────────────────────────────────────────────────────────────────────────────────────
    /** Des duos au hasard, les absents ensemble : personne ne gagne un coffre parce que l’autre est parti. */
    const formerDuos = (): IdJoueur[][] => {
      const presents = ctx.presents();
      const ordre = melanger(ids);
      const file = [...ordre.filter((id) => presents.has(id)), ...ordre.filter((id) => !presents.has(id))];
      const sortie: IdJoueur[][] = [];
      while (file.length > 0) sortie.push(file.splice(0, file.length === 3 ? 3 : 2));
      return sortie.map((g) => g.sort((a, b) => ids.indexOf(a) - ids.indexOf(b)));
    };

    const commencerManche = (): void => {
      if (ctx.presents().size === 0) return finir();
      const numero = manche.numero + 1;
      const derniere = estDerniereManche(ctx, durees);
      // Le premier et le dernier coffre réunissent la table. Entre les deux, on alterne.
      const format = n === 3 || numero === 1 || derniere || manche.format === "duo" ? "table" : "duo";
      const possibles = (["fuite", "silence", "double"] as const).filter((c) => c !== dernierCoup && (c !== "fuite" || format === "table"));
      const theatre: CoupPomme | null = numero === 1 || derniere || ctx.alea.suivant() > 0.6 ? null : ctx.alea.choisir(possibles);
      if (theatre) dernierCoup = theatre;
      manche = { numero, titre: derniere ? "Dernier coffre" : `Manche ${numero}`, format, coup: theatre, derniere };

      const facteur = derniere || theatre === "double" ? 2 : 1;
      const parJoueur = POMME_PIECES_PAR_JOUEUR + PIECES_DE_PLUS * (numero - 1);
      const surprise = format === "table" && confiance;
      cagnotte = format === "table" ? tombees : 0;
      if (format === "table") {
        tombees = 0;
        confiance = false;
      }
      groupes = (format === "table" ? [[...ids]] : formerDuos()).map((membres) => ({
        membres,
        coffre: Math.round(parJoueur * membres.length * facteur * (surprise ? CONFIANCE : 1)) + cagnotte,
      }));
      // Une part vaut autant dans tous les coffres d’une manche : la prime aussi.
      const { coffre, membres } = groupes[0] as GroupePomme;
      primes = { partage: Math.max(PRIME_RAFLE, Math.round((PRIME_PARTAGE * coffre) / membres.length)), rafle: PRIME_RAFLE };
      promesses = new Map();
      choix = new Map();
      gains = new Map();
      verdicts = [];
      fuite = null;

      const instant: InstantPomme = numero === 1 ? "premiere" : derniere ? "derniere" : (theatre ?? (surprise ? "confiance" : cagnotte > 0 ? "cagnotte" : format));
      phrase = conter(instant) || conter(format);
      passerA("annonce", D.annonce(n), theatre === "silence" ? ouvrirChoix : ouvrirParole);
      afficherTout();
    };

    const ouvrirParole = (): void => {
      if (ctx.presents().size === 0) return finir();
      phrase = conter("parole");
      passerA("parole", D.parole, ouvrirChoix);
      afficherTout();
    };
    const verifierParole = (): void => {
      if (mode !== "parole" || !tousOnt(promesses)) return;
      const reste = Math.max(D.paroleApres, modeDepuis + D.paroleAuMoins - maintenant());
      if (abreger(reste, ouvrirChoix)) afficherTout();
    };

    const ouvrirChoix = (): void => {
      if (ctx.presents().size === 0) return finir();
      phrase = conter("choix");
      fuite = manche.coup === "fuite" ? 0 : null;
      passerA("choix", D.choix, reveler);
      if (fuite !== null) battre();
      afficherTout();
    };
    /** Coup « fuite » : le compte des mains, à heures fixes. */
    const battre = (): void => {
      battement = ctx.horloge.apres(D.fuiteToutes, () => {
        const mains = [...choix.values()].filter((c) => c === "rafle").length;
        if (mains !== fuite) {
          fuite = mains;
          afficherTout();
        }
        battre();
      });
    };
    const verifierChoix = (): void => {
      if (mode !== "choix" || !tousOnt(choix)) return;
      if (abreger(manche.coup === "fuite" ? D.fuiteApres : D.choixApres, reveler)) afficherTout();
    };

    // ─── Verdict ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** Le dernier dévoilé est celui qui change tout : la seule main, la main de trop, ou à défaut la personne la plus louche. */
    const ordreDesCloches = (membres: IdJoueur[], rafleurs: IdJoueur[]): IdJoueur[] => {
      const louche = (id: IdJoueur): number => j(id).rafles + j(id).mensonges + (promesses.get(id) === "partage" ? 0 : 1);
      const ordre = melanger(membres);
      const fin = rafleurs.length > 0 ? ordre.filter((id) => rafleurs.includes(id)).at(-1) : [...ordre].sort((a, b) => louche(a) - louche(b)).at(-1);
      return [...ordre.filter((id) => id !== fin), ...(fin ? [fin] : [])];
    };

    const juger = (g: GroupePomme): VerdictPomme => {
      const { membres, coffre } = g;
      const choixDe = (id: IdJoueur): ChoixPomme => choix.get(id) ?? "partage";
      const rafleurs = membres.filter((id) => choixDe(id) === "rafle");
      const partageurs = membres.filter((id) => choixDe(id) === "partage");
      const parts = new Map<IdJoueur, number>();
      if (rafleurs.length === 1) parts.set(rafleurs[0] as IdJoueur, coffre);
      else if (partageurs.length > 0) {
        const part = Math.floor((rafleurs.length === 0 ? coffre : coffre / 2) / partageurs.length);
        // Ni promesse ni choix : la place est vide, sa part va dans la cagnotte.
        for (const id of partageurs) if (choix.has(id) || promesses.has(id)) parts.set(id, part);
      }
      const devoiles = ordreDesCloches(membres, rafleurs).map((id) => {
        const promesse = promesses.get(id) ?? null;
        const tenue = promesse === null || promesse === "mystere" ? null : promesse === choixDe(id);
        return { joueurId: id, choix: choixDe(id), promesse, tenue, gain: (parts.get(id) ?? 0) + (tenue ? primes[promesse as ChoixPomme] : 0) };
      });
      const donne = [...parts.values()].reduce((a, b) => a + b, 0);
      return { ...g, issue: rafleurs.length === 0 ? "partage" : rafleurs.length === 1 ? "rafle" : "bagarre", devoiles, reste: coffre - donne };
    };

    const reveler = (): void => {
      verdicts = groupes.map(juger);
      // Les pions gardent leurs comptes d’avant jusqu’au bilan : la révélation les raconte.
      phrase = conter("revelation");
      passerA("revelation", D.revelation(n), dresserLeBilan);
      afficherTout();
    };

    /** La phrase du bilan nomme la personne qui a tout pris, surtout si elle avait promis le contraire. */
    const raconter = (): string => {
      // Une part laissée par quelqu’un qui n’a rien fait passe avant la blague : la table doit savoir où elle va.
      const laissees = verdicts.filter((v) => v.issue !== "rafle").flatMap((v) => v.devoiles.filter((x) => x.choix === "partage" && !choix.has(x.joueurId) && !promesses.has(x.joueurId)));
      if (laissees.length > 0) {
        if (manche.derniere) return conter("absentFin");
        return laissees.length === 1 ? conter("absent", pseudos.get(laissees[0]?.joueurId ?? "")) : conter("absents");
      }
      if (verdicts.length > 1) return conter("duos");
      const v = verdicts[0] as VerdictPomme;
      if (v.issue === "partage") return conter("partage") || conter("duos");
      if (v.issue === "bagarre") return conter(v.devoiles.every((x) => x.choix === "rafle") ? "rafleGenerale" : "bagarre") || conter("duos");
      const gourmand = v.devoiles.find((x) => x.choix === "rafle");
      const nom = pseudos.get(gourmand?.joueurId ?? "") ?? "";
      return (gourmand?.promesse === "partage" && conter("mensonge", nom)) || conter("rafle", nom);
    };

    const dresserLeBilan = (): void => {
      for (const x of verdicts.flatMap((v) => v.devoiles)) {
        const joueur = j(x.joueurId);
        joueur.pieces += x.gain;
        joueur.plusGrosCoup = Math.max(joueur.plusGrosCoup, x.gain);
        if (x.choix === "rafle") joueur.rafles++;
        if (x.tenue === false) joueur.mensonges++;
        gains.set(x.joueurId, x.gain);
      }
      tombees = Math.min(CAGNOTTE_MAX_PAR_JOUEUR * n, tombees + verdicts.reduce((somme, v) => somme + v.reste, 0));
      confiance = confiance || verdicts.every((v) => v.issue === "partage");
      phrase = raconter();
      passerA("bilan", D.bilan(n), manche.derniere ? finir : commencerManche);
      afficherTout();
    };

    const finir = (): void => {
      if (etape === "fini") return;
      etape = "fini";
      minuteur?.annuler();
      battement?.annuler();
      ctx.signaler.jeuTermine();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const promettre = (id: IdJoueur, promesse: PromessePomme): string | undefined => {
      if (manche.coup === "silence") return "Silence\u00a0: pas de promesse pour ce coffre.";
      if (mode === "annonce") return "Attends, le coffre arrive.";
      if (mode !== "parole") return "Trop tard pour promettre.";
      if (promesses.get(id) === promesse) return undefined;
      promesses.set(id, promesse);
      // Une promesse est publique : toute la table la voit.
      afficherTout();
      verifierParole();
      return undefined;
    };
    const choisir = (id: IdJoueur, valeur: ChoixPomme): string | undefined => {
      if (mode === "annonce" || mode === "parole") return "Pas encore, on se parle d’abord.";
      if (mode !== "choix") return TROP_TARD;
      const avant = choix.get(id);
      if (avant === valeur) return undefined;
      choix.set(id, valeur);
      afficherTelephone(id);
      // La télé dit qui a choisi, jamais que quelqu’un a changé d’avis.
      if (avant !== undefined) return undefined;
      if (manche.coup !== "fuite") afficherTele();
      verifierChoix();
      return undefined;
    };

    return {
      demarrerIntro() {
        const vue = { etape: "intro" as const, regle: ctx.dejaJoue ? RAPPEL : REGLE };
        ctx.tele.afficher(vue satisfies VueTelePomme);
        for (const id of ids) ctx.telephone(id).afficher(vue satisfies VueTelephonePomme);
      },

      demarrerJeu() {
        etape = "jeu";
        commencerManche();
      },

      recevoir(id, message) {
        if (etape !== "jeu") return TROP_TARD;
        if (!joueurs.has(id)) return undefined;
        const recu = message as Partial<Record<"manche" | "promesse" | "choix", unknown>> | null;
        if (typeof recu !== "object" || recu === null || typeof recu.manche !== "number") return "Message invalide.";
        if (recu.manche !== manche.numero) return TROP_TARD;
        if (recu.promesse === "partage" || recu.promesse === "rafle" || recu.promesse === "mystere") return promettre(id, recu.promesse);
        if (recu.choix === "partage" || recu.choix === "rafle") return choisir(id, recu.choix);
        return "Message invalide.";
      },

      joueurDeconnecte() {
        if (etape !== "jeu") return;
        if (ctx.presents().size === 0) return finir();
        verifierParole();
        verifierChoix();
      },

      joueurReconnecte(id) {
        if (etape !== "jeu" || !joueurs.has(id)) return;
        afficherTelephone(id);
        afficherTele();
      },

      terminer(): ResultatMiniJeu {
        etape = "fini";
        minuteur?.annuler();
        battement?.annuler();
        const tous = ids.map(j);
        const pieces = new Map(tous.map((x) => [x.id, x.pieces]));
        classement = ctx.classer(pieces, (a, b) => j(a).mensonges - j(b).mensonges || j(b).plusGrosCoup - j(a).plusGrosCoup);
        issue = issueDuClassement(pieces, n, { regle: DEPARTAGE, personne: PERSONNE });
        const gourmand = [...tous].sort((a, b) => b.rafles - a.rafles)[0];
        const menteur = [...tous].sort((a, b) => b.mensonges - a.mensonges)[0];
        return {
          classement,
          stats: Object.fromEntries(tous.map((x) => [x.id, { pieces: x.pieces, rafles: x.rafles, promessesRompues: x.mensonges, plusGrosCoup: x.plusGrosCoup }])),
          faitsMarquants: [
            ...(gourmand && gourmand.rafles > 1 ? [`${pseudos.get(gourmand.id)} a mis la main au coffre ${gourmand.rafles} fois.`] : []),
            ...(menteur && menteur.mensonges > 1 ? [`${pseudos.get(menteur.id)} a rompu ${menteur.mensonges} promesses.`] : []),
          ],
        };
      },

      demarrerResultats() {
        const lignes = classement.map(j).map(({ id, ...x }) => ({ joueurId: id, ...x }));
        ctx.tele.afficher({ etape: "resultats", classement: lignes, issue } satisfies VueTelePomme);
        lignes.forEach(({ joueurId, ...reste }, i) => {
          ctx.telephone(joueurId).afficher({ etape: "resultats", rang: i + 1, ...reste, issue } satisfies VueTelephonePomme);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
        battement?.annuler();
      },
    };
  },

  messages: S.ou(
    S.objet({ manche: S.entier(1, 99), promesse: S.enum("partage", "rafle", "mystere") }),
    S.objet({ manche: S.entier(1, 99), choix: S.enum("partage", "rafle") }),
  ),

  bot: botPomme satisfies BotMiniJeu<VueTelephonePomme, MessagePomme>,
};
