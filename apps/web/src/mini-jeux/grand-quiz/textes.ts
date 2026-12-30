// Grand quiz : ce qui s’écrit à la télé comme au téléphone.

import { nombre } from "../../lib/format";

export const LETTRES = ["A", "B", "C", "D"] as const;

/** « Question 3 sur 10 », ou « Question d’essai » à l’entraînement. */
export const nomQuestion = (v: { numero: number; total: number }) => (v.total > 1 ? `Question\u00a0${v.numero} sur\u00a0${v.total}` : "Question d’essai");

export const points = (n: number) => `${nombre(n)}\u00a0${n >= 2 ? "points" : "point"}`;

export const drapeau = (iso2: string) => `/mini-jeux/grand-quiz/drapeaux/${iso2}.svg`;
