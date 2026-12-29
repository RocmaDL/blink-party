import type { ReactNode } from "react";
import { OngletsDev } from "../../dev/OngletsDev";

// Toutes les pages /dev/** partagent la barre d’onglets : vitrine, écrans, composants, mini-jeux.
export default function LayoutDev({ children }: { children: ReactNode }) {
  return (
    <div className="dev-cadre">
      <OngletsDev />
      <div className="dev-contenu">{children}</div>
    </div>
  );
}
