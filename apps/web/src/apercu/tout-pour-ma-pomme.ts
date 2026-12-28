// Vues d’exemple de « Tout pour ma pomme » pour /apercu : de vraies vues de deux parties jouées par des bots, à trois et à
// huit (tout-pour-ma-pomme-vues.json), avec des pseudos longs. Trois sont retouchées, faute de les avoir rencontrées : un
// groupe de trois, un joueur qui n’a rien choisi, et le même écran avec chacun des deux choix.
import { ASTRES, COULEURS, type Couleur, type EtatPublic, type VueTelephonePomme, type VueTelePomme } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";
import vraies from "./tout-pour-ma-pomme-vues.json";

const PSEUDOS = ["Maximilienne", "Tom", "Anne-Sophie!", "Wilhelmina M", "Léa", "Konstantinos", "Mohammed-Ali", "Bot Orion"];

export function etatPomme(sous: "intro" | "jeu" | "resultats", n = 8): EtatPublic {
  const base = etatMiniJeu(sous);
  const js = PSEUDOS.slice(0, n).map((pseudo, i) => ({ ...joueurs()[i % 6]!, id: `j${i + 1}`, pseudo, astre: ASTRES[i]!, couleur: (Object.keys(COULEURS) as Couleur[])[i]!, estBot: i === 7, connecte: true }));
  return { ...base, joueurs: js, classement: js.map((j) => j.id), miniJeu: base.miniJeu && { ...base.miniJeu, id: "tout-pour-ma-pomme", nom: "Tout pour ma pomme", regle: vraies.tele.intro.regle.replace(" :", "\u00a0:") } };
}

/** Les vues, recalées à l’heure de l’appel : il reste sept dixièmes du temps. */
export function vuesPomme(): { tele: Record<string, VueTelePomme>; telephone: Record<string, VueTelephonePomme> } {
  const recaler = <V extends { etape: string }>(vues: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(vues as Record<string, V>).map(([nom, v]) => [nom, "dureeMs" in v ? { ...v, finA: Date.now() + (v.dureeMs as number) * 0.7 } : v]));
  return { tele: recaler<VueTelePomme>(vraies.tele), telephone: recaler<VueTelephonePomme>(vraies.telephone) };
}
