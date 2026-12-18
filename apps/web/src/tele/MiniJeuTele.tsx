"use client";

import { useEffect } from "react";
import type { EtatPublic } from "@blink/shared";
import { Mira, Pion } from "../da";
import { jouerSon } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";

/** Transition « Clin d’œil n° X » : le nom du mini-jeu, avant l’intro. */
export function TransitionClin({ etat }: { etat: EtatPublic }) {
  const mj = etat.miniJeu;
  useEffect(() => {
    jouerSon("mini_jeu_intro");
  }, []);
  return (
    <div className="tele-ecran tele-ecran--releve">
      <div className="clin">
        <div>
          <p className="clin__num">Clin d’œil n°{" "}{mj?.numero ?? 1}</p>
          <h1 className="clin__nom">{mj?.nom ?? "Un mini-jeu arrive"}</h1>
          {mj?.regle && <p className="clin__regle">{mj.regle}</p>}
        </div>
      </div>
    </div>
  );
}

function Joueurs({ etat }: { etat: EtatPublic }) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {etat.joueurs.map((j, i) => (
        <Pion key={j.id} astre={j.astre} couleur={j.couleur} taille={64} delai={(i * 0.27) % 1} estompe={!j.connecte} />
      ))}
    </div>
  );
}

/** Hôte du mini-jeu : intro (règle), jeu et résultats sont dessinés par le module du mini-jeu. */
export function HoteMiniJeu({
  etat,
  vue,
  maintenant,
  secondes,
}: {
  etat: EtatPublic;
  vue: unknown;
  maintenant: () => number;
  secondes: number | null;
}) {
  const mj = etat.miniJeu;
  const mod = mj ? trouverMiniJeu(mj.id) : null;
  const sous = mj?.sousPhase ?? etat.sousPhase ?? "intro";

  if (!mj) return <div className="tele-ecran tele-ecran--releve" />;

  if (!mod) {
    return (
      <div className="tele-ecran tele-ecran--releve">
        <div className="clin">
          <div>
            <p className="clin__num">Clin d’œil n°{" "}{mj.numero}</p>
            <h1 className="clin__nom">{mj.nom}</h1>
            <p className="clin__regle">{mj.regle}</p>
          </div>
          <div className="clin__cadre">Ce mini-jeu n’a pas encore de vue pour la Télé.</div>
        </div>
      </div>
    );
  }

  if (sous === "intro") {
    return (
      <div className="tele-ecran tele-ecran--releve">
        <div className="clin">
          <div>
            <p className="clin__num">Clin d’œil n°{" "}{mj.numero}</p>
            <h1 className="clin__nom">{mj.nom}</h1>
            <p className="clin__regle">{mj.regle}</p>
          </div>
          <div className="clin__cadre"><mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} /></div>
        </div>
        <div className="clin__bas">
          <Mira taille={120} />
          <span>Sur ton téléphone</span>
          <Joueurs etat={etat} />
        </div>
      </div>
    );
  }

  return (
    <div className="hote-jeu tele-ecran--releve" style={{ background: "var(--c-releve)" }}>
      <div className="hote-jeu__barre">
        <span className="clin__num" style={{ color: "var(--c-lampe)" }}>
          Clin d’œil n°{" "}{mj.numero}{" "}: {mj.nom}
        </span>
        {secondes !== null && sous === "jeu" && <span className={`jeu__compte ${secondes <= 5 ? "jeu__compte--urgent" : ""}`}>{secondes}</span>}
      </div>
      <div className="hote-jeu__zone">
        <mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} />
      </div>
    </div>
  );
}
