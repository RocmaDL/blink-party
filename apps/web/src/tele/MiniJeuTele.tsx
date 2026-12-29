"use client";

import { useEffect } from "react";
import type { EtatPublic } from "@blink/shared";
import { Mira, Pion } from "../da";
import { useDepart } from "../lib/horloge";
import { jouerSon } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import { EssaiTele } from "./PresentationTele";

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
          <p className="clin__num">Clin d’œil n°{" "}{mj?.numero ?? etat.numeroClin ?? 1}</p>
          <h1 className="clin__nom">{mj?.nom ?? <>Un <span style={{ whiteSpace: "nowrap" }}>mini-jeu</span> arrive</>}</h1>
          <p className="clin__regle">{mj?.regle ?? "Tout le monde joue. Garde ton téléphone en main."}</p>
        </div>
        <div className="clin__equipe">
          {etat.joueurs.map((j, i) => (
            <Pion key={j.id} astre={j.astre} couleur={j.couleur} taille={168} delai={(i * 0.27) % 1} estompe={!j.connecte} />
          ))}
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
          {depart === null ? (
            <><span>Garde ton téléphone en main</span><Joueurs etat={etat} /></>
          ) : (
            <><span>{mod.departAuTelephone ? "Ça commence sur ton téléphone" : "Ça commence ici, à la télé"}</span><b key={depart} className="clin__depart">{depart}</b></>
          )}
        </div>
      </div>
    );
  }

  const entiere = mod.teleEntiere?.(vue) === true;
  return (
    <div className="hote-jeu tele-ecran--releve" style={{ background: "var(--c-releve)" }}>
      {sous === "entrainement" && <EssaiTele vote={mj.entrainement} bord={entiere} />}
      {!entiere && sous !== "entrainement" && <div className="hote-jeu__barre">
        <span className="clin__num" style={{ color: "var(--c-lampe)" }}>
          Clin d’œil n°{" "}{mj.numero}{" "}: {mj.nom}
        </span>
      </div>}
      <div className={entiere ? "hote-jeu__zone hote-jeu__zone--entiere" : "hote-jeu__zone"}>
        <mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} />
      </div>
    </div>
  );
}
