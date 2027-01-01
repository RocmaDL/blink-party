"use client";

// Vue de secours de la télé : la table et son coffre sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer.
// Une seule scène, de l’arrivée du coffre au bilan : le coffre au milieu, la table debout dessous et, sur chaque tête, sa cloche,
// puis son geste et son gain. Aucun choix n’y paraît avant que sa cloche ne soit levée. La voix off est dans voix.ts : c’est la
// page qui la dit.

import type { CSSProperties, ReactNode } from "react";
import type { IdJoueur, MainPomme, VueTelePomme } from "@blink/shared";
import { classes, Classement, Colline, lettresMoyennes, Minuteur, type JoueurAffiche } from "../../composants";
import type { Regard } from "../../da";
import { insecables, pluriel, signe } from "../../lib/format";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DessinChoix, DessinCloche, DessinCoffre, DessinPiece, EnChocolat } from "./dessins";
import { gesteDe, humeurs, ISSUES, mainsOuvertes, type VueJeuTele } from "./logique";
import "./tele-pomme.css";

type JoueurDe = (id: IdJoueur) => JoueurAffiche & { id: string };

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTelePomme>(vue, ["intro", "jeu", "resultats"]);
  const joueurDe: JoueurDe = (id) => etat.joueurs.find((j) => j.id === id) ?? { id, pseudo: "Quelqu’un", astre: "caillou", couleur: "lune" };
  if (!v || v.etape === "intro") return <TeleIntro />;
  if (v.etape === "resultats") {
    // Personne n’a marqué : c’est la nouvelle, en grand, et le coffre reste plein à côté d’eux.
    const plein = !v.issue.gagnant;
    return (
      <div className="pom-tele-fin">
        <TeleTitre dessin={!plein && <DessinCoffre />} titre={plein ? "Personne n’a gagné de pièce" : "Pièces en chocolat"} />
        {plein && <span className="pom-tele-garde"><DessinCoffre /></span>}
        <Classement variante="ecran" issue={plein ? { ...v.issue, departage: null } : v.issue} lignes={v.classement.map((c) => ({ joueur: joueurDe(c.joueurId), valeur: c.pieces, detail: <span className="sr-only">{pluriel(c.rafles, "rafle", "rafles")}</span> }))} />
      </div>
    );
  }
  return <TeleScene key={`${v.entrainement}-${v.manche.numero}`} v={v} joueurDe={joueurDe} maintenant={maintenant} />;
}

/** Les trois fins possibles d’un coffre, comme les lots d’une machine à sous : ce que fait la table, et ce que ça donne. */
function TeleIntro() {
  return (
    <ul className="pom-tele-intro">
      {ISSUES.map(({ mains, quand, alors, suite }, i) => (
        <li key={quand} style={{ "--rang": i } as CSSProperties}>
          <span className="pom-tele-intro__mains">{mains.map((quoi, k) => <DessinChoix key={k} quoi={quoi} />)}</span>
          <span><span className="sr-only">{quand}{"\u00a0"}: </span><b>{alors}</b>{suite && <> {suite}</>}</span>
        </li>
      ))}
    </ul>
  );
}

/** Le titre de la scène, dessin devant. Sa taille suit sa longueur : le plus long pseudo tient sur une ligne. */
function TeleTitre({ dessin, titre, apres }: { dessin?: ReactNode; titre: string; apres?: ReactNode }) {
  return <h2 className="pom-tele-titre" style={{ "--signes": lettresMoyennes(titre) } as CSSProperties}>{dessin}<span>{titre}</span>{apres}</h2>;
}

/** Ils se surveillent du coin de l’œil ; `null` : un regard au coffre. Une table sur deux bouge à chaque seconde, jamais tous ensemble. */
const COINS_DE_L_OEIL: readonly (Regard | null)[] = ["droite", null, "gauche", "malin", "gauche", null, "droite"];
const RIEN: readonly MainPomme[] = [];

function TeleScene({ v, joueurDe, maintenant }: { v: VueJeuTele; joueurDe: JoueurDe; maintenant: () => number }) {
  const { mode, verdict, joueurs } = v;
  const restant = useFractionRestante(mode === "revelation" ? v.finA : null, v.dureeMs, maintenant);
  const secondes = useCompteARebours(mode === "choix" ? v.finA : null, maintenant) ?? 0;
  const mains = mode === "bilan" ? (verdict?.mains ?? RIEN) : mode === "revelation" ? mainsOuvertes(verdict?.mains ?? RIEN, restant, v.dureeMs) : RIEN;
  const n = joueurs.length;
  const derniere = mode === "revelation" ? mains.at(-1) : undefined;
  /** Rien n’est sorti du coffre : il reste là, plein, et personne n’a de gain à montrer. */
  const garde = verdict?.reste === v.coffre;

  const regards = humeurs(mains);
  const mots = new Map<IdJoueur, ReactNode>();
  joueurs.forEach(({ joueurId, pieces }, i) => {
    const choisi = v.ontChoisi.includes(joueurId);
    if (mode === "choix") {
      // Choisi : il regarde ailleurs, l’air de rien.
      const coin = choisi ? (i < n / 2 ? "haut-gauche" : "haut-droite") : COINS_DE_L_OEIL[(i * 3 + Math.floor((secondes + i) / 2)) % COINS_DE_L_OEIL.length];
      if (coin) regards.set(joueurId, coin);
      if (choisi) mots.set(joueurId, <><span className="sr-only">a choisi</span><TeleMain /></>);
    } else if (mode === "annonce") {
      // Au premier coffre, personne n’a rien : inutile de l’écrire.
      if (joueurs.some((j) => j.pieces > 0)) mots.set(joueurId, <TeleTotal n={pieces} />);
    } else {
      mots.set(joueurId, <TeleMain main={mains.find((x) => x.joueurId === joueurId)} pieces={mode === "bilan" && !garde ? pieces : undefined} />);
    }
  });

  return (
    <div className={classes("pom-tele", v.entrainement && "pom-tele--essai")} style={{ "--n": n } as CSSProperties}>
      {mode === "annonce" && <><p className="sr-only">Le coffre arrive</p><div className={classes(v.entrainement && "sr-only")}><TeleTitre titre={v.manche.titre} /></div></>}
      {mode === "choix" && (
        <>
          <p className="sr-only">Tout le monde joue</p>
          <p className="sr-only">{v.ontChoisi.length} sur {v.attendus}</p>
          <p className={v.entrainement ? "sr-only" : "pom-tele-repere"}>{v.manche.titre}</p>
          <TeleTitre dessin={<DessinChoix quoi="partage" />} titre={"Partager ou rafler\u00a0?"} apres={<DessinChoix quoi="rafle" />} />
          <div className="pom-tele-temps"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
        </>
      )}
      {mode === "revelation" && (
        <>
          <p className="sr-only">Les cloches se lèvent</p>
          <TeleTitre
            key={mains.length}
            dessin={derniere ? derniere.aChoisi && <DessinChoix quoi={derniere.choix} /> : <DessinCloche />}
            titre={derniere ? `${joueurDe(derniere.joueurId).pseudo} ${gesteDe(derniere)}` : "Qui a raflé\u00a0?"}
          />
        </>
      )}
      {mode === "bilan" && verdict ? (
        <>
          <TeleTitre key="bilan" dessin={mains.some((x) => x.aChoisi) ? <DessinChoix quoi={verdict.issue === "partage" ? "partage" : "rafle"} /> : <DessinCloche />} titre={verdict.titre} />
          <p className="pom-tele-detail">{insecables(verdict.detail)}</p>
          <TeleVol v={v} mains={mains} />
        </>
      ) : <p className="sr-only">{v.phrase}</p>}
      <div className={classes("pom-tele-butin", v.mode !== "annonce" && "pom-tele-butin--pose", v.mode === "bilan" && !garde && "pom-tele-butin--vide")}>
        <DessinCoffre />
        <p><b>{v.coffre}</b><span>{v.coffre > 1 ? "pièces" : "pièce"} dans le coffre</span></p>
      </div>
      <Colline
        joueurs={joueurs.map((j) => joueurDe(j.joueurId))}
        faits={new Set(mode === "bilan" ? mains.filter((x) => x.gain > 0).map((x) => x.joueurId) : v.ontChoisi)}
        // Ils regardent le coffre, puis celui dont la cloche se lève.
        vers={derniere ? (joueurs.findIndex((j) => j.joueurId === derniere.joueurId) + 0.5) / n : 0.5}
        regards={regards}
        mots={mots}
      />
    </div>
  );
}

function TeleTotal({ n }: { n: number }) {
  return <EnChocolat>{n}<span className="sr-only">{"\u00a0"}{n > 1 ? "pièces" : "pièce"} en chocolat</span></EnChocolat>;
}

/** Sur une tête : sa cloche ; levée, son geste ; au bilan, ce qu’il gagne et ce qu’il a. */
function TeleMain({ main, pieces }: { main?: MainPomme; pieces?: number }) {
  return (
    <>
      <span className={classes("pom-tele-main", !!main && "pom-tele-main--ouverte")}>
        {main && <span className="sr-only">{gesteDe(main)}</span>}
        {main?.aChoisi && <DessinChoix quoi={main.choix} />}
        <span className="pom-tele-cloche"><DessinCloche /></span>
      </span>
      {main && pieces !== undefined && (
        <>
          <span className={classes("pom-tele-gain", main.gain < 0 && "pom-tele-gain--perte", main.gain === 0 && "pom-tele-gain--nul")}>{main.gain === 0 ? "0" : signe(main.gain)}</span>
          <span className="pom-tele-total"><TeleTotal n={pieces} /></span>
        </>
      )}
    </>
  );
}

/** Les pièces sortent du coffre et tombent sur qui les gagne. À neuf et dix, une partie seulement : toutes ensemble, plus de 40 choses bougeraient. */
function TeleVol({ v, mains }: { v: VueJeuTele; mains: readonly MainPomme[] }) {
  const gagnants = mains.filter((x) => x.gain > 0).length;
  const auPlus = v.joueurs.length > 8 ? Math.min(6, Math.max(1, Math.floor(10 / Math.max(1, gagnants)))) : Infinity;
  return (
    <div className="pom-tele-vol" aria-hidden="true">
      {v.joueurs.flatMap(({ joueurId }, i) => {
        const gain = Math.min(auPlus, Math.max(0, mains.find((x) => x.joueurId === joueurId)?.gain ?? 0));
        return Array.from({ length: gain }, (_, k) => (
          <i key={`${joueurId}-${k}`} style={{ "--vers": `${Math.round((1728 * (i + 0.5)) / v.joueurs.length)}px`, "--delai": `${Math.round(200 + k * Math.min(80, 600 / gain))}ms` } as CSSProperties}><DessinPiece /></i>
        ));
      })}
    </div>
  );
}
