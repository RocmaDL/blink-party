// Mini-jeu « Mème pas peur » : ce qu’un joueur a tapé, rendu sûr et présentable avant d’être montré à toute la table.
// Le texte reste du texte (React l’échappe) : ici on retire ce qui déforme l’affichage, et on soigne la typographie.

const INSECABLE = "\u00a0";
/** Caractères de contrôle, sens d’écriture forcé, largeur nulle… sauf ce qui assemble un emoji (U+200D). */
const INVISIBLES = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}]/gu;
const LIANT = "\u200d";
/** Plus de deux signes empilés sur une lettre débordent sur les lignes voisines. */
const EMPILES = /(\p{M}{2})\p{M}+/gu;
/** Au moins une lettre, un chiffre ou un symbole : « … » ou un accent seul ne font pas une légende. */
const LISIBLE = /[\p{L}\p{N}\p{S}\p{Extended_Pictographic}]|[?!]/u;

/** La légende telle qu’elle s’affichera, ou `null` s’il n’y a rien à lire. */
export function nettoyerLegende(brut: string): string | null {
  const texte = brut
    .normalize("NFC")
    .replace(/\s+/gu, " ")
    .replace(INVISIBLES, (c) => (c === LIANT ? c : ""))
    .replace(EMPILES, "$1")
    .replace(/(?<=[\p{L}\p{N}])['‘](?=[\p{L}\p{N}])/gu, "’")
    .replace(/\.{3,}/gu, "…")
    // « Ah non! », « Ah non ! » : la même espace insécable, qui garde le signe sur la ligne du mot.
    .replace(/(?<=[\p{L}\p{N}»”")]) ?(?=[?!]+)/gu, INSECABLE)
    .replace(/(?<=[\p{L}\p{N}»”")]) (?=[:;»])/gu, INSECABLE)
    .replace(/(?<=\p{L})(?=: )/gu, INSECABLE)
    // « 6 h 30 », « 50 € » : le nombre ne quitte pas son unité.
    .replace(/(?<=\p{N}) (?=(?:h|min|kg|km|mètres?|€|%)(?!\p{L}))/gu, INSECABLE)
    .replace(/(?<=\p{N}\u00a0h) (?=\p{N})/gu, INSECABLE)
    .replace(/« ?/gu, `«${INSECABLE}`)
    .replace(/(?<=[^\s«]) ?»/gu, `${INSECABLE}»`)
    .replace(/ {2,}/gu, " ")
    .trim();
  return LISIBLE.test(texte) ? texte : null;
}
