"use client";

// Introduction vue du téléphone : règles, « Tous prêts ? », visite guidée.

import type { EtatPublic, JoueurPublic, MessagesClient } from "@blink/shared";
import { Pion } from "../da";
import { DUREE_PRETS_MS, DUREE_REGLES_MS, decomptePrets, REGLES_TEL, suisPret, TITRE_REGLES_TEL } from "../lib/introduction";
import { Barre } from "./Ecrans";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

function BoutonPasser({ envoyer }: { envoyer: Envoyer }) {
  return (
    <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen intro-passer" onClick={() => envoyer("intro:passer", {})}>
      Passer l’introduction
    </button>
  );
}

export function IntroductionTel({
  etat,
  moi,
  capitaine,
  envoyer,
  maintenant,
}: {
  etat: EtatPublic;
  moi: JoueurPublic;
  capitaine: boolean;
  envoyer: Envoyer;
  maintenant: () => number;
}) {
  const etape = etat.introduction?.etape ?? "regles";
  const passer = capitaine ? <BoutonPasser envoyer={envoyer} /> : null;

  if (etape === "regles") {
    return (
      <div className="tel__corps ecran">
        <div className="tel__haut">
          <Barre finA={etat.phaseFinA} dureeMs={DUREE_REGLES_MS} maintenant={maintenant} />
          <h1>{TITRE_REGLES_TEL}</h1>
          <ul className="intro-regles">
            {REGLES_TEL.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        {passer && <div className="tel__bas">{passer}</div>}
      </div>
    );
  }

  if (etape === "prets") {
    const { prets, total } = decomptePrets(etat);
    const pret = suisPret(etat, moi.id);
    return (
      <div className="tel__corps ecran">
        <div className="tel__haut">
          <Barre finA={etat.phaseFinA} dureeMs={DUREE_PRETS_MS} maintenant={maintenant} />
          <h1>Tous prêts{"\u00A0"}?</h1>
          <p className="doux" aria-live="polite">{pret ? "En attente des autres" : "Appuie quand tu as lu les règles"}</p>
        </div>
        <div className="tel__bas">
          {pret ? (
            <p className="intro-decompte" role="status">{prets} sur {total} prêts</p>
          ) : (
            <button type="button" className="bp-bouton bp-bouton--large" onClick={() => envoyer("intro:pret", {})}>Je suis prêt</button>
          )}
          {passer}
        </div>
      </div>
    );
  }

  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <div className="tel__heros"><Pion astre={moi.astre} couleur={moi.couleur} taille={96} /></div>
        <h1>Regarde la télé</h1>
        <p className="doux">Visite du plateau</p>
      </div>
      {passer && <div className="tel__bas">{passer}</div>}
    </div>
  );
}
