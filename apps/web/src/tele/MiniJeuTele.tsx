"use client";

import { useEffect } from "react";
import type { EtatPublic } from "@blink/shared";
import { Annonce, Icone, Tetes } from "../composants";
import { useDepart } from "../lib/horloge";
import { jouerSon } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import { EssaiTele } from "./PresentationTele";

/** Le titre du mini-jeu : un œil blanc s’ouvre sur son sol, toute la table passe la tête en bas. */
export function TransitionClin({ etat }: { etat: EtatPublic }) {
  const mj = etat.miniJeu;
  useEffect(() => {
    jouerSon("mini_jeu_intro");
  }, []);
  return (
    <div className="tele-ecran" data-sol={(mj && trouverMiniJeu(mj.id)?.sol) || "ciel"}>
      <Annonce variante="carton" titre={mj?.nom ?? "Un mini-jeu arrive"} equipe={etat.joueurs} />
    </div>
  );
}

/** Godot joue ce mini-jeu, seul à l’écran : il ne reste ici que le texte pour lecteurs d’écran, et le bandeau de l’entraînement. */
export function MiniJeuParLePlateau({ etat, vue }: { etat: EtatPublic; vue: unknown }) {
  const phrase = (vue as { phrase?: unknown } | null)?.phrase;
  return (
    <>
      {etat.miniJeu?.sousPhase === "entrainement" && <EssaiTele vote={etat.miniJeu.entrainement} bord />}
      <div className="sr-only">
        <h1>{etat.miniJeu?.nom}</h1>
        <p role="status">{typeof phrase === "string" ? phrase : etat.miniJeu?.regle}</p>
      </div>
    </>
  );
}

/** Hôte du mini-jeu : intro (règle), entraînement, jeu et résultats sont dessinés par le module du mini-jeu. */
export function HoteMiniJeu({
  etat,
  vue,
  maintenant,
}: {
  etat: EtatPublic;
  vue: unknown;
  maintenant: () => number;
}) {
  const mj = etat.miniJeu;
  const mod = mj ? trouverMiniJeu(mj.id) : null;
  const sous = mj?.sousPhase ?? etat.sousPhase ?? "intro";
  const depart = useDepart({ sousPhase: sous, phaseFinA: etat.phaseFinA, pause: etat.pause }, maintenant);

  if (!mj) return <div className="tele-ecran tele-ecran--sol" />;

  if (!mod || sous === "intro") {
    const auTelephone = mod?.departAuTelephone === true;
    return (
      <div className="tele-ecran tele-ecran--sol" data-sol={mod?.sol ?? "ciel"}>
        <div className="clin">
          <h1 className="clin__nom" style={{ ["--lettres" as string]: mj.nom.length }}>{mj.nom}</h1>
          <p className="clin__regle">{mj.regle}</p>
          <div className="clin__scene">
            <div className="clin__cadre">{mod ? <mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} /> : "Ce mini-jeu n’a pas encore de vue pour la Télé."}</div>
            {/* 3, 2, 1 : l’œil cligne à chaque chiffre, et montre où ça commence. */}
            {depart !== null && (
              <p key={depart} className="clin__depart">
                {depart}
                <span className="clin__ou"><Icone nom={auTelephone ? "telephone" : "tele"} /></span>
                <span className="sr-only">{auTelephone ? "Ça commence sur vos téléphones" : "Ça commence ici, à la télé"}</span>
              </p>
            )}
          </div>
        </div>
        {/* À la place qu’elle avait sur le carton : le titre est monté, l’équipe n’a pas bougé. */}
        <Tetes equipe={etat.joueurs} />
      </div>
    );
  }

  const entiere = mod.teleEntiere?.(vue) === true;
  const essai = sous === "entrainement";
  return (
    <div className="hote-jeu" data-sol={mod.sol ?? "ciel"}>
      <h1 className="sr-only">{mj.nom}</h1>
      {essai && <EssaiTele vote={mj.entrainement} bord={entiere} />}
      <div className={essai && !entiere ? "hote-jeu__zone hote-jeu__zone--sous-essai" : "hote-jeu__zone"}>
        <mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} />
      </div>
    </div>
  );
}
