import type { Metadata, Viewport } from "next";
import "../styles/polices.css";
import "../styles/tokens.css";
import "../styles/composants.css";
import "../styles/mouvement.css";
import "../styles/globals.css";
import "../styles/tele.css";
import "../styles/telephone.css";

export const metadata: Metadata = {
  title: "Blink Party",
  description: "Le jeu de soirée où les étoiles se reconnaissent à un clin d’œil.",
  icons: { icon: "/da/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E1652",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
