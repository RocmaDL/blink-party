import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

/** « Tout pour ma pomme ». En jeu, la télé est jouée par Godot : `Tele` sert à l’intro, aux résultats et de secours. */
export const toutPourMaPomme: ModuleMiniJeu = { Tele, Telephone };
