"use client";

// Introduction vue du téléphone : règles, « Tous prêts ? », visite guidée.

import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Bouton, Minuteur, PionJoueur } from "../composants";
import { Pion } from "../da";
import { cartesPrets, DUREE_PRETS_MS, DUREE_REGLES_MS, decomptePrets, REGLES_TEL, suisPret, TITRE_REGLES_TEL } from "../lib/introduction";
import { vibrer, type Envoyer } from "./commun";

export function IntroductionTel({ etat, moi, capitaine, envoyer, maintenant }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer; maintenant: () => number }) {
  const etape = etat.introduction?.etape ?? "regles";
  const passer = capitaine ? <Bouton variante="secondaire" taille="moyen" large onClick={() => envoyer("intro:passer", {})}>Passer l’introduction</Bouton> : null;
  const temps = (dureeMs: number) => <Minuteur finA={etat.phaseFinA} dureeMs={dureeMs} maintenant={maintenant} />;

  if (etape === "regles") {
    return (
      <div className="tel__corps attente">
        {temps(DUREE_REGLES_MS)}
        <div className="intro">
          <h1>{TITRE_REGLES_TEL}</h1>
          <ol className="intro-regles">
            {REGLES_TEL.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
        {passer && <div className="attente__bas">{passer}</div>}
      </div>
    );
  }

  if (etape === "prets") {
    const { prets, total } = decomptePrets(etat);
    const pret = suisPret(etat, moi.id);
    return (
      <div className="tel__corps attente">
        {temps(DUREE_PRETS_MS)}
        <div className="attente__centre">
          <h1>Tous prêts{"\u00A0"}?</h1>
          <div className="intro-prets">
            {cartesPrets(etat).map((c, i) => (
              <PionJoueur key={c.joueur.id} joueur={c.joueur} taille={56} coche={c.pret} statut={c.pret ? "prêt" : "pas encore prêt"} delai={(i * 0.37) % 1} />
            ))}
          </div>
          <p className="attente__phrase" role="status">{prets} sur {total} prêts</p>
        </div>
        <div className="attente__bas">
          {pret ? <p className="tel__statut">En attente des autres</p> : <Bouton large onClick={() => { vibrer(25); envoyer("intro:pret", {}); }}>Je suis prêt</Bouton>}
          {passer}
        </div>
      </div>
    );
  }

  return (
    <div className="tel__corps attente">
      <div className="attente__centre">
        <div className="vedette"><Pion astre={moi.astre} couleur={moi.couleur} taille={112} /></div>
        <h1>Regarde la télé</h1>
        <p className="attente__phrase">Visite du plateau</p>
      </div>
      {passer && <div className="attente__bas">{passer}</div>}
    </div>
  );
}
