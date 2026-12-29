"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import "./onglets-dev.css";

const ONGLETS = [
  ["/dev/vitrine", "Vitrine"],
  ["/dev/ecrans", "Écrans"],
  ["/dev/composants", "Composants"],
  ["/dev/mini-jeu", "Mini-jeux"],
] as const;

/** Barre d’onglets commune aux pages de développement. */
export function OngletsDev() {
  const chemin = usePathname();
  return (
    <nav className="dev-onglets" aria-label="Outils de développement">
      <strong>Blink Party · dev</strong>
      {ONGLETS.map(([href, titre]) => (
        <Link key={href} href={href} aria-current={chemin === href || chemin.startsWith(`${href}/`) ? "page" : undefined}>{titre}</Link>
      ))}
    </nav>
  );
}
