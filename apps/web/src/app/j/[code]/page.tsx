import { Manette } from "../../../telephone/Manette";

export default async function PageJoueur({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Manette code={decodeURIComponent(code).toUpperCase()} />;
}
