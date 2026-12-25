// Fiche de qualité d’un mini-jeu (docs/mini-jeux/fiches/<id>.md) : ce que seule une personne peut juger. Une ligne par
// critère « à l’œil » de criteres.json : ce qu’on a constaté, et quand.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lireCriteres } from "./normes.mjs";

export const A_REMPLIR = "À REMPLIR";
/** En dessous, un constat ne dit rien : « ok », « vu », « testé ». */
const CONSTAT_MIN = 20;

export const cheminFiche = (id) => `docs/mini-jeux/fiches/${id}.md`;
export const criteresOeil = (criteres = lireCriteres()) => criteres.filter((c) => c.par === "œil");

export function nouvelleFiche(nom, criteres = lireCriteres()) {
  return `# Fiche de qualité : ${nom}

Ce que seule une personne peut juger. Le reste est vérifié par \`npm run verifier-mini-jeu\`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
${criteresOeil(criteres).map((c) => `| \`${c.id}\` | ${c.titre}. ${c.regle} | ${A_REMPLIR} | ${A_REMPLIR} |`).join("\n")}
`;
}

/**
 * Pourquoi ce jeu ne montre aucun compte à rebours à la télé (critère `un-seul-chrono`) : la ligne « Sans chrono : raison »
 * de sa fiche. `null` sans cette ligne, ou si la raison est trop courte pour en être une.
 */
export function raisonSansChrono(texte) {
  const raison = texte.match(/^Sans chrono\s?: *(.+)$/m)?.[1].trim() ?? "";
  return [...raison].length >= CONSTAT_MIN ? raison : null;
}

export function sansChrono(racine, id) {
  const complet = join(racine, cheminFiche(id));
  return existsSync(complet) ? raisonSansChrono(readFileSync(complet, "utf8")) : null;
}

/** Problèmes de la fiche : [{ critere, detail }] (vide : fiche complète). */
export function verifierFiche(racine, id, criteres = lireCriteres()) {
  const chemin = cheminFiche(id);
  const complet = join(racine, chemin);
  if (!existsSync(complet)) return criteresOeil(criteres).map((c) => ({ critere: c.id, detail: `fiche absente : ${chemin}` }));
  const lignes = new Map(
    readFileSync(complet, "utf8")
      .split("\n")
      .map((l) => l.split("|").map((x) => x.trim()))
      .filter((l) => /^`oeil-/.test(l[1] ?? ""))
      .map((l) => [l[1].replaceAll("`", ""), { constat: l[3] ?? "", date: l[4] ?? "" }]),
  );
  return criteresOeil(criteres).flatMap(({ id: critere }) => {
    const l = lignes.get(critere);
    if (!l) return [{ critere, detail: `ligne absente de ${chemin}` }];
    if (l.constat.includes(A_REMPLIR) || l.constat === "") return [{ critere, detail: `à remplir dans ${chemin}` }];
    if ([...l.constat].length < CONSTAT_MIN) return [{ critere, detail: `« ${l.constat} » ne dit pas ce qui a été constaté` }];
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(l.date)) return [{ critere, detail: `date absente ou mal écrite : « ${l.date} » (JJ/MM/AAAA)` }];
    return [];
  });
}
