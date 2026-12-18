import { notFound } from "next/navigation";
import { Apercu } from "../../../apercu/Apercu";

export default async function PageApercu({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { id } = await params;
  return <Apercu id={id} />;
}
