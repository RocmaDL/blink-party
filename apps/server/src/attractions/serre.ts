import { dureeMs } from "@blink/shared";
import { manque, nPieces, option, type ModuleAttraction } from "./contrat.js";

/** « 3 pièces, puis 5, puis 8 » : comme le téléphone (`tarifPousse`, apps/web/src/telephone/parcours.ts). */
const tarif = ([premier = 0, ...suivants]: number[]): string => [nPieces(premier), ...suivants].join(", puis ");

/** La Serre (Potager) : vend une Graine, seul endroit où l’on en trouve. */
export const serre: ModuleAttraction = {
  id: "serre",
  typeCase: "serre",
  nom: "La Serre",
  consigne: () => "Achète une Graine à planter",
  options({ api, joueur, peagesPousse }) {
    const prix = api.reglages.objets["graine"]?.prix ?? 0;
    const places = api.reglages.inventaire_max;
    const plein = joueur.inventaire.length >= places ? `Tes ${places} places sont prises` : undefined;
    return [option({ id: "graine", libelle: "Une Graine", detail: `Qui passe sur ta Pousse te paie ${tarif(peagesPousse)}`, prix }, plein ?? manque(joueur, prix))];
  },
  choisir({ api, joueur }, choix) {
    api.depenser(joueur.id, choix.prix ?? 0, "Serre");
    joueur.stats.objetsAchetes += 1;
    api.recevoirObjet(joueur.id, "graine", "serre");
    return { dureeMs: dureeMs("effet_case") };
  },
  bot({ api, joueur }, options, alea) {
    // Un bot qui a de quoi payer son Blink n’entame pas cette somme.
    const prixBlink = api.prixBlink(joueur.id);
    const reste = joueur.pieces - (options[0]?.prix ?? 0);
    return (joueur.pieces < prixBlink || reste >= prixBlink) && alea.suivant() < 0.7 ? "graine" : "passer";
  },
};
