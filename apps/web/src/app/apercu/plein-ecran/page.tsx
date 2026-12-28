import { notFound } from "next/navigation";
import { apercuDisponible } from "../../../apercu/disponible";
import { ApercuPleinEcran } from "../../../apercu/ApercuPleinEcran";
import { estPlateforme } from "../../../lib/plein-ecran.ts";

// Aperçu du bouton et de la feuille plein écran, plateforme forcée : développement uniquement.
// /apercu/plein-ecran?plateforme=ios-safari|ios-autre|android-chrome|android-samsung|android-firefox|integre|bureau[&tuto=1]
export default async function PagePleinEcran({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!apercuDisponible()) notFound();
  const q = await searchParams;
  const brut = Array.isArray(q.plateforme) ? q.plateforme[0] : q.plateforme;
  const plateforme = estPlateforme(brut) ? brut : "android-chrome";
  return <ApercuPleinEcran plateforme={plateforme} tuto={q.tuto === "1"} />;
}
