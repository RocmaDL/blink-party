// Mini-jeu « Mème pas peur » : comment un bot écrit et vote.
// Il ne sait pas écrire : ses légendes viennent d’une réserve, écrite pour chaque modèle (meme-pas-peur-modeles.ts) ou
// pour le sujet de la manche (meme-pas-peur-contenu.ts). Et il vote comme un bon public : ce qu’un humain tape l’amuse
// plus que ses propres blagues. Le meilleur mème de la soirée doit venir de la table, pas de la réserve.
import { JOUEURS_MAX, type MessageMemePasPeur, type SupportMeme, type VoteMeme, type VueTelephoneMemePasPeur } from "@blink/shared";
import type { AleaMiniJeu, BotMiniJeu, JoueurMiniJeu } from "./contrat.js";
import { IMAGES, PASSE_PARTOUT, THEMES, type Legende } from "./meme-pas-peur-contenu.js";
import { MODELES } from "./meme-pas-peur-modeles.js";

type VueEcriture = Extract<VueTelephoneMemePasPeur, { etape: "ecriture" }>;
type VueVote = Extract<VueTelephoneMemePasPeur, { etape: "vote" }>;
type VueCoeur = Extract<VueTelephoneMemePasPeur, { etape: "coeur" }>;

const LEGENDES_DE = new Map<string, readonly Legende[]>([...IMAGES, ...MODELES].map((i) => [i.id, i.legendes]));
const LEGENDES_DU_THEME = new Map(THEMES.map((t) => [t.titre, t.legendes]));
const enUneLigne = (textes: readonly string[]): string => textes.filter((t) => t !== "").join(" ");
const RESERVE = new Set([PASSE_PARTOUT, ...LEGENDES_DE.values(), ...LEGENDES_DU_THEME.values()].flat().map(enUneLigne));

/** Nombre entier tiré d’un texte, le même pour tous les bots : ils se partagent la réserve sans se parler. */
function empreinte(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ (c.codePointAt(0) as number), 16777619);
  return h >>> 0;
}

/** Cette légende tient-elle dans les zones de ce support ? */
const tient = (legende: Legende, support: SupportMeme): boolean =>
  legende.length <= support.zones.length && legende.every((t, i) => t.length <= (support.zones[i]?.max ?? 0));

/** Nombre de joueurs au plus : chacun a sa part de la réserve, un texte sur dix. */
const PARTS = JOUEURS_MAX;

/** Un mème pour ce bot. Son rang dans la table décide de sa part de la réserve : deux bots n’écrivent pas la même chose. */
export function memeDeBot(vue: VueEcriture, joueur: JoueurMiniJeu, joueurs: readonly JoueurMiniJeu[], alea: AleaMiniJeu): { choix: number; textes: string[]; adapte: boolean } {
  // Rangés par identifiant : le partage reste le même, que la table arrive du serveur ou du simulateur.
  const table = joueurs.map((j) => j.id).sort();
  const rang = table.indexOf(joueur.id);
  const choix = vue.supports.length - 1;
  const support = vue.supports[choix] as SupportMeme;
  const depart = empreinte(`${vue.manche.numero}/${vue.manche.theme}/${table.join()}`) + rang;

  // Sa légende du sujet se choisit avant de regarder si elle tient : le modèle de chacun ne change pas le partage.
  // Plus de joueurs que de légendes : les derniers puisent dans leur part de la réserve, personne ne répète.
  const sujet = LEGENDES_DU_THEME.get(vue.manche.theme ?? "");
  const duSujet = sujet?.[depart % Math.max(sujet.length, table.length)];
  const propres = (LEGENDES_DE.get(support.id) ?? []).filter((l) => tient(l, support));
  const adaptee = duSujet ? (tient(duSujet, support) ? duSujet : undefined) : propres.length > 0 ? alea.choisir(propres) : undefined;
  const parts = Math.floor(PASSE_PARTOUT.length / PARTS) * PARTS;
  let legende = adaptee;
  for (let i = 0; !legende && i < parts; i += PARTS) {
    const essai = PASSE_PARTOUT[(depart + i) % parts] as Legende;
    if (tient(essai, support)) legende = essai;
  }
  return { choix, textes: [...(legende ?? ["Sans commentaire"])], adapte: adaptee !== undefined };
}

const motsDe = (texte: string): string[] => texte.toLowerCase().match(/\p{L}{4,}/gu) ?? [];

/** Ce que ce mème inspire à un bot, de 0 (rien compris) à 1 (il en pleure). */
export function interet(textes: readonly string[], description: string): number {
  const texte = enUneLigne(textes);
  if (RESERVE.has(texte)) return 0.42;
  const mots = motsDe(texte);
  // Une touche tenue enfoncée, un mot sans voyelle : le bot a l’impression d’avoir raté quelque chose.
  const charabia = mots.length === 0 || /(.)\1{4,}/u.test(texte) || mots.every((m) => !/[aeiouyàâéèêëîïôùûœæ]/u.test(m));
  if (charabia) return 0.22;
  const vus = new Set(motsDe(description));
  const collent = mots.some((m) => vus.has(m) || vus.has(`${m}s`) || vus.has(m.replace(/s$/, "")));
  return 0.62 + (collent ? 0.12 : 0) + (texte.length < 12 ? -0.05 : 0.04);
}

/** Ce que le bot pense de ce mème, humeur comprise : il ne change pas d’avis du tout au tout entre le vote et le cœur. */
const rire = (textes: readonly string[], alt: string, humeur: number, alea: AleaMiniJeu): number => interet(textes, alt) + (alea.suivant() + alea.suivant() - 1) * humeur;

function voteDeBot(vue: VueVote, alea: AleaMiniJeu): VoteMeme {
  const avis = rire(vue.textes, vue.alt, 0.35, alea);
  if (avis > 0.44) return "pour";
  return avis > 0.26 ? "bof" : "contre";
}

/** Son préféré parmi ceux des autres, ou `null` s’il n’y en a pas. */
function coeurDeBot(vue: VueCoeur, alea: AleaMiniJeu): number | null {
  const avis = vue.memes.flatMap((m, rang) => (m.mien ? [] : [{ rang, note: rire(m.textes, m.support.alt, 0.35, alea) }]));
  return avis.sort((a, b) => b.note - a.note)[0]?.rang ?? null;
}

export const botMemePasPeur: BotMiniJeu<VueTelephoneMemePasPeur, MessageMemePasPeur> = {
  question(vue) {
    if (vue.etape === "ecriture") return vue.envoye === null ? `ecriture-${vue.manche.numero}` : null;
    if (vue.etape === "vote") return vue.vote === null ? `vote-${vue.manche.numero}-${vue.passage}` : null;
    if (vue.etape === "coeur") return vue.choix === null ? `coeur-${vue.manche.numero}` : null;
    return null;
  },

  repondre({ vue, joueur, joueurs, niveau, alea, maintenant }) {
    const reste = "finA" in vue ? vue.finA - maintenant : 0;
    if (vue.etape === "ecriture") {
      let meme = memeDeBot(vue, joueur, joueurs, alea);
      // Ce modèle ne l’inspire pas : il en demande un autre, comme un joueur, puis écrit sur celui-là.
      const change = vue.prochain !== null && alea.suivant() < (meme.adapte ? 0.28 : 0.9);
      if (vue.prochain && change) meme = memeDeBot({ ...vue, supports: [...vue.supports, vue.prochain] }, joueur, joueurs, alea);
      const { choix, textes } = meme;
      // Trouver l’idée, puis la taper : un bon joueur trouve plus vite.
      const apresMs = 9_000 - niveau * 4_000 + alea.suivant() * 16_000 + enUneLigne(textes).length * (140 + alea.suivant() * 90);
      const ecritA = Math.round(Math.min(apresMs, reste * (0.6 + alea.suivant() * 0.35)));
      const ecrire = { apresMs: ecritA, message: { manche: vue.manche.numero, choix, textes } };
      return change ? [{ apresMs: Math.round(ecritA * (0.25 + alea.suivant() * 0.25)), message: { manche: vue.manche.numero, relance: vue.supports.length } }, ecrire] : [ecrire];
    }
    if (vue.etape === "vote") {
      const apresMs = 1_200 + alea.suivant() * Math.min(5_500, Math.max(400, reste - 1_600));
      return [{ apresMs: Math.round(apresMs), message: { manche: vue.manche.numero, passage: vue.passage, vote: voteDeBot(vue, alea) } }];
    }
    if (vue.etape === "coeur") {
      // Il relit tout, puis se décide : plus il y a de mèmes, plus c’est long.
      const coeur = coeurDeBot(vue, alea);
      const apresMs = 2_500 + alea.suivant() * Math.min(1_200 * vue.memes.length, Math.max(400, reste - 3_000));
      return coeur === null ? [] : [{ apresMs: Math.round(apresMs), message: { manche: vue.manche.numero, coeur } }];
    }
    return [];
  },
};
