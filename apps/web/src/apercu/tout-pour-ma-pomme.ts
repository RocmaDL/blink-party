// Vues d’exemple de « Tout pour ma pomme » pour /apercu : de vraies vues du module serveur, choix dictés (tables de trois, quatre
// et dix, l’entraînement, chacune des fins d’un coffre), avec des pseudos longs. Elles sont dans tout-pour-ma-pomme-vues.json.
import { ASTRES, COULEURS, type Couleur, type EtatPublic, type VueTelephonePomme, type VueTelePomme } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";
import vraies from "./tout-pour-ma-pomme-vues.json";

const PSEUDOS = ["Maximilienne", "Tom", "Anne-Sophie!", "Wilhelmina M", "Léa", "Konstantinos", "Mohammed-Ali", "Bot Orion", "Marie-Pierre", "Jean-Baptist"];

/** Part du temps qui reste à l’ouverture de la page : sept dixièmes, sauf pour les écrans de la fin. */
const RESTE: Readonly<Record<string, number>> = { "choix-fin": 0.12, "revelation-fin": 0.1 };

export function etatPomme(sous: "intro" | "jeu" | "resultats", n = 8): EtatPublic {
  const base = etatMiniJeu(sous);
  const js = PSEUDOS.slice(0, n).map((pseudo, i) => ({ ...joueurs()[i % 6]!, id: `j${i + 1}`, pseudo, astre: ASTRES[i]!, couleur: (Object.keys(COULEURS) as Couleur[])[i]!, estBot: i === 7, connecte: true }));
  return { ...base, joueurs: js, classement: js.map((j) => j.id), miniJeu: base.miniJeu && { ...base.miniJeu, id: "tout-pour-ma-pomme", nom: "Tout pour ma pomme", regle: vraies.tele.intro.regle } };
}

/** Les vues, recalées à l’heure de l’appel. */
export function vuesPomme(): { tele: Record<string, VueTelePomme>; telephone: Record<string, VueTelephonePomme> } {
  const recaler = <V extends { etape: string }>(vues: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(vues as Record<string, V>).map(([nom, v]) => [nom, "dureeMs" in v ? { ...v, finA: Date.now() + (v.dureeMs as number) * (RESTE[nom] ?? 0.7) } : v]));
  return { tele: recaler<VueTelePomme>(vraies.tele), telephone: recaler<VueTelephonePomme>(vraies.telephone) };
}
