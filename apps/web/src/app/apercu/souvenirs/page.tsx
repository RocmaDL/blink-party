import { notFound } from "next/navigation";
import { ApercuSouvenirs } from "../../../apercu/ApercuSouvenirs";
import { apercuDisponible } from "../../../apercu/disponible";

// L’album de fin de partie, sans serveur : développement uniquement. ?vide=1 : partie sans dessin ni mème.
export default async function PageApercuSouvenirs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!apercuDisponible()) notFound();
  return <ApercuSouvenirs vide={(await searchParams).vide === "1"} />;
}
