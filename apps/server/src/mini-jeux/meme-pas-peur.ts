// Mini-jeu « Mème pas peur » : chacun pose un texte sur un mème animé, la télé les montre un par un, et la table vote.
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
//
// Une manche = un mème par joueur, puis un passage par mème : le modèle et ses textes (on lit ensemble), le vote sur les
// téléphones, l’auteur et les points. L’auteur vote aussi sur le sien, sans effet : rien ne le trahit avant la fin.
// Points : 1000 si tout le monde aime ; un « contre » efface un « pour », un « bof » ne donne rien. Un mème rapporte 0 au
// pire : personne ne perd de points. Un coup de cœur par manche : il rapporte à qui le donne la moitié des points du mème.
// Les manches s’enchaînent jusqu’aux 5 minutes : à 3 joueurs il y en a plus, à 8 les votes sont plus longs. La dernière
// compte double. Modèles : meme-pas-peur-modeles.ts. Images de secours et réserve des bots : meme-pas-peur-contenu.ts.
import {
  ID_MEME_PAS_PEUR,
  MEME_DOSSIER_IMAGES,
  MEME_POINTS_COEUR,
  MEME_POINTS_MAX,
  MEME_RELANCES_MAX,
  MEME_TEXTE_MAX,
  MEME_ZONES_MAX,
  VOTES_MEME,
  type FormatManche,
  type IssueMiniJeu,
  type MancheMeme,
  type MemeMontre,
  type MemeSigne,
  type MessageMemePasPeur,
  type SupportMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
  type ZoneMeme,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { botMemePasPeur } from "./meme-pas-peur-bot.js";
import { IMAGES, THEMES } from "./meme-pas-peur-contenu.js";
import { MODELES, type ModeleMeme } from "./meme-pas-peur-modeles.js";
import { nettoyerLegende } from "./meme-pas-peur-texte.js";
import { S } from "./schema.js";

const REGLE = "Chacun son mème\u00a0: pose un texte drôle, puis vote à l’aveugle sur ceux des autres.";
const RAPPEL = "Pose sur ton mème le texte qui fera rire toute la table.";
const DEPARTAGE = "À égalité\u00a0: le plus de coups de cœur reçus, puis le plus rapide à écrire.";
const PERSONNE_N_A_ECRIT = "Personne n’a fait de mème\u00a0: rangs tirés au sort.";
const TEXTE_VIDE = "Écris quelque chose avant d’envoyer.";
const TROP_TARD = "Trop tard, la partie a avancé.";
const VOTE_FERME = "Regarde la télé\u00a0: le vote ouvre juste après.";
const PLUS_DE_RELANCE = "Tu as déjà utilisé tes cinq relances.";
const DEJA_AIME = "Ton coup de cœur de cette manche est déjà donné.";

const DUREE_JEU_S = 390;

/** Durées en ms, pour une phase entière. Dans une phase raccourcie par un essai, elles raccourcissent d’autant. */
const D = {
  ecriture: 60_000,
  ecriturePlancher: 25_000,
  /** Il ne manque plus qu’un joueur : on ne fait pas attendre toute la table une minute. */
  dernier: 20_000,
  /** Le modèle seul, puis ses textes (écran de la télé), avant que le vote n’ouvre ; plus long pour un long texte. */
  lecture: 2_600,
  lectureParCaractere: 14,
  vote: 9_000,
  votePlancher: 4_000,
  /** Même si tout le monde a voté : la table a le droit de rire. */
  voteMin: 2_000,
  /** Tous les autres ont voté : l’auteur a encore ce temps pour faire semblant. */
  graceAuteur: 1_200,
  verdict: 3_600,
  /** Podium des mèmes : le troisième et le deuxième, puis le premier. */
  podium: 2_200,
  premier: 4_200,
  /** Allongement de chaque passage de la finale quand elle finirait juste avant les 5 minutes. */
  etirement: 4_500,
} as const;
/** Le temps qu’un passage prend toujours, vote à son plancher. */
const PASSAGE_PLANCHER = D.lecture + D.lectureParCaractere * 2 * MEME_TEXTE_MAX + D.votePlancher + D.verdict;
const MEMES_AU_PODIUM = 3;
const PODIUM_MS = D.podium * (MEMES_AU_PODIUM - 1) + D.premier;
/** Ce qu’on garde après la finale : le podium, et de quoi ne jamais finir pile à la limite. */
const RESERVE_FIN_MS = PODIUM_MS + 2_000;
/** L’ordre des manches avant la finale. */
const FORMATS: readonly FormatManche[] = ["hasard", "theme"];
/** Part des modèles animés dans les tirages. */
const PART_ANIMES = 0.72;

const COMPTE = Object.fromEntries(VOTES_MEME.map((v) => [v.vote, v.compte])) as Record<VoteMeme, number>;

interface Meme extends MemeMontre {
  auteurId: IdJoueur;
  votes: Map<IdJoueur, VoteMeme>;
  points: number;
}

interface Envoi {
  choix: number;
  textes: string[];
  /** Tel que tapé, avant la typographie : son téléphone y reconnaît son texte et peut écrire « Envoyé ». */
  tapes: string[];
  /** Écrit sur l’image de secours : le modèle ne s’est pas chargé sur ce téléphone. */
  secours: boolean;
  /** Le téléphone a dit si le modèle s’affiche. Un bot n’en sait rien. */
  vu: boolean;
  /** Temps mis pour l’envoyer : départage. */
  apresMs: number;
}

type Etape = "intro" | "ecriture" | "lecture" | "vote" | "verdict" | "podium" | "fini";

// ─── Supports ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Sans zones posées à la main : un texte en haut, un en bas. Plus courts sur un modèle étroit. */
function zonesHautBas(rapport: number): ZoneMeme[] {
  const max = rapport < 0.8 ? 45 : MEME_TEXTE_MAX;
  const base = { x: 3, l: 94, h: 31, max, encre: "clair" } as const;
  return [{ ...base, nom: "En haut", y: 3, ancre: "haut" }, { ...base, nom: "En bas", y: 66, ancre: "bas" }];
}

const MODELE_PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
const estAnime = (m: ModeleMeme): boolean => m.fichier.endsWith(".mp4");
type ImageLocale = Pick<(typeof IMAGES)[number], "id" | "alt">;
const adresseLocale = (id: string): string => `${MEME_DOSSIER_IMAGES}/${id}.webp`;

function supportLocal({ id, alt }: ImageLocale): SupportMeme {
  return { id, alt, anime: false, src: adresseLocale(id), largeur: 1200, hauteur: 800, zones: zonesHautBas(1.5), credit: null, secours: null };
}

function supportModele(m: ModeleMeme, secours: ImageLocale): SupportMeme {
  return {
    id: m.id,
    alt: m.alt,
    anime: estAnime(m),
    src: `https://i.imgflip.com/${m.fichier}`,
    largeur: m.largeur,
    hauteur: m.hauteur,
    zones: m.zones ? [...m.zones] : zonesHautBas(m.largeur / m.hauteur),
    credit: "imgflip.com",
    secours: { src: adresseLocale(secours.id), alt: secours.alt },
  };
}

/** L’image de secours d’un modèle, devenue le support d’un mème. */
function supportDeSecours(s: SupportMeme): SupportMeme {
  if (!s.secours) return s;
  return { ...supportLocal({ id: "", alt: s.secours.alt }), id: `${s.id}-secours`, src: s.secours.src };
}

export const memePasPeur: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_MEME_PAS_PEUR,
    nom: { fr: "Mème pas peur" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["saisieTexte"],
    contenuRenouvelable: true,
    etiquettes: ["créatif", "humour"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const maintenant = (): number => ctx.horloge.maintenant();

    let etape: Etape = "intro";
    /** 1 dans une vraie partie ; moins dans une phase raccourcie. */
    let echelle = 1;
    let finJeuA = 0;
    let auPlusTotA = 0;
    let minuteur: MinuteurMiniJeu | null = null;
    /** Fin de l’attente affichée (écriture ou vote), et sa durée totale. */
    let finA = 0;
    let dureeMs = 0;

    let manche: MancheMeme = { numero: 0, titre: "", format: "hasard", theme: null };
    let mancheDepuis = 0;
    /** La manche doit être finie avant cette heure, pour laisser la place de la suite. */
    let mancheAvant = 0;
    let finales = 0;
    /** Les modèles que chacun a vus dans la manche, puis celui qui suit s’il en demande un autre. */
    let tirages = new Map<IdJoueur, SupportMeme[]>();
    let prochains = new Map<IdJoueur, SupportMeme>();
    let envois = new Map<IdJoueur, Envoi>();
    let dernier: IdJoueur | null = null;
    let passages: Meme[] = [];
    let passage = 0;
    let voteDepuis = 0;
    let etirementMs = 0;
    /** Internet manquait à la manche d’avant : jusqu’à cette manche comprise, on joue avec les images du jeu. */
    let secoursJusqua = 0;
    let podium: MemeSigne[] = [];

    const memes: Meme[] = [];
    const totaux = new Map<IdJoueur, number>();
    const coeurs = new Map<IdJoueur, number>();
    const delais = new Map<IdJoueur, { somme: number; nombre: number }>();
    /** Durées constatées à cette table : combien de manches tiennent encore ? */
    const allure = { ecritureMs: 35_000, passageMs: 11_000, passages: 0 };
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE_N_A_ECRIT };

    // ─── Contenu : jamais deux fois le même modèle dans une manche ; passé à la télé, il ne revient plus de la partie ──
    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const j = ctx.alea.entier(0, i);
        [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
      }
      return copie;
    };
    const animes = melanger(MODELES.filter(estAnime));
    const fixes = melanger(MODELES.filter((m) => !estAnime(m)));
    let images = melanger(IMAGES);
    /** Images du jeu prises dans la manche : au remplissage du paquet, elles attendent la suivante. */
    let imagesPrises = new Set<string>();
    const themes = melanger(THEMES);
    const piocherImage = (): (typeof IMAGES)[number] => {
      if (images.length === 0) images = melanger(IMAGES.filter((i) => !imagesPrises.has(i.id)));
      const image = images.pop() as (typeof IMAGES)[number];
      imagesPrises.add(image.id);
      return image;
    };
    /** Prend le premier modèle du paquet qui convient. `simple` : un texte en haut, un en bas, pour un sujet imposé. */
    const prendre = (paquet: ModeleMeme[], simple: boolean): ModeleMeme | undefined => {
      const i = paquet.findIndex((m) => !simple || !m.zones);
      return i < 0 ? undefined : paquet.splice(i, 1)[0];
    };
    const piocher = (simple: boolean): SupportMeme => {
      const image = piocherImage();
      if (manche.numero <= secoursJusqua) return supportLocal(image);
      const [premier, second] = ctx.alea.suivant() < PART_ANIMES ? [animes, fixes] : [fixes, animes];
      const modele = prendre(premier, simple) ?? prendre(second, simple);
      return modele ? supportModele(modele, image) : supportLocal(image);
    };
    /** Le joueur découvre un modèle, et le suivant se prépare tant qu’il peut encore en demander. */
    const donner = (id: IdJoueur, support: SupportMeme): void => {
      const vus = [...(tirages.get(id) ?? []), support];
      tirages.set(id, vus);
      if (vus.length > MEME_RELANCES_MAX) prochains.delete(id);
      else prochains.set(id, piocher(manche.format === "theme"));
    };
    /** Fin de l’écriture : les modèles que la télé ne montrera pas retournent au fond du sac. */
    const rangerModeles = (): void => {
      const montres = new Set([...envois].map(([id, e]) => tirages.get(id)?.[e.choix]?.id));
      for (const { id } of [...[...tirages.values()].flat(), ...prochains.values()]) {
        const modele = MODELE_PAR_ID.get(id);
        if (modele && !montres.has(id)) (estAnime(modele) ? animes : fixes).push(modele);
      }
      prochains = new Map();
    };
    const exemple = ((): MemeMontre => {
      const modele = prendre(animes, true) as ModeleMeme;
      const legende = modele.legendes.find((l) => l.length === 2) ?? modele.legendes[0];
      return { support: supportModele(modele, piocherImage()), textes: [...(legende ?? [])] };
    })();

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    /** Les mèmes qui ont plu, du meilleur au moins bon ; à égalité, le premier montré. */
    const meilleurs = (nombre: number): MemeSigne[] =>
      memes
        .filter((m) => m.points > 0)
        .sort((a, b) => b.points - a.points)
        .slice(0, nombre)
        .map(({ support, textes, auteurId, points }) => ({ support, textes, auteurId, points }));
    const meilleur = (): MemeSigne | null => meilleurs(1)[0] ?? null;
    const rappelPassage = () => ({ manche, passage, passages: passages.length });
    const estDouble = (): boolean => manche.format === "finale";
    /** Le rang du mème montré au podium : le dernier de la liste est le premier de la partie. */
    const rangPodium = (): number => podium.length - passage;

    const afficherTele = (): void => {
      let vue: VueTeleMemePasPeur;
      const m = passages[passage];
      if (etape === "ecriture") {
        const mieux = meilleur();
        vue = {
          etape: "ecriture",
          manche,
          finA,
          dureeMs,
          modele: mieux ?? { ...exemple, auteurId: null, points: 0 },
          joueurs: ids.map((id) => ({ joueurId: id, pret: envois.has(id), total: totaux.get(id) ?? 0 })),
          aCharger: [...envois].flatMap(([id, e]) => {
            const s = tirages.get(id)?.[e.choix];
            return s && !e.secours ? [{ src: s.src, anime: s.anime }] : [];
          }),
        };
      } else if (m && (etape === "lecture" || etape === "vote" || etape === "verdict")) {
        const presents = ctx.presents();
        vue = {
          etape: "passage",
          mode: etape,
          ...rappelPassage(),
          meme: { support: m.support, textes: m.textes },
          suivant: passages[passage + 1]?.support ?? null,
          finA: etape === "vote" ? finA : null,
          dureeMs,
          votes: m.votes.size,
          attendus: new Set([...presents, ...m.votes.keys()]).size,
          verdict:
            etape === "verdict"
              ? { auteurId: m.auteurId, points: m.points, votes: votesComptes(m).map(([joueurId, vote]) => ({ joueurId, vote })) }
              : null,
        };
      } else if (etape === "podium") {
        const montre = podium[rangPodium() - 1];
        if (!montre) return;
        vue = { etape: "podium", rang: rangPodium(), meme: montre, suivant: podium[rangPodium() - 2]?.support ?? null };
      } else return;
      ctx.tele.afficher(vue);
    };

    const vueTelephone = (id: IdJoueur): VueTelephoneMemePasPeur | null => {
      if (etape === "ecriture") {
        const e = envois.get(id);
        const envoye = e ? { choix: e.choix, textes: e.tapes, secours: e.secours } : null;
        const supports = tirages.get(id) ?? [];
        return {
          etape: "ecriture",
          manche,
          finA,
          dureeMs,
          supports,
          relances: MEME_RELANCES_MAX + 1 - supports.length,
          prochain: prochains.get(id) ?? null,
          envoye,
          dernier: dernier === id,
        };
      }
      if (etape === "podium") return { etape: "podium", rang: rangPodium(), mien: podium[rangPodium() - 1]?.auteurId === id };
      const m = passages[passage];
      if (!m) return null;
      const base = { ...rappelPassage(), mien: m.auteurId === id };
      const vote = m.votes.get(id) ?? null;
      if (etape === "lecture") return { etape: "lecture", ...base };
      if (etape === "vote") return { etape: "vote", ...base, finA, dureeMs, textes: m.textes, alt: m.support.alt, coeur: !base.mien && !aDejaAime(id), vote };
      if (etape === "verdict") return { etape: "verdict", ...base, vote, points: m.points, gain: gainDe(m, id), total: totaux.get(id) ?? 0 };
      return null;
    };
    const afficherTelephone = (id: IdJoueur): void => {
      const vue = vueTelephone(id);
      if (vue) ctx.telephone(id).afficher(vue);
    };
    const afficherTout = (): void => {
      afficherTele();
      ids.forEach(afficherTelephone);
    };

    // ─── Temps ────────────────────────────────────────────────────────────────────────────────────────────────────
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(Math.max(1, Math.round(ms)), suite);
    };
    const borner = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
    const nombrePresents = (): number => Math.max(1, ctx.presents().size);
    /** Le temps qu’il faut garder pour une manche entière, même quand la table est lente. */
    const plancherManche = (): number => (D.ecriturePlancher + nombrePresents() * PASSAGE_PLANCHER) * echelle;

    // ─── Manches ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** La table a-t-elle encore le temps et le besoin d’une manche ordinaire avant la finale ? */
    const estFinale = (): boolean => {
      const t = maintenant();
      const finaleEstimee = allure.ecritureMs + nombrePresents() * allure.passageMs + PODIUM_MS * echelle;
      if (t + finaleEstimee >= auPlusTotA) return true;
      return finJeuA - t < 2 * plancherManche() + RESERVE_FIN_MS * echelle;
    };

    const commencerManche = (): void => {
      const numero = manche.numero + 1;
      const finale = finales > 0 || estFinale();
      const format: FormatManche = finale ? "finale" : (FORMATS[(numero - 1) % FORMATS.length] as FormatManche);
      if (finale) finales++;
      const titre = !finale ? `Manche ${numero}` : finales === 1 ? "Finale" : "Prolongations";
      const theme = format === "theme" ? (themes[Math.floor(numero / FORMATS.length) % themes.length]?.titre ?? null) : null;
      manche = { numero, titre, format, theme };
      tirages = new Map();
      prochains = new Map();
      imagesPrises = new Set();
      for (const id of ids) donner(id, piocher(format === "theme"));
      envois = new Map();
      dernier = null;
      passages = [];
      passage = 0;
      etirementMs = 0;
      mancheDepuis = maintenant();
      mancheAvant = finJeuA - RESERVE_FIN_MS * echelle - (finale ? 0 : plancherManche());
      dureeMs = borner(mancheAvant - mancheDepuis - nombrePresents() * PASSAGE_PLANCHER * echelle, D.ecriturePlancher * echelle, D.ecriture * echelle);
      finA = Math.min(finJeuA, mancheDepuis + dureeMs);
      etape = "ecriture";
      programmer(finA - mancheDepuis, finirEcriture);
      afficherTout();
    };

    /** Appelé à chaque mème, départ ou retour : la manche avance dès que plus personne n’a à écrire. */
    const verifierEcriture = (): void => {
      const manquants = [...ctx.presents()].filter((id) => !envois.has(id));
      if (manquants.length === 0) return void finirEcriture();
      const seul = manquants.length === 1 && envois.size > 0 ? (manquants[0] as IdJoueur) : null;
      const reste = finA - maintenant();
      if (seul && dernier === null && reste > D.dernier * echelle) {
        dernier = seul;
        dureeMs = D.dernier * echelle;
        finA = maintenant() + dureeMs;
        programmer(dureeMs, finirEcriture);
        afficherTelephone(seul);
      }
      afficherTele();
    };

    const finirEcriture = (): void => {
      if (etape !== "ecriture") return;
      allure.ecritureMs = (allure.ecritureMs * (manche.numero - 1) + (maintenant() - mancheDepuis)) / manche.numero;
      // Les bots ne disent rien du chargement : seuls les téléphones savent si les modèles arrivent.
      const chargements = [...envois.values()].flatMap((e) => (e.vu ? [e.secours] : []));
      if (chargements.length > 0 && chargements.every(Boolean)) secoursJusqua = manche.numero + 1;
      passages = melanger(ids.filter((id) => envois.has(id))).map((id) => {
        const e = envois.get(id) as Envoi;
        const d = delais.get(id) ?? { somme: 0, nombre: 0 };
        delais.set(id, { somme: d.somme + e.apresMs, nombre: d.nombre + 1 });
        totaux.set(id, totaux.get(id) ?? 0);
        const choisi = tirages.get(id)?.[e.choix] as SupportMeme;
        return { auteurId: id, support: e.secours ? supportDeSecours(choisi) : choisi, textes: e.textes, votes: new Map(), points: 0 };
      });
      memes.push(...passages);
      rangerModeles();
      passage = 0;
      // Personne n’a rien écrit : pas d’écran pour le dire, on repart sur un autre modèle.
      if (passages.length === 0) return suite();
      lire();
    };

    // ─── Passages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const lire = (): void => {
      etape = "lecture";
      const m = passages[passage] as Meme;
      const restants = passages.length - passage;
      // Finale trop courte : le temps manquant se répartit sur ses mèmes, une seconde de plus pour rire à chacun.
      const passageCourt = (D.lecture + D.voteMin + D.verdict) * echelle;
      const manque = estDouble() ? auPlusTotA - (maintenant() + restants * passageCourt + PODIUM_MS * echelle) : 0;
      etirementMs = borner(manque / restants, 0, D.etirement * echelle);
      programmer((D.lecture + D.lectureParCaractere * m.textes.join("").length) * echelle + etirementMs, ouvrirVote);
      afficherTout();
    };

    const ouvrirVote = (): void => {
      etape = "vote";
      voteDepuis = maintenant();
      const parPassage = (mancheAvant - voteDepuis + (PASSAGE_PLANCHER - D.votePlancher - D.verdict) * echelle) / (passages.length - passage);
      dureeMs = borner(parPassage - (PASSAGE_PLANCHER - D.votePlancher) * echelle, D.votePlancher * echelle, D.vote * echelle);
      finA = Math.min(finJeuA, voteDepuis + dureeMs);
      programmer(finA - voteDepuis, compter);
      afficherTout();
    };

    const votesComptes = (m: Meme): [IdJoueur, VoteMeme][] => [...m.votes].filter(([id]) => id !== m.auteurId);
    /** Un coup de cœur par manche et par joueur. Le mème en cours ne compte pas : on peut encore changer d’avis. */
    const aDejaAime = (id: IdJoueur): boolean => passages.some((m, i) => i !== passage && m.auteurId !== id && m.votes.get(id) === "coeur");

    const verifierVote = (): void => {
      const m = passages[passage] as Meme;
      const manquants = [...ctx.presents()].filter((id) => !m.votes.has(id));
      if (manquants.some((id) => id !== m.auteurId)) return;
      const ouvertDepuis = maintenant() - voteDepuis;
      const attente = manquants.length > 0 ? D.graceAuteur * echelle : 0;
      const reste = Math.min(finA - maintenant(), Math.max(attente, D.voteMin * echelle - ouvertDepuis));
      if (reste <= 0) return compter();
      programmer(reste, compter);
    };

    const compterPoints = (m: Meme): void => {
      const votes = votesComptes(m).map(([, vote]) => vote);
      const nombre = votes.filter((v) => v === "coeur").length;
      const avis = votes.reduce((somme, v) => somme + COMPTE[v], 0) / Math.max(1, votes.length);
      // Jamais sous 0 : un total ne descend donc jamais.
      m.points = Math.max(0, Math.round((MEME_POINTS_MAX * avis) / 10) * 10 + MEME_POINTS_COEUR * nombre) * (estDouble() ? 2 : 1);
      coeurs.set(m.auteurId, (coeurs.get(m.auteurId) ?? 0) + nombre);
      for (const id of ids) if (id === m.auteurId || gainDe(m, id) !== 0) totaux.set(id, (totaux.get(id) ?? 0) + gainDe(m, id));
    };
    /** Les points du mème pour son auteur, la moitié pour qui lui a donné son coup de cœur. */
    const gainDe = (m: Meme, id: IdJoueur): number => (id === m.auteurId ? m.points : m.votes.get(id) === "coeur" ? m.points / 2 : 0);

    const compter = (): void => {
      if (etape !== "vote") return;
      const m = passages[passage] as Meme;
      compterPoints(m);
      etape = "verdict";
      const duree = D.verdict * echelle;
      const passageMs = maintenant() + duree - (voteDepuis - D.lecture * echelle);
      allure.passageMs = (allure.passageMs * allure.passages + passageMs) / (allure.passages + 1);
      allure.passages++;
      programmer(duree, () => {
        passage++;
        if (passage < passages.length) lire();
        else suite();
      });
      afficherTout();
    };

    const suite = (): void => {
      if (finales === 0 || maintenant() + PODIUM_MS * echelle < auPlusTotA) return commencerManche();
      podium = meilleurs(MEMES_AU_PODIUM);
      passage = 0;
      monterAuPodium();
    };

    const monterAuPodium = (): void => {
      if (rangPodium() < 1) return finir();
      etape = "podium";
      programmer((rangPodium() === 1 ? D.premier : D.podium) * echelle, () => {
        passage++;
        monterAuPodium();
      });
      afficherTout();
    };

    const finir = (): void => {
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    const verifierPresence = (): void => {
      if (etape === "intro" || etape === "fini") return;
      if (ctx.presents().size === 0) return finir();
      if (etape === "ecriture") verifierEcriture();
      else if (etape === "vote") {
        verifierVote();
        if (etape === "vote") afficherTele();
      }
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const recevoirMeme = (joueur: IdJoueur, message: { choix: number; textes: string[]; secours?: boolean }): string | undefined => {
      if (etape !== "ecriture") return TROP_TARD;
      const propose = tirages.get(joueur)?.[message.choix];
      if (!propose) return "Ce modèle n’existe pas.";
      const secours = message.secours === true && propose.secours !== null;
      const { zones } = secours ? supportDeSecours(propose) : propose;
      if (message.textes.length > zones.length) return "Ce modèle a moins de textes.";
      const long = message.textes.findIndex((t, i) => t.length > (zones[i] as ZoneMeme).max);
      if (long >= 0) return `${(zones[long] as ZoneMeme).max} caractères au plus.`;
      const textes = zones.map((_, i) => nettoyerLegende(message.textes[i] ?? "") ?? "");
      if (textes.every((t) => t === "")) return TEXTE_VIDE;
      const tapes = zones.map((_, i) => message.textes[i] ?? "");
      const avant = envois.get(joueur);
      if (avant && avant.choix === message.choix && avant.secours === secours && avant.textes.every((t, i) => t === textes[i])) {
        avant.tapes = tapes;
        return void afficherTelephone(joueur);
      }
      envois.set(joueur, { choix: message.choix, textes, tapes, secours, vu: message.secours !== undefined, apresMs: maintenant() - mancheDepuis });
      afficherTelephone(joueur);
      verifierEcriture();
      return undefined;
    };

    const recevoirRelance = (joueur: IdJoueur, relance: number): string | undefined => {
      if (etape !== "ecriture") return TROP_TARD;
      // Un double appui envoie deux fois la même relance : elle ne compte qu’une fois.
      if (relance < (tirages.get(joueur)?.length ?? 0)) return undefined;
      const support = prochains.get(joueur);
      if (!support) return PLUS_DE_RELANCE;
      donner(joueur, support);
      afficherTelephone(joueur);
      return undefined;
    };

    const recevoirVote = (joueur: IdJoueur, message: { passage: number; vote: VoteMeme }): string | undefined => {
      if (message.passage !== passage || (etape !== "vote" && etape !== "lecture")) return TROP_TARD;
      if (etape === "lecture") return VOTE_FERME;
      const m = passages[passage] as Meme;
      if (message.vote === "coeur" && m.auteurId === joueur) return "Pas de coup de cœur pour toi-même.";
      if (message.vote === "coeur" && aDejaAime(joueur)) return DEJA_AIME;
      if (m.votes.get(joueur) === message.vote) return undefined;
      const premier = !m.votes.has(joueur);
      m.votes.set(joueur, message.vote);
      afficherTelephone(joueur);
      if (premier) afficherTele();
      verifierVote();
      return undefined;
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueTele: VueTeleMemePasPeur = { etape: "intro", regle, exemple };
        ctx.tele.afficher(vueTele);
        const vue: VueTelephoneMemePasPeur = { etape: "intro", regle };
        for (const id of ids) ctx.telephone(id).afficher(vue);
      },

      demarrerJeu() {
        const debut = maintenant();
        finJeuA = ctx.finJeuA() ?? debut + DUREE_JEU_S * 1000;
        auPlusTotA = ctx.finAuPlusTotA() ?? debut;
        echelle = Math.min(1, (finJeuA - debut) / (DUREE_JEU_S * 1000));
        allure.ecritureMs *= echelle;
        allure.passageMs *= echelle;
        if (ctx.presents().size === 0) return finir();
        commencerManche();
      },

      recevoir(joueur, message) {
        if (etape === "intro" || etape === "fini" || etape === "podium") return TROP_TARD;
        if (!ids.includes(joueur)) return undefined;
        const recu = message as Partial<Record<"manche" | "choix" | "textes" | "secours" | "relance" | "passage" | "vote", unknown>> | null;
        if (typeof recu !== "object" || recu === null) return "Message invalide.";
        if (recu.manche !== manche.numero) return TROP_TARD;
        if (Array.isArray(recu.textes) && recu.textes.every((t) => typeof t === "string") && typeof recu.choix === "number") {
          return recevoirMeme(joueur, { choix: recu.choix, textes: recu.textes as string[], ...(typeof recu.secours === "boolean" ? { secours: recu.secours } : {}) });
        }
        if (typeof recu.relance === "number") return recevoirRelance(joueur, recu.relance);
        if (typeof recu.passage === "number" && VOTES_MEME.some((v) => v.vote === recu.vote)) {
          return recevoirVote(joueur, { passage: recu.passage, vote: recu.vote as VoteMeme });
        }
        return "Message invalide.";
      },

      joueurDeconnecte: verifierPresence,

      joueurReconnecte(joueur) {
        if (etape === "intro" || etape === "fini") return;
        afficherTelephone(joueur);
        afficherTele();
      },

      terminer(): ResultatMiniJeu {
        // Fin imposée au milieu d’un vote : les votes déjà donnés comptent.
        if (etape === "vote") compterPoints(passages[passage] as Meme);
        etape = "fini";
        minuteur?.annuler();
        // Sans aucun mème ni coup de cœur payant, un joueur est absent de `totaux` : derrière tous ceux qui ont essayé.
        const delaiMoyen = (id: IdJoueur): number => {
          const d = delais.get(id);
          return d ? d.somme / d.nombre : Number.POSITIVE_INFINITY;
        };
        classement = ctx.classer(totaux, (a, b) => (coeurs.get(b) ?? 0) - (coeurs.get(a) ?? 0) || delaiMoyen(a) - delaiMoyen(b));
        issue = issueDuClassement(totaux, ids.length, { regle: DEPARTAGE, personne: PERSONNE_N_A_ECRIT }, Number.NEGATIVE_INFINITY);
        const mieux = meilleur();
        const pseudo = ctx.joueurs.find((j) => j.id === mieux?.auteurId)?.pseudo;
        return {
          classement,
          stats: Object.fromEntries(ids.map((id) => [id, { points: totaux.get(id) ?? 0, coupsDeCoeur: coeurs.get(id) ?? 0 }])),
          faitsMarquants: mieux ? [`Le meilleur mème est signé ${pseudo}\u00a0: «\u00a0${mieux.textes.filter((t) => t !== "").join(" / ")}\u00a0»`] : [],
        };
      },

      demarrerResultats() {
        const nombre = (id: IdJoueur): number => memes.filter((m) => m.auteurId === id).length;
        const lignes = classement.map((joueurId) => ({ joueurId, score: totaux.get(joueurId) ?? 0, memes: nombre(joueurId), coeurs: coeurs.get(joueurId) ?? 0 }));
        const vueTele: VueTeleMemePasPeur = { etape: "resultats", meilleur: meilleur(), classement: lignes, issue };
        ctx.tele.afficher(vueTele);
        lignes.forEach(({ joueurId, score, memes: ecrits }, i) => {
          const vue: VueTelephoneMemePasPeur = { etape: "resultats", rang: i + 1, score, memes: ecrits, issue };
          ctx.telephone(joueurId).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
      },
    };
  },

  messages: S.ou(
    S.objet({ manche: S.entier(1, 99), choix: S.entier(0, MEME_RELANCES_MAX), textes: S.tableau(S.chaine(MEME_TEXTE_MAX), MEME_ZONES_MAX), secours: S.booleen() }, { facultatifs: ["secours"] }),
    S.objet({ manche: S.entier(1, 99), relance: S.entier(1, 99) }),
    S.objet({ manche: S.entier(1, 99), passage: S.entier(0, 7), vote: S.enum(...VOTES_MEME.map((v) => v.vote)) }),
  ),

  bot: botMemePasPeur satisfies BotMiniJeu<VueTelephoneMemePasPeur, MessageMemePasPeur>,
};
