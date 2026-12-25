import { LIBELLE_QUARTIER, dureeMs, type OptionAttraction } from "@blink/shared";
import { quartiers } from "../evenements/zones.js";
import { manque, option, type ModuleAttraction } from "./contrat.js";

/** La Lunette (Observatoire) : payer pour envoyer le Blink dans le quartier de son choix, sur une case tirée au hasard. */
export const lunette: ModuleAttraction = {
  id: "lunette",
  typeCase: "lunette",
  nom: "La Lunette",
  consigne: () => "Où envoyer le Blink\u00a0?",
  options({ api, reglages, joueur, placesBlink }) {
    const { prix } = reglages.lunette;
    return quartiers(api.plateau)
      .filter((q) => placesBlink(q).length > 0)
      .map((q) => {
        const nom = LIBELLE_QUARTIER[q];
        return option({ id: `quartier:${q}`, libelle: nom.charAt(0).toUpperCase() + nom.slice(1), prix, quartier: q }, manque(joueur, prix));
      });
  },
  choisir({ api, joueur, placesBlink, deplacerBlink }, choix) {
    api.depenser(joueur.id, choix.prix ?? 0, "Lunette");
    const places = choix.quartier ? placesBlink(choix.quartier) : [];
    if (places.length > 0) deplacerBlink(api.rng.choisir(places));
    return { dureeMs: dureeMs("effet_case") + dureeMs("blink_deplace") };
  },
  bot({ api, joueur, placesBlink }, options, alea) {
    const ici = joueur.position;
    if (!ici) return "passer";
    const versBlink = (depuis: string): number => api.plateau.distance(depuis, api.caseBlink);
    /** Distance moyenne de cette case aux places du quartier. */
    const distance = (depuis: string, o: OptionAttraction): number => {
      const places = o.quartier ? placesBlink(o.quartier) : [];
      return places.length === 0 ? 99 : places.reduce((t, c) => t + api.plateau.distance(depuis, c), 0) / places.length;
    };
    // Il pourra payer le Blink ensuite : il l’envoie là où il en sera le plus près.
    if (joueur.pieces - (options[0]?.prix ?? 0) >= api.prixBlink(joueur.id)) {
      const proche = [...options].sort((a, b) => distance(ici, a) - distance(ici, b))[0];
      return proche && distance(ici, proche) + 2 < versBlink(ici) && alea.suivant() < 0.85 ? proche.id : "passer";
    }
    // Un adversaire qui a de quoi payer va l’atteindre : il l’envoie loin de lui.
    const rival = api
      .actifs()
      .filter((x) => x.id !== joueur.id && x.position && x.pieces >= api.prixBlink(x.id) && versBlink(x.position) <= 7)
      .sort((a, b) => versBlink(a.position ?? "") - versBlink(b.position ?? ""))[0];
    const chez = rival?.position;
    if (!chez || alea.suivant() >= 0.5) return "passer";
    return [...options].sort((a, b) => distance(chez, b) - distance(chez, a))[0]?.id ?? "passer";
  },
};
