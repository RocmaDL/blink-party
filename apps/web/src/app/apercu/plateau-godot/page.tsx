import { notFound } from "next/navigation";
import { apercuDisponible } from "../../../apercu/disponible";
import { ApercuPlateauGodot } from "../../../apercu/ApercuPlateauGodot";

// Aperçu du plateau Godot : développement uniquement (voir ApercuPlateauGodot).
export default function PagePlateauGodot() {
  if (!apercuDisponible()) notFound();
  return <ApercuPlateauGodot />;
}
