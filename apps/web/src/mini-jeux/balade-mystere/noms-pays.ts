// Le nom français de chaque pays : celui du navigateur (`Intl`), sauf les quelques-uns trop longs ou trop administratifs pour une carte.

const A_PART: Record<string, string> = {
  BA: "Bosnie-Herzégovine",
  CC: "Îles Cocos",
  CD: "RD Congo",
  CF: "Centrafrique",
  CG: "Congo",
  CI: "Côte d’Ivoire",
  CZ: "Tchéquie",
  FK: "Îles Malouines",
  GS: "Géorgie du Sud",
  HK: "Hong Kong",
  HM: "Île Heard",
  IO: "Archipel des Chagos",
  MM: "Birmanie",
  MO: "Macao",
  PS: "Palestine",
  TF: "Terres australes françaises",
  VA: "Vatican",
  XK: "Kosovo",
};

let regions: Intl.DisplayNames | null = null;

export function nomPays(iso: string): string {
  if (A_PART[iso]) return A_PART[iso];
  try {
    regions ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return (regions.of(iso) ?? iso).replaceAll("'", "’");
  } catch {
    return iso; // navigateur sans `Intl.DisplayNames` : le code vaut mieux qu’un trou
  }
}

/** Coupe un nom long en deux lignes à peu près égales, sur une espace ou après un trait d’union ; une seule ligne sinon. */
export function enDeuxLignes(nom: string): string[] {
  const coupes = [...nom.matchAll(/[ -]/g)].map((m) => m.index + 1);
  const mieux = coupes.sort((a, b) => Math.abs(a - nom.length / 2) - Math.abs(b - nom.length / 2))[0];
  return mieux === undefined ? [nom] : [nom.slice(0, mieux).trimEnd(), nom.slice(mieux)];
}
