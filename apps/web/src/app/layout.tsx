import type { Metadata, Viewport } from "next";
import "../styles/polices.css";
import "../styles/tokens.css";
import "../styles/composants.css";
import "../styles/mouvement.css";
import "../styles/globals.css";
import "../styles/tele.css";
import "../styles/telephone.css";
import "../styles/parcours.css";

export const metadata: Metadata = {
  title: "Blink Party",
  description: "Le jeu de soirée où les étoiles se reconnaissent à un clin d’œil.",
  icons: { icon: "/da/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#94DAFF", // le sol de la télé (--sol-ciel)
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Des outils de navigateur (ex. Chrome sur iPhone) injectent des attributs sur <html> avant l’hydratation :
  // suppressHydrationWarning n’agit que sur les attributs de cet élément, pas sur ses enfants.
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
