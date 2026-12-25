import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

/** « La roulette à tartes ». En jeu, la télé est jouée par Godot : `Tele` sert à l’intro, aux résultats et de secours. */
export const rouletteATartes: ModuleMiniJeu = { Tele, Telephone };
