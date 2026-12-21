"use client";

// Calques Next de la télé pour l’introduction (règles, « Tous prêts ? ») et pour l’attente du dé d’ordre.
// Pendant la visite guidée, aucun calque : le plateau Godot est visible seul.

import type { CSSProperties } from "react";
import type { EtatPublic } from "@blink/shared";
import { Blink, De, Mira, Piece, Pion } from "../da";
import { useFractionRestante } from "../lib/horloge";
import { cartesPrets, DUREE_DE_ORDRE_MS, DUREE_PRETS_MS, DUREE_REGLES_MS, REGLES_TELE, TITRE_REGLES_TELE, type ReglesIllustrees } from "../lib/introduction";

function BarreTele({ finA, dureeMs, maintenant }: { finA: number | null; dureeMs: number; maintenant: () => number }) {
  const f = useFractionRestante(finA, dureeMs, maintenant);
  if (finA === null) return null;
  return (
    <div className="intro-barre" role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f * 100)}>
      <i style={{ transform: `scaleX(${f})` }} />
    </div>
  );
}

function Filant({ taille }: { taille: number }) {
  return (
    <svg viewBox="0 0 88 88" width={taille} height={taille} aria-hidden="true">
      <path d="M8 76 62 28" stroke="var(--c-lampe)" strokeWidth="6" strokeLinecap="round" opacity=".55" />
      <path d="M22 80 66 41" stroke="var(--c-lampe)" strokeWidth="4" strokeLinecap="round" opacity=".3" />
      <circle cx="66" cy="24" r="14" fill="var(--c-lampe)" />
    </svg>
  );
}

function Icone({ type }: { type: ReglesIllustrees["icone"] }) {
  switch (type) {
    case "de":
      return <De valeur={5} taille={88} />;
    case "piece":
      return <Piece taille={80} />;
    case "mira":
      return <Mira taille={88} />;
    case "blink":
      return <Blink largeur={88} />;
    case "filant":
      return <Filant taille={88} />;
  }
}

function ReglesTele({ etat, maintenant }: { etat: EtatPublic; maintenant: () => number }) {
  return (
    <div className="tele-ecran intro intro--regles">
      <h1 className="t-titre">{TITRE_REGLES_TELE}</h1>
      <ol className="intro__regles">
        {REGLES_TELE.map((r, i) => (
          <li key={r.icone} className="intro__regle" style={{ ["--i" as string]: i } as CSSProperties}>
            <span className="intro__icone"><Icone type={r.icone} /></span>
            <span className="intro__texte">{r.texte}</span>
          </li>
        ))}
      </ol>
      <BarreTele finA={etat.phaseFinA} dureeMs={DUREE_REGLES_MS} maintenant={maintenant} />
    </div>
  );
}

function PretsTele({ etat, maintenant }: { etat: EtatPublic; maintenant: () => number }) {
  const cartes = cartesPrets(etat);
  const nbPrets = cartes.filter((c) => c.pret).length;
  return (
    <div className="tele-ecran intro intro--prets">
      <h1 className="t-titre">Tous prêts{"\u00A0"}?</h1>
      <p className="t-consigne t-doux" role="status">{nbPrets} sur {cartes.length}{"\u00A0"}: appuie sur «{"\u00A0"}Je suis prêt{"\u00A0"}» sur ton téléphone</p>
      <ul className="intro__cartes">
        {cartes.map(({ joueur, pret }) => (
          <li key={joueur.id} className={`intro__carte ${pret ? "intro__carte--pret" : ""}`} style={{ ["--joueur" as string]: `var(--j-${joueur.couleur})` } as CSSProperties}>
            <Pion astre={joueur.astre} couleur={joueur.couleur} taille={96} vivant={false} />
            <span className="intro__pseudo">{joueur.pseudo}</span>
            <span className="intro__etat">
              {pret ? (
                <>
                  <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  Prêt
                </>
              ) : (
                "En attente"
              )}
            </span>
          </li>
        ))}
      </ul>
      <BarreTele finA={etat.phaseFinA} dureeMs={DUREE_PRETS_MS} maintenant={maintenant} />
    </div>
  );
}

/** Règles puis « Tous prêts ? » ; rien pendant la visite (le plateau Godot s’affiche seul). */
export function IntroductionTele({ etat, maintenant }: { etat: EtatPublic; maintenant: () => number }) {
  const etape = etat.introduction?.etape;
  if (etape === "regles") return <ReglesTele etat={etat} maintenant={maintenant} />;
  if (etape === "prets") return <PretsTele etat={etat} maintenant={maintenant} />;
  return null;
}

/** Calque « Qui joue en premier ? » : une carte par joueur, « lancé » d’après `aAgi`, compte à rebours. */
export function QuiJoueEnPremier({ etat, secondes, maintenant }: { etat: EtatPublic; secondes: number | null; maintenant: () => number }) {
  return (
    <div className="jeu-calque">
      <div className="tele-ecran intro intro--ordre">
        <h1 className="t-titre">Qui joue en premier{"\u00A0"}?</h1>
        <p className="t-consigne t-doux">Le plus haut commence. Lance ton dé sur ton téléphone.</p>
        <ul className="intro__cartes">
          {etat.joueurs.map((j) => (
            <li key={j.id} className={`intro__carte ${j.aAgi ? "intro__carte--pret" : ""}`} style={{ ["--joueur" as string]: `var(--j-${j.couleur})` } as CSSProperties}>
              <Pion astre={j.astre} couleur={j.couleur} taille={96} vivant={false} />
              <span className="intro__pseudo">{j.pseudo}</span>
              <span className="intro__etat">
                {j.aAgi ? (
                  <>
                    <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Lancé
                  </>
                ) : (
                  "Dé en cours…"
                )}
              </span>
            </li>
          ))}
        </ul>
        {secondes !== null && <span className="jeu__compte intro__compte" aria-label={`${secondes} secondes`}>{secondes}</span>}
        <BarreTele finA={etat.phaseFinA} dureeMs={DUREE_DE_ORDRE_MS} maintenant={maintenant} />
      </div>
    </div>
  );
}
