import type { Metadata, Viewport } from "next";
import { EnregistreurSW } from "../../telephone/EnregistreurSW";

// Manifeste et métadonnées d’installation : seulement les pages du téléphone (/j…), pas la télé.
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Blink Party", statusBarStyle: "black-translucent" },
  icons: { apple: "/icones/apple-touch-icon.png" },
  // Next ne produit que « mobile-web-app-capable » : iOS lit encore la balise préfixée.
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7AB4FF", // le sol de /j (--j-ciel) ; une fois à bord, la couleur du joueur
};

export default function LayoutTelephone({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EnregistreurSW />
      {children}
    </>
  );
}
