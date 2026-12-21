import { JouerSeul } from "../../../../dev/JouerSeul";

export default async function PageJouerSeul({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JouerSeul id={id} />;
}
