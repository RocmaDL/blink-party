// Les paris au téléphone, au tour de Léa : le dé en cours, les suivants, les tickets, les résultats, et le déroulé complet.
import { gainTicket, type ActionJoueur, type BaremePari, type ChoixPari, type EtatPrive, type EtatPublic, type MonPari, type PariPrive, type ParisAvancePrive, type ResultatPari, type TicketPari } from "@blink/shared";
import { etatTour, privePour } from "./fixtures";

/** Les valeurs de `reglages.json` (`paris`). */
const BAREME: BaremePari = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
const MISE: MonPari = { choix: "grand", mise: 5 };

/** Au tour de Léa ; je suis Nina, avec `pieces`. Les paris se ferment quand son dé part. */
export function etatPari(pieces: number, { pseudo = "Léa", etape = "choix" }: { pseudo?: string; etape?: "choix" | "de" | "deplacement" } = {}): EtatPublic {
  const e = etatTour(etape, "j3");
  return { ...e, joueurs: e.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces } : j.id === "j3" ? { ...j, pseudo } : j)) };
}

/** Les dés des autres, dans l’ordre : fin de cette manche, puis la suivante. */
const DES: ParisAvancePrive["des"] = [[4, "j3"], [4, "j4"], [4, "j6"], [5, "j2"], [5, "j1"], [5, "j3"], [5, "j4"], [5, "j6"]].map(([tour, joueurId]) => ({ tour: Number(tour), joueurId: String(joueurId) }));
const selection = (tour: number, joueurId: string, choix: ChoixPari, etat: TicketPari["selections"][number]["etat"] = "attente") => ({ tour, joueurId, choix, etat });
/** Un ticket simple, un combiné à moitié joué, un combiné dont un dé n’a pas eu lieu. */
export const TICKETS: TicketPari[] = [
  { id: "t1", mise: 5, gain: 25, annulable: true, selections: [selection(5, "j2", "4")] },
  { id: "t2", mise: 10, gain: 70, annulable: false, selections: [selection(4, "j1", "grand", "juste"), selection(4, "j3", "petit"), selection(4, "j4", "grand")] },
  { id: "t3", mise: 1, gain: 1, annulable: true, selections: [selection(4, "j6", "petit"), selection(5, "j1", "grand", "annule")] },
];
export const DERNIERS: ParisAvancePrive["derniers"] = [
  { id: "r3", gagne: true, delta: 70, combine: true },
  { id: "r2", gagne: false, delta: -5, combine: false },
  { id: "r1", gagne: false, rendu: true, delta: 0, combine: false },
];

export const privePari = (surcharge: Partial<PariPrive> = {}, avance: Partial<ParisAvancePrive> = {}): EtatPrive =>
  privePour({ joueurId: "j5", estCapitaine: false, parisAvance: { des: surcharge.ouvert === false ? DES.slice(1) : DES, tickets: [], derniers: [], ...avance }, actionAttendue: { type: "attente" }, pari: { ouvert: true, surJoueurId: "j3", serie: 2, bareme: BAREME, mien: null, passe: false, resultat: null, ...surcharge } });

export const priveMise = (): EtatPrive => privePari({ mien: MISE });

/** Le dé est arrêté : `serie` compte déjà ce résultat. */
export const priveResultat = (serie: number, resultat: Omit<ResultatPari, keyof MonPari>): EtatPrive => privePari({ ouvert: false, serie, mien: MISE, resultat: { ...MISE, ...resultat } });

/** Le serveur : parier annule la passe, passer annule le pari, un ticket s’ajoute ou s’annule. */
export function repondrePari(p: EtatPrive, a: ActionJoueur): EtatPrive {
  const avance = p.parisAvance ?? { des: [], tickets: [], derniers: [] };
  if (a.type === "parier_avance") {
    const ticket: TicketPari = { id: `n${avance.tickets.length + 1}`, mise: a.mise, gain: gainTicket(a.selections, a.mise), annulable: true, selections: a.selections.map((s) => ({ ...s, etat: "attente" })) };
    return { ...p, parisAvance: { ...avance, tickets: [...avance.tickets, ticket] } };
  }
  if (a.type === "annuler_pari_avance") return { ...p, parisAvance: { ...avance, tickets: avance.tickets.filter((t) => t.id !== a.id) } };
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
