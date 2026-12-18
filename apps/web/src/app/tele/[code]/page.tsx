import { Tele } from "../../../tele/Tele";

export default async function PageTele({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Tele code={decodeURIComponent(code).toUpperCase()} />;
}
