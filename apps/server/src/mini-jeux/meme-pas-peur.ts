// Mini-jeu « Mème pas peur » : chacun pose un texte sur un mème animé, la télé les montre un par un, et la table vote.
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
//
// Deux manches. Une manche = un mème par joueur, un passage par mème (on le lit ensemble, on vote, les votes s’affichent),
// puis tous les mèmes côte à côte : chacun donne un coup de cœur, jamais au sien. Les auteurs ne se dévoilent qu’après.
// L’auteur vote aussi sur le sien, sans effet : rien ne le trahit avant.
// Points d’un mème : 100 par « Drôle », 50 par « Bof », 200 par coup de cœur.
// Rien ne presse : 2 minutes pour écrire, 1 minute par vote et pour le coup de cœur ; chaque étape s’arrête dès que tout le
// monde a fini. Un texte tapé sans être validé est gardé, et joué si le temps s’arrête.
// Modèles : meme-pas-peur-modeles.ts. Images de secours et réserve des bots : meme-pas-peur-contenu.ts.
import {
  ID_MEME_PAS_PEUR,
  MEME_DOSSIER_IMAGES,
  MEME_POINTS_COEUR,
  MEME_RELANCES_MAX,
  MEME_TEXTE_MAX,
  MEME_ZONES_MAX,
  VOTES_MEME,
  JOUEURS_MAX,
  type DonneesMeme,
  type IssueMiniJeu,
  type MancheMeme,
  type MemeMontre,
  type MemeSigne,
  type MessageMemePasPeur,
  type Souvenir,
  type SupportMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
  type ZoneMeme,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { derniereManche } from "./manches.js";
import { botMemePasPeur } from "./meme-pas-peur-bot.js";
import { IMAGES, THEMES } from "./meme-pas-peur-contenu.js";
import { MODELES, type ModeleMeme } from "./meme-pas-peur-modeles.js";
import { nettoyerLegende } from "./meme-pas-peur-texte.js";
import { S } from "./schema.js";
import { DUREE_JEU_MAX_S } from "./verification.js";

const REGLE = "Chacun son mème\u00a0: pose un texte drôle, vote à l’aveugle, puis donne ton coup de cœur.";
const RAPPEL = "Pose sur ton mème le texte qui fera rire toute la table.";
const DEPARTAGE = "À égalité\u00a0: le plus de coups de cœur reçus, puis le plus rapide à écrire.";
const PERSONNE_N_A_ECRIT = "Personne n’a fait de mème\u00a0: rangs tirés au sort.";
const TEXTE_VIDE = "Écris quelque chose avant d’envoyer.";
const TROP_TARD = "Trop tard, la partie a avancé.";
const VOTE_FERME = "Regarde la télé\u00a0: le vote ouvre juste après.";
const PLUS_DE_RELANCE = "Tu as déjà utilisé tes cinq relances.";
const PAS_LE_SIEN = "Pas de coup de cœur pour toi-même.";

const MANCHES = 2;

/** Durées en ms. */
const D = {
  ecriture: 120_000,
  /** Le mème seul à l’écran, plus long pour un long texte : on lit à voix haute, puis le vote ouvre. */
  lecture: 4_500,
  /** Un mème reste au moins ce temps à l’écran, votes compris : la table a le droit de rire. */
  affichage: 8_000,
  parCaractere: 20,
  vote: 60_000,
  verdict: 3_200,
  coeur: 60_000,
  coeurMin: 6_000,
  /** Tout le monde a répondu : encore ce temps pour changer d’avis. */
  repentir: 1_500,
  auteurs: 8_000,
  /** Le jeu finit de lui-même, un peu avant le garde-fou du moteur. */
  marge: 2_000,
} as const;
/** À huit et plus, une table qui prend toujours tout son temps dépasserait le garde-fou : les étapes ne descendent jamais sous ces durées. */
const PLANCHER = { ecriture: 90_000, coeur: 30_000 } as const;
/** Pour un vote : à neuf et à dix, il y a plus de mèmes à voir dans le même temps. */
const plancherVote = (joueurs: number): number => (joueurs <= 8 ? 28_000 : joueurs === 9 ? 25_000 : 21_000);
/** Deux textes au plus long : la plus longue des lectures. */
const LECTURE_MAX_MS = D.lecture + 2 * MEME_TEXTE_MAX * D.parCaractere;
/** L’entraînement tient en 90 s : une image, un seul vote. */
const ESSAI = { ecriture: 45_000, vote: 20_000 } as const;

const POINTS = Object.fromEntries(VOTES_MEME.map((v) => [v.vote, v.points])) as Record<VoteMeme, number>;
/** Part des modèles animés dans les tirages. */
const PART_ANIMES = 0.72;
/** Un souvenir s’affiche sous une légende courte. */
const TITRE_MAX = 80;

interface Meme extends MemeMontre {
  auteurId: IdJoueur;
  votes: Map<IdJoueur, VoteMeme>;
  coeurs: number;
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

type Etape = "intro" | "ecriture" | "lecture" | "vote" | "verdict" | "coeur" | "auteurs" | "fini";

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
    joueursMax: 10,
    manches: MANCHES,
    dureeJeuSecondes: DUREE_JEU_MAX_S,
    dureeMaxSecondes: DUREE_JEU_MAX_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["saisieTexte"],
    contenuRenouvelable: true,
    etiquettes: ["créatif", "humour"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const maintenant = (): number => ctx.horloge.maintenant();
    const essai = ctx.entrainement;

    let etape: Etape = "intro";
    let finJeuA = 0;
    let minuteur: MinuteurMiniJeu | null = null;
    /** Début de l’étape, fin de l’attente affichée (écriture, vote ou coup de cœur), et sa durée totale. */
    let depuis = 0;
    let finA = 0;
    let dureeMs = 0;

    let manche: MancheMeme = { numero: 0, manches: ctx.manches, titre: "", essai, format: "hasard", theme: null };
    /** Les modèles que chacun a vus dans la manche, puis celui qui suit s’il en demande un autre. */
    let tirages = new Map<IdJoueur, SupportMeme[]>();
    let prochains = new Map<IdJoueur, SupportMeme>();
    let envois = new Map<IdJoueur, Envoi>();
    /** Tapé, pas encore validé. */
    let brouillons = new Map<IdJoueur, Envoi>();
    let passages: Meme[] = [];
    let passage = 0;
    /** Coup de cœur de la manche : le rang d’un mème de `passages`. */
    let choisis = new Map<IdJoueur, number>();
    /** Internet manquait à la manche d’avant : jusqu’à cette manche comprise, on joue avec les images du jeu. */
    let secoursJusqua = 0;

    const memes: Meme[] = [];
    const totaux = new Map<IdJoueur, number>();
    const coeurs = new Map<IdJoueur, number>();
    const delais = new Map<IdJoueur, { somme: number; nombre: number }>();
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
      if (essai || vus.length > MEME_RELANCES_MAX) prochains.delete(id);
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
    const montrer = ({ support, textes }: Meme): MemeMontre => ({ support, textes });
    const signer = ({ support, textes, auteurId, coeurs: recus, points }: Meme): MemeSigne => ({ support, textes, auteurId, coeurs: recus, points });
    /** Le mème qui a rapporté le plus ; à égalité, le premier montré. */
    const meilleur = (): MemeSigne | null => {
      const [premier] = memes.filter((m) => m.points > 0).sort((a, b) => b.points - a.points || b.coeurs - a.coeurs);
      return premier ? signer(premier) : null;
    };
    const rappelPassage = () => ({ manche, passage, passages: passages.length });
    const nombreAttendus = (repondu: Iterable<IdJoueur>): number => new Set([...ctx.presents(), ...repondu]).size;

    const vueTele = (): VueTeleMemePasPeur | null => {
      const m = passages[passage];
      switch (etape) {
        case "ecriture":
          return {
            etape,
            manche,
            finA,
            dureeMs,
            modele: meilleur() ?? { ...exemple, auteurId: null, points: 0 },
            joueurs: ids.map((id) => ({ joueurId: id, pret: envois.has(id), total: totaux.get(id) ?? 0 })),
            attendus: nombreAttendus(envois.keys()),
            aCharger: [...envois].flatMap(([id, e]) => {
              const s = tirages.get(id)?.[e.choix];
              return s && !e.secours ? [{ src: s.src, anime: s.anime }] : [];
            }),
          };
        case "lecture":
        case "vote":
        case "verdict":
          if (!m) return null;
          return {
            etape: "passage",
            mode: etape,
            ...rappelPassage(),
            meme: montrer(m),
            suivant: passages[passage + 1]?.support ?? null,
            finA: etape === "vote" ? finA : null,
            dureeMs,
            votes: m.votes.size,
            attendus: nombreAttendus(m.votes.keys()),
            verdict: etape === "verdict" ? { votes: compterVotes(m), points: m.points } : null,
          };
        case "coeur":
          return { etape, manche, finA, dureeMs, memes: passages.map(montrer), votes: choisis.size, attendus: nombreAttendus(choisis.keys()) };
        case "auteurs":
          return { etape, manche, memes: passages.map(signer) };
        default:
          return null;
      }
    };
    const afficherTele = (): void => {
      const vue = vueTele();
      if (vue) ctx.tele.afficher(vue);
    };

    const vueTelephone = (id: IdJoueur): VueTelephoneMemePasPeur | null => {
      const m = passages[passage];
      switch (etape) {
        case "ecriture": {
          const e = envois.get(id);
          const b = brouillons.get(id);
          const supports = tirages.get(id) ?? [];
          return {
            etape,
            manche,
            finA,
            dureeMs,
            supports,
            relances: essai ? 0 : MEME_RELANCES_MAX + 1 - supports.length,
            prochain: prochains.get(id) ?? null,
            envoye: e ? { choix: e.choix, textes: e.tapes, secours: e.secours } : null,
            brouillon: b ? { choix: b.choix, textes: b.tapes } : null,
          };
        }
        case "coeur":
          return { etape, manche, finA, dureeMs, memes: passages.map((x) => ({ ...montrer(x), mien: x.auteurId === id })), choix: choisis.get(id) ?? null };
        case "auteurs": {
          const sien = passages.find((x) => x.auteurId === id);
          return { etape, manche, mien: sien ? { coeurs: sien.coeurs, points: sien.points } : null, total: totaux.get(id) ?? 0 };
        }
        case "lecture":
        case "vote":
        case "verdict": {
          if (!m) return null;
          const base = { ...rappelPassage(), mien: m.auteurId === id };
          const vote = m.votes.get(id) ?? null;
          if (etape === "lecture") return { etape, ...base };
          if (etape === "vote") return { etape, ...base, finA, dureeMs, textes: m.textes, alt: m.support.alt, vote };
          return { etape, ...base, vote, points: m.points };
        }
        default:
          return null;
      }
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
    /** Ce que prennent encore, au plus court, `nombre` passages, puis le coup de cœur et les auteurs. */
    const plancherFin = (nombre: number): number => nombre * (LECTURE_MAX_MS + plancherVote(ids.length) + D.verdict) + PLANCHER.coeur + D.auteurs;
    /** …et les manches d’après. */
    const plancherSuite = (): number => (ctx.manches - manche.numero) * (PLANCHER.ecriture + plancherFin(Math.max(1, ctx.presents().size)));
    /** Ouvre une attente : `max` si le garde-fou le permet, sinon ce qui reste, en gardant `apres` pour la suite. */
    const attendre = (max: number, plancher: number, apres: number, suite: () => void): void => {
      depuis = maintenant();
      dureeMs = Math.max(0, Math.min(finJeuA - depuis, max, Math.max(plancher, finJeuA - D.marge - depuis - apres)));
      finA = depuis + dureeMs;
      programmer(dureeMs, suite);
    };
    /** Tout le monde a répondu : on ferme, mais jamais avant `min`, et avec le temps de changer d’avis. */
    const fermerBientot = (min: number, suite: () => void): void => {
      programmer(Math.min(finA - maintenant(), Math.max(D.repentir, depuis + min - maintenant())), suite);
    };

    // ─── Écriture ─────────────────────────────────────────────────────────────────────────────────────────────────
    const commencerManche = (): void => {
      const numero = manche.numero + 1;
      const theme = numero % 2 === 0 ? (themes[(numero / 2 - 1) % themes.length]?.titre ?? null) : null;
      manche = { ...manche, numero, titre: essai ? "Essai" : `Manche ${numero}`, format: theme ? "theme" : "hasard", theme };
      tirages = new Map();
      prochains = new Map();
      imagesPrises = new Set();
      for (const id of ids) donner(id, piocher(manche.format === "theme"));
      envois = new Map();
      brouillons = new Map();
      choisis = new Map();
      passages = [];
      passage = 0;
      etape = "ecriture";
      if (essai) attendre(ESSAI.ecriture, 0, 0, finirEcriture);
      else attendre(D.ecriture, PLANCHER.ecriture, plancherFin(Math.max(1, ctx.presents().size)) + plancherSuite(), finirEcriture);
      afficherTout();
    };

    /** Appelé à chaque mème, départ ou retour : la manche avance dès que plus personne n’a à écrire. */
    const verifierEcriture = (): void => {
      if ([...ctx.presents()].every((id) => envois.has(id))) finirEcriture();
      else afficherTele();
    };

    const finirEcriture = (): void => {
      if (etape !== "ecriture") return;
      // Le temps s’arrête, ou un joueur est parti en route : ce qui était tapé vaut un envoi.
      for (const [id, b] of brouillons) if (!envois.has(id)) envois.set(id, b);
      // Les bots ne disent rien du chargement : seuls les téléphones savent si les modèles arrivent.
      const chargements = [...envois.values()].flatMap((e) => (e.vu ? [e.secours] : []));
      if (chargements.length > 0 && chargements.every(Boolean)) secoursJusqua = manche.numero + 1;
      const auteurs = melanger(ids.filter((id) => envois.has(id)));
      // Un seul vote à l’entraînement : le geste suffit.
      passages = (essai ? auteurs.slice(0, 1) : auteurs).map((id) => {
        const e = envois.get(id) as Envoi;
        const d = delais.get(id) ?? { somme: 0, nombre: 0 };
        delais.set(id, { somme: d.somme + e.apresMs, nombre: d.nombre + 1 });
        totaux.set(id, totaux.get(id) ?? 0);
        const choisi = tirages.get(id)?.[e.choix] as SupportMeme;
        return { auteurId: id, support: e.secours ? supportDeSecours(choisi) : choisi, textes: e.textes, votes: new Map(), coeurs: 0, points: 0 };
      });
      memes.push(...passages);
      rangerModeles();
      passage = 0;
      // Personne n’a rien écrit : pas d’écran pour le dire, on repart sur un autre modèle.
      if (passages.length === 0) return suite();
      lire();
    };

    // ─── Passages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const longueur = (): number => (passages[passage]?.textes.join("").length ?? 0) * D.parCaractere;

    const lire = (): void => {
      etape = "lecture";
      finA = maintenant();
      programmer(D.lecture + longueur(), ouvrirVote);
      afficherTout();
    };

    const ouvrirVote = (): void => {
      etape = "vote";
      if (essai) attendre(ESSAI.vote, 0, 0, compter);
      else attendre(D.vote, plancherVote(ids.length), D.verdict + plancherFin(passages.length - passage - 1) + plancherSuite(), compter);
      afficherTout();
    };

    /** Le vote de l’auteur ne compte pas. */
    const votesComptes = (m: Meme): VoteMeme[] => [...m.votes].flatMap(([id, vote]) => (id === m.auteurId ? [] : [vote]));
    const compterVotes = (m: Meme): Record<VoteMeme, number> => {
      const nombres: Record<VoteMeme, number> = { pour: 0, bof: 0, contre: 0 };
      for (const vote of votesComptes(m)) nombres[vote]++;
      return nombres;
    };
    const gagner = (m: Meme, points: number): void => {
      m.points += points;
      totaux.set(m.auteurId, (totaux.get(m.auteurId) ?? 0) + points);
    };

    const verifierVote = (): void => {
      const m = passages[passage] as Meme;
      if ([...ctx.presents()].every((id) => m.votes.has(id))) fermerBientot(D.affichage - D.lecture, compter);
    };

    const compterPassage = (): void => {
      const m = passages[passage] as Meme;
      gagner(m, votesComptes(m).reduce((somme, vote) => somme + POINTS[vote], 0));
    };

    const compter = (): void => {
      if (etape !== "vote") return;
      compterPassage();
      etape = "verdict";
      programmer(D.verdict, () => {
        passage++;
        if (passage < passages.length) lire();
        else if (essai) finir();
        else demanderCoeur();
      });
      afficherTout();
    };

    // ─── Coup de cœur ─────────────────────────────────────────────────────────────────────────────────────────────
    const demanderCoeur = (): void => {
      // Un seul mème dans la manche : rien à préférer.
      if (passages.length < 2) return devoiler();
      etape = "coeur";
      attendre(D.coeur, PLANCHER.coeur, D.auteurs + plancherSuite(), finirCoeur);
      afficherTout();
    };

    const verifierCoeur = (): void => {
      if ([...ctx.presents()].every((id) => choisis.has(id))) fermerBientot(D.coeurMin, finirCoeur);
    };

    const compterCoeurs = (): void => {
      for (const rang of choisis.values()) {
        const m = passages[rang] as Meme;
        m.coeurs++;
        coeurs.set(m.auteurId, (coeurs.get(m.auteurId) ?? 0) + 1);
        gagner(m, MEME_POINTS_COEUR);
      }
    };

    const finirCoeur = (): void => {
      if (etape !== "coeur") return;
      compterCoeurs();
      devoiler();
    };

    const devoiler = (): void => {
      etape = "auteurs";
      programmer(D.auteurs, suite);
      afficherTout();
    };

    const suite = (): void => {
      if (derniereManche(ctx, manche.numero) || ctx.presents().size === 0) finir();
      else commencerManche();
    };

    const finir = (): void => {
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    const verifierPresence = (): void => {
      if (etape === "intro" || etape === "fini") return;
      if (ctx.presents().size === 0) return finir();
      if (etape === "ecriture") return verifierEcriture();
      if (etape === "vote") verifierVote();
      if (etape === "coeur") verifierCoeur();
      afficherTele();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const recevoirMeme = (joueur: IdJoueur, message: { choix: number; textes: string[]; secours?: boolean; brouillon: boolean }): string | undefined => {
      if (etape !== "ecriture") return TROP_TARD;
      const propose = tirages.get(joueur)?.[message.choix];
      if (!propose) return "Ce modèle n’existe pas.";
      const secours = message.secours === true && propose.secours !== null;
      const { zones } = secours ? supportDeSecours(propose) : propose;
      if (message.textes.length > zones.length) return "Ce modèle a moins de textes.";
      const long = message.textes.findIndex((t, i) => t.length > (zones[i] as ZoneMeme).max);
      if (long >= 0) return `${(zones[long] as ZoneMeme).max} caractères au plus.`;
      const textes = zones.map((_, i) => nettoyerLegende(message.textes[i] ?? "") ?? "");
      const vide = textes.every((t) => t === "");
      const envoi: Envoi = { choix: message.choix, textes, tapes: zones.map((_, i) => message.textes[i] ?? ""), secours, vu: message.secours !== undefined, apresMs: maintenant() - depuis };
      if (message.brouillon) {
        if (vide) brouillons.delete(joueur);
        else brouillons.set(joueur, envoi);
        return void afficherTelephone(joueur);
      }
      if (vide) return TEXTE_VIDE;
      brouillons.delete(joueur);
      const avant = envois.get(joueur);
      const pareil = avant && avant.choix === envoi.choix && avant.secours === secours && avant.textes.every((t, i) => t === textes[i]);
      envois.set(joueur, pareil ? { ...envoi, apresMs: avant.apresMs } : envoi);
      afficherTelephone(joueur);
      if (!pareil) verifierEcriture();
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
      if (m.votes.get(joueur) === message.vote) return undefined;
      const premier = !m.votes.has(joueur);
      m.votes.set(joueur, message.vote);
      afficherTelephone(joueur);
      if (premier) afficherTele();
      verifierVote();
      return undefined;
    };

    const recevoirCoeur = (joueur: IdJoueur, rang: number): string | undefined => {
      if (etape !== "coeur") return TROP_TARD;
      const m = passages[rang];
      if (!m) return "Ce mème n’existe pas.";
      if (m.auteurId === joueur) return PAS_LE_SIEN;
      if (choisis.get(joueur) === rang) return undefined;
      const premier = !choisis.has(joueur);
      choisis.set(joueur, rang);
      afficherTelephone(joueur);
      if (premier) afficherTele();
      verifierCoeur();
      return undefined;
    };

    const souvenirDe = (m: Meme): Souvenir => {
      const auteur = ctx.joueurs.find((j) => j.id === m.auteurId);
      const legende = m.textes.filter((t) => t !== "").join(" / ");
      const donnees: DonneesMeme = montrer(m);
      return {
        genre: "meme",
        titre: legende.length > TITRE_MAX ? `${legende.slice(0, TITRE_MAX - 1).trimEnd()}…` : legende,
        auteur: { pseudo: auteur?.pseudo ?? "", couleur: (auteur?.couleur ?? "") as Souvenir["auteur"]["couleur"] },
        coeurs: m.coeurs,
        donnees,
      };
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueIntro: VueTeleMemePasPeur = { etape: "intro", regle, exemple };
        ctx.tele.afficher(vueIntro);
        const vue: VueTelephoneMemePasPeur = { etape: "intro", regle };
        for (const id of ids) ctx.telephone(id).afficher(vue);
      },

      demarrerJeu() {
        finJeuA = ctx.finJeuA() ?? maintenant() + DUREE_JEU_MAX_S * 1000;
        if (ctx.presents().size === 0) return finir();
        commencerManche();
      },

      recevoir(joueur, message) {
        if (etape === "intro" || etape === "fini" || etape === "auteurs") return TROP_TARD;
        if (!ids.includes(joueur)) return undefined;
        const recu = message as Partial<Record<"manche" | "choix" | "textes" | "secours" | "brouillon" | "relance" | "passage" | "vote" | "coeur", unknown>> | null;
        if (typeof recu !== "object" || recu === null) return "Message invalide.";
        if (recu.manche !== manche.numero) return TROP_TARD;
        if (Array.isArray(recu.textes) && recu.textes.every((t) => typeof t === "string") && typeof recu.choix === "number") {
          return recevoirMeme(joueur, {
            choix: recu.choix,
            textes: recu.textes as string[],
            brouillon: recu.brouillon === true,
            ...(typeof recu.secours === "boolean" ? { secours: recu.secours } : {}),
          });
        }
        if (typeof recu.relance === "number") return recevoirRelance(joueur, recu.relance);
        if (typeof recu.coeur === "number") return recevoirCoeur(joueur, recu.coeur);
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
        // Fin imposée au milieu d’un vote : les votes et les cœurs déjà donnés comptent.
        if (etape === "vote") compterPassage();
        if (etape === "coeur") compterCoeurs();
        etape = "fini";
        minuteur?.annuler();
        // Sans aucun mème, un joueur est absent de `totaux` : derrière tous ceux qui ont essayé.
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
          souvenirs: memes.map(souvenirDe),
        };
      },

      demarrerResultats() {
        const nombre = (id: IdJoueur): number => memes.filter((m) => m.auteurId === id).length;
        const lignes = classement.map((joueurId) => ({ joueurId, score: totaux.get(joueurId) ?? 0, memes: nombre(joueurId), coeurs: coeurs.get(joueurId) ?? 0 }));
        const vueFin: VueTeleMemePasPeur = { etape: "resultats", meilleur: meilleur(), classement: lignes, issue };
        ctx.tele.afficher(vueFin);
        lignes.forEach(({ joueurId, ...reste }, i) => {
          const vue: VueTelephoneMemePasPeur = { etape: "resultats", rang: i + 1, ...reste, issue };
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
    S.objet(
      { manche: S.entier(1, 99), choix: S.entier(0, MEME_RELANCES_MAX), textes: S.tableau(S.chaine(MEME_TEXTE_MAX), MEME_ZONES_MAX), secours: S.booleen(), brouillon: S.enum(true) },
      { facultatifs: ["secours", "brouillon"] },
    ),
    S.objet({ manche: S.entier(1, 99), relance: S.entier(1, 99) }),
    S.objet({ manche: S.entier(1, 99), passage: S.entier(0, JOUEURS_MAX - 1), vote: S.enum(...VOTES_MEME.map((v) => v.vote)) }),
    S.objet({ manche: S.entier(1, 99), coeur: S.entier(0, JOUEURS_MAX - 1) }),
  ),

  bot: botMemePasPeur satisfies BotMiniJeu<VueTelephoneMemePasPeur, MessageMemePasPeur>,
};
