// Dessins communs à la télé et au téléphone : les vies, et un mot avec les lettres imposées mises en valeur.
import { mettreEnValeur } from "./logique";
import "./sauter.css";

const COEUR = "M12 20.6 3.9 12.7a5.2 5.2 0 0 1 7.3-7.4l.8.8.8-.8a5.2 5.2 0 0 1 7.3 7.4Z";

/** Une vie. Vide : seulement le contour. */
export function Coeur({ vide = false }: { vide?: boolean }) {
  return (
    <svg className={vide ? "cvs-coeur cvs-coeur--vide" : "cvs-coeur"} viewBox="0 0 24 24" aria-hidden="true">
      <path d={COEUR} />
    </svg>
  );
}

/** Les vies d’un joueur, lues d’un seul mot par les lecteurs d’écran. */
export function Vies({ vies, className }: { vies: number; className?: string }) {
  return (
    <span className={className} role="img" aria-label={vies > 1 ? `${vies} vies` : `${vies} vie`}>
      {Array.from({ length: vies }, (_, i) => <Coeur key={i} />)}
    </span>
  );
}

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
