"use client";

import Link from "next/link";
import { catalogue } from "./catalogue-mini-jeux";

/** Page de développement : liste des mini-jeux jouables seuls (registre + exemples). */
export function ListeMiniJeux() {
  const entrees = catalogue();
  return (
    <main style={{ padding: 32, maxWidth: 900, margin: "0 auto", display: "grid", gap: 24, overflowY: "auto", height: "100dvh" }}>
      <h1 style={{ font: "800 32px var(--police-titre)", margin: 0 }}>Jouer un mini-jeu seul</h1>
      <p style={{ margin: 0, fontSize: 18 }}>
        Le vrai module serveur du mini-jeu, des bots, la télé et des téléphones simulés. Page de développement : fermée dans la version de production.
      </p>
      <ul style={{ lineHeight: 2.2, fontSize: 20, margin: 0 }}>
        {entrees.map(({ module, exemple }) => (
          <li key={module.declaration.id}>
            <Link href={`/dev/mini-jeu/${module.declaration.id}`}>{module.declaration.nom.fr}</Link>
            <span style={{ opacity: 0.7, fontSize: 16 }}>
              {" "}({module.declaration.id}, {module.declaration.joueursMin} à {module.declaration.joueursMax} joueurs{exemple ? ", exemple" : ""})
            </span>
          </li>
        ))}
      </ul>
      <p style={{ margin: 0, fontSize: 16 }}>
        <Link href="/apercu">Aperçu des écrans</Link>, <Link href="/dev/composants">bibliothèque de composants</Link>
      </p>
    </main>
  );
}
