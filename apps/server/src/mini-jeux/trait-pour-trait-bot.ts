// Les bots de « Trait pour trait ». Dessinateur : il choisit un mot qu’il sait dessiner et le trace à la vitesse d’un doigt.
// Les autres : ils ne voient que leur téléphone (thème, cases, lettres tombées), proposent des mots qui collent, et
// trouvent d’autant plus souvent que des lettres sont tombées.
import { encoderPoints, TRAIT_POINTS_PAR_MESSAGE, type CaseMot, type MessageTrait, type VueTelephoneTrait } from "@blink/shared";
import type { AleaMiniJeu, BotMiniJeu, EtapeBot } from "./contrat.js";
import { DESSINS, POINT_D_INTERROGATION, tracer } from "./trait-pour-trait-dessins.js";
import { MOTS, type MotTrait } from "./trait-pour-trait-mots.js";
import { lettresAuPlus, partDeLaLettre } from "./trait-pour-trait-tirage.js";

type Vue<E extends VueTelephoneTrait["etape"]> = Extract<VueTelephoneTrait, { etape: E }>;
type Etapes = EtapeBot<MessageTrait>[];

/** Le pilote coupe un bot à 50 messages par question. */
const PORTIONS_MAX = 46;
/** Vitesse d’un doigt, en unités de la feuille par seconde. */
const VITESSE = 360;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const tombees = (cases: readonly CaseMot[]): number => cases.filter((c) => !c.separateur && c.lettre !== null).length;

/** Le tracé d’un mot. `depart` : le moment (ms) où le mot est connu ; `dernier` : le plus grand numéro de trait déjà pris. */
function dessiner(tour: number, mot: string, depart: number, dernier: number, niveau: number, alea: AleaMiniJeu): Etapes {
  const traits = tracer(DESSINS[mot] ?? POINT_D_INTERROGATION, alea);
  const vitesse = VITESSE * (0.85 + 0.5 * niveau) * (0.9 + 0.2 * alea.suivant());
  const total = traits.reduce((s, t) => s + (t.longueur / vitesse) * 1000, 0);
  const pas = Math.max(230, total / Math.max(1, PORTIONS_MAX - traits.length));
  const etapes: Etapes = [];
  let id = dernier;
  let t = depart + 1_150 + alea.suivant() * 1_100;
  for (const { couleur, taille, points, longueur } of traits) {
    id++;
    const dureeMs = Math.max(120, (longueur / vitesse) * 1000);
    const n = points.length / 2;
    const portions = Math.min(n, Math.max(Math.ceil(n / TRAIT_POINTS_PAR_MESSAGE), Math.round(dureeMs / pas), 1));
    for (let k = 0; k < portions; k++) {
      const [de, a] = [Math.round((k * n) / portions), Math.round(((k + 1) * n) / portions)];
      t += dureeMs / portions;
      etapes.push({ apresMs: Math.round(t), message: { tour, trait: { id, couleur, taille, points: encoderPoints(points.slice(2 * de, 2 * a)), depuis: de } } });
    }
    // Le doigt se lève et va plus loin.
    t += 170 + alea.suivant() * 260;
  }
  return etapes;
}

/** Les mots du thème qui ont ce nombre de cases et ces lettres : ce qu’un joueur essaie de tête. */
function possibles({ theme, cases }: Vue<"devine">, reponse: string | undefined): MotTrait[] {
  const colle = ({ mot }: MotTrait): boolean =>
    mot.length === cases.length && cases.every((c, i) => (c.separateur ? mot[i] === c.lettre : /[A-Z]/.test(mot[i] as string) && (c.lettre === null || mot[i] === c.lettre)));
  return MOTS.filter((m) => m.theme === theme && m.formes[0] !== reponse && colle(m));
}

/** Une faute de frappe : une lettre oubliée, ou une autre à sa place. */
function fauteDeFrappe(mot: string, alea: AleaMiniJeu): string {
  const i = alea.entier(1, mot.length - 1);
  return mot.slice(0, i) + (alea.suivant() < 0.5 ? "" : alea.choisir([...ALPHABET].filter((l) => l !== mot[i]))) + mot.slice(i + 1);
}

/** Il choisit son mot, et sait aussitôt ce qu’il va tracer : le choix et le dessin partent d’une seule décision. */
function choisirEtDessiner(vue: Vue<"choix">, mots: { mot: string }[], niveau: number, alea: AleaMiniJeu, maintenant: number): Etapes {
  const connus = mots.flatMap(({ mot }, i) => (mot in DESSINS ? [i] : []));
  const choix = connus.length > 0 ? alea.choisir(connus) : 0;
  // Toujours avant la fin du choix : après, le premier mot serait pris, et il en dessinerait un autre.
  const apresMs = Math.round(Math.min(alea.entier(1_300, 3_900), 0.6 * Math.max(0, vue.finA - maintenant)));
  return [{ apresMs, message: { tour: vue.tour, choix } }, ...dessiner(vue.tour, (mots[choix] as { mot: string }).mot, apresMs, 0, niveau, alea)];
}

function deviner(vue: Vue<"devine">, reponse: string | undefined, niveau: number, alea: AleaMiniJeu, maintenant: number): Etapes {
  const { tour, cases, dureeMs, finA } = vue;
  const lettres = cases.filter((c) => !c.separateur).length;
  const k = tombees(cases);
  // Le temps avant la prochaine lettre, ou avant la fin : après elle, le bot sera interrogé de nouveau.
  const devant = Math.max(0, finA - dureeMs + (partDeLaLettre(k, lettres) ?? 1) * dureeMs - maintenant);
  const mot = MOTS.find((m) => m.formes[0] === reponse);
  const facilite = [1.2, 1, 0.75][mot?.difficulte ?? 1] as number;
  const force = (0.55 + 1.5 * niveau) * facilite * (1 + (2.6 * k) / Math.max(1, lettresAuPlus(lettres)));
  const trouve = alea.suivant() < 1 - Math.exp((-force * devant) / dureeMs);

  const etapes: Etapes = [];
  const taper = (texte: string): number => texte.length * (150 + (1 - niveau) * 130) * (0.85 + 0.3 * alea.suivant());
  const envoyer = (apres: number, texte: string): void => {
    const apresMs = Math.round(Math.max(1_050, apres));
    // Pas fini de taper quand la lettre tombe : il relit les cases et recommence.
    if (apresMs < devant - 1) etapes.push({ apresMs, message: { tour, mot: texte } });
  };
  const idees = possibles(vue, reponse);
  let t = 700 + alea.suivant() * Math.max(400, devant - 900);
  // Sans la réponse (il joue par le réseau), il ne lui reste que ses idées.
  const juste = trouve ? (reponse ?? (idees.length > 0 ? alea.choisir(idees).formes[0] : undefined)) : undefined;
  if (idees.length > 0 && alea.suivant() < (juste ? 0.2 : 0.42)) {
    const essai = alea.choisir(idees).formes[0] as string;
    envoyer((t *= 0.6 + 0.4 * alea.suivant()) + taper(essai), essai);
    t += 1_600 + alea.suivant() * 2_200;
  }
  if (juste === undefined) return etapes;
  if (juste.length >= 5 && alea.suivant() < 0.12) {
    envoyer((t += taper(juste)), fauteDeFrappe(juste, alea));
    t += 900 + alea.suivant() * 1_500;
  }
  envoyer(t + taper(juste), juste);
  return etapes;
}

export const botTraitPourTrait: BotMiniJeu<VueTelephoneTrait, MessageTrait, string> = {
  question(vue) {
    if (vue.etape === "choix") return vue.mots ? `dessine-${vue.tour}` : null;
    if (vue.etape === "dessine") return `dessine-${vue.tour}`;
    if (vue.etape !== "devine" || vue.trouve !== null) return null;
    const k = tombees(vue.cases);
    // Feuille blanche et aucune lettre : rien à deviner.
    return vue.commence || k > 0 ? `devine-${vue.tour}-${k}` : null;
  },

  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape === "choix" && vue.mots) return choisirEtDessiner(vue, vue.mots, niveau, alea, maintenant);
    // Il reprend le téléphone d’un joueur parti : il continue après ses traits.
    if (vue.etape === "dessine") return dessiner(vue.tour, vue.mot, 0, Math.max(0, ...vue.traits.map((t) => t.id)), niveau, alea);
    if (vue.etape === "devine") return deviner(vue, reponse, niveau, alea, maintenant);
    return [];
  },
};
