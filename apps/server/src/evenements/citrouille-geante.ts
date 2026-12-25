import { liste, nPieces, nombre, type ModuleEvenement } from "./contrat.js";

/** Choix secret : une part sûre, ou tout prendre si personne d’autre n’ose. Personne ne perd ce qu’il a. */
export const citrouilleGeante: ModuleEvenement = {
  id: "citrouille_geante",
  nom: "La citrouille géante",
  dureeTours: 0,
  preparer: (ctx) => ({
    options: [
      { id: "partager", libelle: "Partager", detail: `${nPieces(nombre(ctx.params, "part"))}, à coup sûr` },
      { id: "tout_prendre", libelle: "Tout prendre", detail: `${nPieces(nombre(ctx.params, "tout"))} si personne d’autre n’ose, sinon rien` },
    ],
  }),
  texte: (ctx) => `Partager : ${nPieces(nombre(ctx.params, "part"))}. Tout prendre : ${nPieces(nombre(ctx.params, "tout"))} si personne d’autre n’ose, sinon rien.`,
  rappel: () => "partager ou tout prendre",
  choix: {
    consigne: "Personne ne voit ton choix avant la fin.",
    parDefaut: "partager",
    bot: (_ctx, _joueur, _options, alea) => (alea.suivant() < 0.3 ? "tout_prendre" : "partager"),
    resoudre({ api, params }, _e, reponses) {
      const gourmands = api.actifs().filter((j) => reponses[j.id] === "tout_prendre");
      const seul = gourmands.length === 1 ? gourmands[0] : undefined;
      const texte =
        gourmands.length === 0
          ? "Tout le monde partage."
          : seul
            ? `${seul.pseudo} ose et prend ${nPieces(nombre(params, "tout"))}.`
            : `${liste(gourmands.map((j) => j.pseudo))} veulent tout prendre : rien pour ces ${gourmands.length} joueurs.`;
      return {
        texte,
        joueurs: gourmands.map((j) => j.id),
        appliquer() {
          for (const j of api.actifs()) if (reponses[j.id] === "partager") api.gagnerPieces(j.id, nombre(params, "part"), "citrouille géante");
          if (seul) api.gagnerPieces(seul.id, nombre(params, "tout"), "citrouille géante");
        },
      };
    },
  },
};
