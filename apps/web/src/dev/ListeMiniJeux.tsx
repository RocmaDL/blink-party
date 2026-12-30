"use client";

import Link from "next/link";
import { trouverMiniJeu } from "../mini-jeux";
import { catalogue } from "./catalogue-mini-jeux";

/** Page de développement : les mini-jeux jouables seuls (registre + exemples), chacun sur son sol. */
export function ListeMiniJeux() {
  return (
    <main className="dev-page">
      <h1 className="dev-titre">Jouer un mini-jeu seul</h1>
      <p className="dev-texte">
        Le vrai module serveur du mini-jeu, des bots, la télé et des téléphones simulés. Page de développement{"\u00a0"}: absente de la version de production.
      </p>
      <ul className="dev-jeux">
        {catalogue().map(({ module: { declaration: d }, exemple }) => (
          <li key={d.id}>
            <Link href={`/dev/mini-jeu/${d.id}`} className="dev-jeu" data-sol={trouverMiniJeu(d.id)?.sol ?? "ciel"}>
              <strong>{d.nom.fr}</strong>
              <span>{d.joueursMin} à {d.joueursMax} joueurs{exemple ? ", exemple" : ""}</span>
              <code>{d.id}</code>
            </Link>
          </li>
        ))}
      </ul>
      <p className="dev-texte">
        <Link href="/apercu">Aperçu des écrans</Link>, <Link href="/dev/composants">bibliothèque de composants</Link>
      </p>
    </main>
  );
}
