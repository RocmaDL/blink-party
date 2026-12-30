"use client";

import { createContext } from "react";
import type { JoueurAffiche } from "./types";

/** Le joueur de ce téléphone. Les écrans partagés posent son astre derrière leur feuille, sans qu’on le leur passe. */
export const Moi = createContext<JoueurAffiche | null>(null);
