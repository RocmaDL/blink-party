import { LIBELLE_QUARTIER, type OptionEvenement } from "@blink/shared";
import type { ModuleEvenement } from "./contrat.js";
import { auQuartier, quartierDe, quartiers } from "./zones.js";

/** Vote secret : le Blink part dans un autre quartier. Égalité : tirage entre les premiers. Aucun vote : il reste. */
export const voteBlink: ModuleEvenement = {
  id: "vote_blink",
  nom: "Le Blink déménage",
  dureeTours: 0,
  aideBlink: true,
  preparer(ctx) {
    const { plateau, caseBlink, rng } = ctx.api;
    const actuel = quartierDe(plateau, caseBlink);
    const options: OptionEvenement[] = [];
    for (const q of quartiers(plateau)) {
      const emplacements = q === actuel ? [] : ctx.placesBlink(q);
      if (emplacements.length === 0) continue;
      const nom = LIBELLE_QUARTIER[q];
      options.push({ id: q, libelle: nom.charAt(0).toUpperCase() + nom.slice(1), caseId: rng.choisir(emplacements) });
    }
    return options.length >= 2 ? { options, cases: options.flatMap((o) => (o.caseId ? [o.caseId] : [])) } : null;
  },
  texte: () => "Dans quel quartier part le Blink ? Votez sur vos téléphones.",
  rappel: () => "votez pour son quartier",
  choix: {
    consigne: "Le quartier le plus choisi gagne.",
    parDefaut: null,
    bot(ctx, joueur, options, alea) {
      // Un bot vote en général pour l’emplacement le plus proche devant lui.
      const distance = (o: OptionEvenement): number => (joueur.position && o.caseId ? ctx.api.plateau.distance(joueur.position, o.caseId) : 0);
      const proche = [...options].sort((a, b) => distance(a) - distance(b))[0];
      return alea.suivant() < 0.8 && proche ? proche.id : alea.choisir(options).id;
    },
    resoudre(ctx, e, reponses) {
      const options = e.options ?? [];
      const voix = (id: string): number => Object.values(reponses).filter((r) => r === id).length;
      const mieux = Math.max(0, ...options.map((o) => voix(o.id)));
      const vers = mieux === 0 ? undefined : ctx.api.rng.choisir(options.filter((o) => voix(o.id) === mieux)).caseId;
      if (vers === undefined) return { texte: "Personne n’a voté : le Blink reste où il est.", cases: [ctx.api.caseBlink] };
      const quartier = quartierDe(ctx.api.plateau, vers);
      return {
        texte: `Le Blink s’installe ${auQuartier(quartier ?? undefined)}, avec ${mieux} voix.`,
        cases: [vers],
        appliquer: () => ctx.deplacerBlink(vers),
      };
    },
  },
};
