"use client";

import { useEffect, useState } from "react";
import type { EtatPublic } from "@blink/shared";
import { Icone, Tetes } from "../composants";
import { useDepart } from "../lib/horloge";
import { dureeRotationMs } from "../lib/roue";
import { jouerSon } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import { EssaiTele } from "./PresentationTele";
import { JeuTire, RoueMiniJeu } from "./RoueMiniJeu";

/** La roue des mini-jeux, puis le titre de celui qui va se jouer : un œil blanc s’ouvre sur son sol, toute la table passe la tête en bas. */
export function TransitionClin({ etat, maintenant }: { etat: EtatPublic; maintenant: () => number }) {
  const mj = etat.miniJeu;
  // La dernière roue reçue est gardée : pendant que le rideau se ferme, l’état est déjà passé au mini-jeu.
  const [roue, setRoue] = useState(etat.roueMiniJeu);
  if (etat.roueMiniJeu && etat.roueMiniJeu.tireId !== roue?.tireId) setRoue(etat.roueMiniJeu);
  const tourne = Boolean(roue && roue.choix.length > 1);
  useEffect(() => {
    if (!tourne) jouerSon("mini_jeu_intro");
  }, [tourne]);
  const tire = roue?.choix.find((c) => c.id === roue.tireId);
  const id = tire?.id ?? mj?.id ?? "";
  const nom = tire?.nom ?? mj?.nom ?? "Un mini-jeu arrive";
  return (
    <div className="tele-ecran" data-sol="ciel">
      {roue && tourne ? (
        <RoueMiniJeu
          key={roue.tireId}
          roue={roue}
          pause={Boolean(etat.pause)}
          maintenant={maintenant}
          avant={<>
            <h1 className="clin__nom">Quel <span style={{ whiteSpace: "nowrap" }}>mini-jeu</span>{"\u00A0"}?</h1>
            <p className="clin__regle">{CONSIGNE}</p>
            <Tetes equipe={etat.joueurs} />
          </>}
          resultat={<JeuTire id={id} nom={nom} equipe={etat.joueurs} sorti />}
        />
      ) : <JeuTire id={id} nom={nom} equipe={etat.joueurs} />}
    </div>
  );
}

const CONSIGNE = "Tout le monde joue. Garde ton téléphone en main.";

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

/** Roue des mini-jeux jouée par Godot : la page n’en garde que le texte pour lecteurs d’écran, le jeu une fois la roue arrêtée. */
export function ClinParLePlateau({ etat, maintenant }: { etat: EtatPublic; maintenant: () => number }) {
  const arretA = etat.roueMiniJeu?.arretA ?? null;
  const [arretee, setArretee] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArretee(true), dureeRotationMs(arretA, maintenant()));
    return () => clearTimeout(t);
  }, [arretA, maintenant]);
  const tire = etat.roueMiniJeu?.choix.find((c) => c.id === etat.roueMiniJeu?.tireId);
  return (
    <div className="sr-only">
      <h1>Clin d’œil n°{" "}{etat.miniJeu?.numero ?? etat.numeroClin ?? 1}</h1>
      <p role="status">{arretee ? `${tire?.nom ?? etat.miniJeu?.nom ?? "Un mini-jeu arrive"}. ${CONSIGNE}` : ""}</p>
    </div>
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
