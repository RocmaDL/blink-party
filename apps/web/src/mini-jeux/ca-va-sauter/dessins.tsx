// Dessin commun à la télé et au téléphone : un mot avec les lettres imposées mises en valeur.
import { mettreEnValeur } from "./logique";
import "./sauter.css";

/** Le mot, avec les lettres imposées sur une étiquette claire. Lu en entier, d’un trait. */
export function Mot({ mot, lettres }: { mot: string; lettres: string }) {
  return (
    <>
      <span className="sr-only">{mot}</span>
      <span className="cvs-mot" aria-hidden="true">
        {mettreEnValeur(mot, lettres).map((m, i) => (m.cle ? <b key={i} className="cvs-mot__cle">{m.texte}</b> : <span key={i}>{m.texte}</span>))}
      </span>
    </>
  );
}
