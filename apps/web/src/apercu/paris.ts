// Le pari au téléphone, sur le dé de Léa : l’écran à choix, la mise envoyée, les trois issues, et le déroulé complet.
import type { ActionJoueur, BaremePari, EtatPrive, EtatPublic, MonPari, PariPrive, ResultatPari } from "@blink/shared";
import { etatTour, privePour } from "./fixtures";

/** Les valeurs de `reglages.json` (`paris`). */
const BAREME: BaremePari = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
const MISE: MonPari = { choix: "grand", mise: 5 };

/** Au tour de Léa ; je suis Nina, avec `pieces`. Les paris se ferment quand son dé part. */
export function etatPari(pieces: number, { pseudo = "Léa", etape = "choix" }: { pseudo?: string; etape?: "choix" | "de" | "deplacement" } = {}): EtatPublic {
  const e = etatTour(etape, "j3");
  return { ...e, joueurs: e.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces } : j.id === "j3" ? { ...j, pseudo } : j)) };
}

export const privePari = (surcharge: Partial<PariPrive> = {}): EtatPrive =>
  privePour({ joueurId: "j5", estCapitaine: false, actionAttendue: { type: "attente" }, pari: { ouvert: true, surJoueurId: "j3", serie: 2, bareme: BAREME, mien: null, passe: false, resultat: null, ...surcharge } });

export const priveMise = (): EtatPrive => privePari({ mien: MISE });

/** Le dé est arrêté : `serie` compte déjà ce résultat. */
export const priveResultat = (serie: number, resultat: Omit<ResultatPari, keyof MonPari>): EtatPrive => privePari({ ouvert: false, serie, mien: MISE, resultat: { ...MISE, ...resultat } });

/** Le serveur : parier annule la passe, passer annule le pari, plus rien après le départ du dé. */
export function repondrePari(p: EtatPrive, a: ActionJoueur): EtatPrive {
  if (!p.pari?.ouvert) return p;
  if (a.type === "passer_pari") return { ...p, pari: { ...p.pari, mien: null, passe: true } };
  return a.type === "parier" ? { ...p, pari: { ...p.pari, mien: { choix: a.choix, mise: a.mise }, passe: false } } : p;
}

/** Du début à la fin : rien, les paris s’ouvrent, le dé part, il s’arrête sur un 5. */
export const SUITE_PARI: [number, (avant: EtatPrive) => EtatPrive][] = [
  [1500, () => privePari()],
  [9000, (p) => (p.pari ? { ...p, pari: { ...p.pari, ouvert: false } } : p)],
  [12_000, (p) => (p.pari?.mien ? { ...p, pari: { ...p.pari, serie: 3, resultat: { ...p.pari.mien, gagne: true, delta: p.pari.mien.mise + 3, bonus: 3 } } } : p)],
];
