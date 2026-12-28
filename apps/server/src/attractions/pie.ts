import { RYTHME, dureeMs } from "@blink/shared";
import { BLINKS_MAX } from "../moteur/blink-moteur.js";
import type { JoueurEtat } from "../moteur/types.js";
import { manque, nPieces, option, type ContexteAttraction, type ModuleAttraction } from "./contrat.js";

/** Pourquoi la Pie ne peut rien prendre à ce joueur, quoi qu’on lui demande. */
function protection({ api }: ContexteAttraction, victime: JoueurEtat): string | undefined {
  if (api.estVeille(victime.id)) return "En veille";
  return victime.tour.modif.bouclier || victime.immuniteVol > 0 ? "Protégé" : undefined;
}

/**
 * La Pie (Port, case `vol_blink`) : voler quelques pièces à un joueur, gratuitement, ou un Blink, au prix fort. Ce prix ne
 * coule pas dans la Citerne : c’est l’achat d’un Blink. Chaque adversaire figure deux fois, même quand rien n’est possible :
 * le téléphone le grise et dit pourquoi.
 */
export const pie: ModuleAttraction = {
  id: "pie",
  typeCase: "vol_blink",
  nom: "La Pie",
  consigne: () => "Que veux-tu prendre\u00a0?",
  options(ctx) {
    const { api, reglages, joueur } = ctx;
    const autres = api.classement().filter((v) => v.id !== joueur.id);
    const prix = api.prixBlink(joueur.id) + reglages.pie.supplement_blink;
    const pieces = autres.map((v) =>
      option(
        { id: `pieces:${v.id}`, libelle: v.pseudo, ...(v.pieces > 0 ? { detail: nPieces(Math.min(v.pieces, reglages.pie.vol)) } : {}), joueurId: v.id },
        protection(ctx, v) ?? (v.pieces > 0 ? undefined : "Aucune pièce"),
      ),
    );
    // Ce qui bloque le voleur se dit en premier, et partout pareil.
    const bloque = joueur.blinks >= BLINKS_MAX ? `Tu as déjà ${BLINKS_MAX}\u00a0Blinks` : manque(joueur, prix);
    const blinks = autres.map((v) =>
      option({ id: `blink:${v.id}`, libelle: v.pseudo, detail: "1\u00a0Blink", prix, joueurId: v.id }, bloque ?? protection(ctx, v) ?? (v.blinks > 0 ? undefined : "Aucun Blink")),
    );
    return [...pieces, ...blinks];
  },
  choisir({ api, reglages, joueur }, choix) {
    const victime = api.joueur(choix.joueurId ?? "");
    if (choix.id.startsWith("blink:")) {
      api.payer(joueur.id, choix.prix ?? 0, "Pie");
      api.transfererBlink(victime.id, joueur.id);
      victime.immuniteVol = api.reglages.cases.vol_blink.immunite_tours;
      api.scene("vol_blink", RYTHME.scene_max * 1000, { voleurId: joueur.id, victimeId: victime.id });
      return { dureeMs: dureeMs("effet_case") + dureeMs("scene_max") };
    }
    const montant = Math.min(victime.pieces, reglages.pie.vol);
    api.evenement({ type: "pie", voleurId: joueur.id, victimeId: victime.id, montant });
    api.transfererPieces(victime.id, joueur.id, montant, "Pie");
    return { dureeMs: dureeMs("pie_vol") };
  },
  bot({ api }, options, alea) {
    // Un Blink s’il peut (au joueur le mieux classé), sinon des pièces, en général au plus riche.
    const blink = options.find((o) => o.id.startsWith("blink:"));
    if (blink && alea.suivant() < 0.85) return blink.id;
    const pieces = options.filter((o) => o.id.startsWith("pieces:"));
    if (pieces.length === 0) return "passer";
    const riche = [...pieces].sort((a, b) => api.joueur(b.joueurId ?? "").pieces - api.joueur(a.joueurId ?? "").pieces)[0];
    return riche && alea.suivant() < 0.7 ? riche.id : alea.choisir(pieces).id;
  },
};
