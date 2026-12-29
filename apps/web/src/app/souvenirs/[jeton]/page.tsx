import type { Metadata, Viewport } from "next";
import { Album } from "../../../souvenirs/Album";

// Le jeton est la seule clé de l’album : ni moteur de recherche, ni adresse transmise à un autre site.
export const metadata: Metadata = { title: "Nos souvenirs, Blink Party", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0E1652" };

export default async function PageSouvenirs({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  return <Album jeton={decodeURIComponent(jeton)} />;
}
