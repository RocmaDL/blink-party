// Mise en mots des réponses : courtes, en français, avec toujours la situation de la partie à la fin.
import type { Diagnostic, Fiche, FichePlateau, Joueur, Resultat, Vue } from "./jeu.ts";

const pluriel = (n: number, mot: string): string => `${n} ${mot}${Math.abs(n) > 1 ? "s" : ""}`;

export function heure(ms: number, secondes = false): string {
  return new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", ...(secondes ? { second: "2-digit" } : {}) });
}

function objetsEnMots(objets: string[], montrer: boolean): string {
  if (objets.length === 0) return "aucun objet";
  return montrer ? `objets : ${objets.join(", ")}` : pluriel(objets.length, "objet");
}

export function ficheEnMots(f: Fiche | FichePlateau | { case: string }, montrerObjets: boolean): string {
  if ("citerne" in f) return plateauEnMots(f);
  if (!("pieces" in f)) return `Blink en ${f.case}`;
  return [pluriel(f.pieces, "pièce"), pluriel(f.blinks, "Blink"), objetsEnMots(f.objets, montrerObjets), f.case ? `case ${f.case}` : "pas encore sur le plateau"].join(", ");
}

const SITUATIONS: Record<Diagnostic["situation"], string> = {
  en_cours: "La partie tourne.",
  en_pause: "La partie est EN PAUSE : appelle « reprendre » quand tout est bon.",
  bloquee: "La partie est BLOQUÉE : appelle « passer_etape ».",
  attend_un_retour: "La partie attend un téléphone : elle repart dès qu’un joueur rouvre la page.",
  lobby: "La partie n’a pas commencé.",
  finie: "La partie est finie.",
};

export function situationEnMots(d: Diagnostic): string {
  const reste = d.situation === "en_cours" && d.resteMs !== null ? ` (avance seule dans ${Math.ceil(d.resteMs / 1000)} s)` : "";
  return `${SITUATIONS[d.situation]}${d.situation === "en_cours" ? ` Elle attend : ${d.attend}${reste}` : ""}`;
}

function telephoneEnMots(j: Joueur): string {
  if (j.retire) return "parti";
  if (j.role === "bot") return "bot";
  const lien = j.telephone ? "téléphone connecté" : "TÉLÉPHONE DÉCONNECTÉ";
  return j.role === "confie" ? `confié à un bot, ${lien}` : lien;
}

function plateauEnMots(f: FichePlateau): string {
  return `Citerne : ${pluriel(f.citerne, "pièce")}. ${f.pousses.length === 0 ? "Aucune Pousse" : `Pousses : ${f.pousses.join(" ; ")}`}.`;
}

export function vueEnMots(v: Vue, montrerObjets: boolean): string {
  const lignes = [
    `Partie ${v.code}. ${v.moment}. ${situationEnMots(v.diagnostic)}`,
    ...(v.pause ? [`En pause depuis ${heure(v.pause.depuis)}${v.pause.message ? `, la télé affiche : ${v.pause.message}` : ""}.`] : []),
    ...(v.miniJeu ? [`Mini-jeu : ${v.miniJeu.id}, étape « ${v.miniJeu.etape} ».`] : []),
    ...(v.evenement ? [`Événement en cours : ${v.evenement}.`] : []),
    ...v.diagnostic.alertes.map((a) => `À regarder : ${a}`),
    "",
    ...v.joueurs.map((j) => `${j.rang === null || j.retire ? "-" : `${j.rang}.`} ${j.pseudo} (${j.id}) : ${ficheEnMots(j, montrerObjets)}, ${telephoneEnMots(j)}${j.aLaMain ? ", C’EST SON TOUR" : ""}${j.capitaine ? ", Capitaine" : ""}`),
    "",
    `Blink en ${v.blink}. ${v.teles === 0 ? "Aucune télé connectée." : pluriel(v.teles, "télé") + (v.teles > 1 ? " connectées." : " connectée.")}`,
  ];
  if (v.plateau) lignes.push(plateauEnMots(v.plateau));
  if (v.derniereSauvegarde) lignes.push(`Dernière sauvegarde : n° ${v.derniereSauvegarde.numero}, ${v.derniereSauvegarde.texte} (${heure(v.derniereSauvegarde.heure)}).`);
  if (v.interventions.length > 0) {
    lignes.push("Dernières interventions :", ...v.interventions.map((i) => `  n° ${i.numero}, ${heure(i.heure)} : ${i.texte}${i.annulee ? " (annulée)" : i.annulable ? " (annulable)" : ""}`));
  }
  return lignes.join("\n");
}

export function resultatEnMots(r: Resultat, montrerObjets: boolean): string {
  const lignes = [r.fait ? `FAIT. ${r.effet}` : `ESSAI, rien n’a changé. Ce qui se passerait : ${r.effet}`];
  if (r.avant && r.apres) lignes.push(`Avant : ${ficheEnMots(r.avant, montrerObjets)}`, `Après : ${ficheEnMots(r.apres, montrerObjets)}`);
  if (r.ecarts) {
    lignes.push(
      r.ecarts.length === 0 ? "Aucun joueur ne change." : "Ce que chacun retrouve :",
      ...r.ecarts.map((e) => `  ${e.pseudo} : ${ficheEnMots(e.avant, false)} -> ${ficheEnMots(e.apres, false)}`),
    );
  }
  if (r.correctionsPerdues?.length) lignes.push("ATTENTION, corrections effacées par ce retour, à refaire si elles valent encore :", ...r.correctionsPerdues.map((c) => `  ${c}`));
  if (r.nouveauxTirages !== undefined) lignes.push(r.nouveauxTirages ? "Les dés et les tirages seront différents." : "Les dés et les tirages seront les mêmes que la première fois.");
  if (r.fait) lignes.push(`Partie ${r.code}. ${r.moment}. ${situationEnMots(r.diagnostic)}`, ...r.diagnostic.alertes.map((a) => `À regarder : ${a}`));
  return lignes.join("\n");
}
