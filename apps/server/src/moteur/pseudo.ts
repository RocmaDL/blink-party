// Ce qu’on garde d’un pseudo tapé au téléphone.

/**
 * Ce qui ne se voit pas : caractères de contrôle (PostgreSQL refuse le nul, et plus rien de la partie ne s’enregistrerait),
 * moitiés d’émoji, sens d’écriture forcé, espaces sans largeur. Le liant des émojis (U+200D) reste.
 */
const INVISIBLES = /[\p{Cc}\p{Cs}\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** Le pseudo sans rien d’invisible, ou « » s’il n’en reste rien à lire. */
export function nettoyerPseudo(tape: unknown): string {
  if (typeof tape !== "string") return "";
  const pseudo = tape.replace(/\s+/g, " ").replace(INVISIBLES, "").trim();
  return VISIBLE.test(pseudo) ? pseudo : "";
}
