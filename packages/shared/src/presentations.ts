// Films de présentation joués par la télé (apps/web/public/presentations/<id>.mp4). `dureeMs` vient du film : le script de montage
// (outils/films) réécrit presentations.json.
import valeurs from "./presentations.json" with { type: "json" };

export interface Presentation {
  titre: string;
  dureeMs: number;
  resume: string;
}

export const PRESENTATIONS: Readonly<Record<string, Presentation>> = valeurs;
