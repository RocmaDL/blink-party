import { notFound } from "next/navigation";
import { apercuDisponible } from "../../../apercu/disponible";
import { Apercu } from "../../../apercu/Apercu";

export default async function PageApercu({ params }: { params: Promise<{ id: string }> }) {
  if (!apercuDisponible()) notFound();
  const { id } = await params;
  return <Apercu id={id} />;
}
