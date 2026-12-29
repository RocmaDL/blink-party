"use client";

// Vue de secours de la télé : la table et son coffre sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer.
// Aucun choix n’y paraît avant que sa cloche ne soit levée. La voix off est dans voix.ts : c’est la page qui la dit.

import type { ReactNode } from "react";
import type { IdJoueur, VueTelePomme } from "@blink/shared";
import { BandeauTour, BlocTitre, Classement, Colonnes, ListeJoueurs, Minuteur, type JoueurAffiche } from "../../composants";
import { insecables, pluriel, signe } from "../../lib/format";
import { useFractionRestante } from "../../lib/horloge";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DessinChoix, DessinCloche, DessinCoffre } from "./dessins";
import { enPieces, gesteDe, ISSUES, mainsOuvertes, type VueJeuTele } from "./logique";
import "./tele-pomme.css";

type JoueurDe = (id: IdJoueur) => JoueurAffiche & { id: string };
type LigneTele = { statut?: string; valeur?: ReactNode; accent?: "aucun" | "partiel" | "fait" };
interface PropsTable {
  v: VueJeuTele;
  joueurDe: JoueurDe;
  maintenant: () => number;
}

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTelePomme>(vue, ["intro", "jeu", "resultats"]);
  const joueurDe: JoueurDe = (id) => etat.joueurs.find((j) => j.id === id) ?? { id, pseudo: "Quelqu’un", astre: "caillou", couleur: "lune" };
  if (!v || v.etape === "intro") {
    return (
      <ul className="pom-tele-intro">
        {ISSUES.map(({ mains, quand, alors }) => (
          <li key={quand}>
            <span className="pom-tele-intro__mains">{mains.map((quoi, i) => <DessinChoix key={i} quoi={quoi} />)}</span>
            <span><b>{quand}</b><br />{alors}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (v.etape === "resultats") {
    return <Classement variante="ecran" surtitre="Pièces en chocolat" issue={v.issue} lignes={v.classement.map((c) => ({ joueur: joueurDe(c.joueurId), detail: pluriel(c.rafles, "rafle", "rafles"), valeur: c.pieces }))} />;
  }
  const props = { v, joueurDe, maintenant };
  if (v.mode === "choix") return <TeleChoix {...props} />;
  if (v.mode === "revelation") return <TeleCloches key={`${v.entrainement}-${v.manche.numero}`} {...props} />;
  return <TeleCoffre {...props} />;
}

/** Le bandeau du tour, puis le sujet à gauche et les joueurs à droite. À sept ou huit, leurs lignes se serrent. */
function Table({ v, joueurDe, bandeau, image, surtitre, titre, sousTitre, minuteur, etiquette, large = false, ligneDe }: Pick<PropsTable, "v" | "joueurDe"> & {
  bandeau: ReactNode;
  image: ReactNode;
  surtitre?: string;
  titre: string;
  sousTitre?: string;
  minuteur?: ReactNode;
  etiquette: string;
  /** Plus de place à droite : le gain et le total tiennent à côté du plus long pseudo. */
  large?: boolean;
  ligneDe: (id: IdJoueur) => LigneTele;
}) {
  return (
    <div className="pom-tele">
      {bandeau}
      <Colonnes
        variante={large ? "classement" : "moities"}
        gauche={
          <div className="pom-tele-table">
            <BlocTitre surtitre={surtitre} titre={titre} media={<span className="pom-tele-image">{image}</span>} sousTitre={sousTitre && insecables(sousTitre)} />
            {minuteur}
          </div>
        }
        droite={<ListeJoueurs variante={v.joueurs.length > 6 ? "compacte" : "cartes"} etiquette={etiquette} lignes={v.joueurs.map(({ joueurId }) => ({ joueur: joueurDe(joueurId), ...ligneDe(joueurId) }))} />}
      />
    </div>
  );
}

/** Le coffre arrive, puis, une fois les cloches levées, le verdict et le compte de chacun. */
function TeleCoffre({ v, joueurDe }: PropsTable) {
  const { manche, verdict } = v;
  const serre = v.joueurs.length > 6;
  const total = (id: IdJoueur) => v.joueurs.find((j) => j.joueurId === id)?.pieces ?? 0;
  if (!verdict) {
    return (
      <Table
        v={v} joueurDe={joueurDe} etiquette="Pièces"
        bandeau={<BandeauTour variante="attente" consigne="Le coffre arrive" />}
        image={<DessinCoffre />} surtitre={manche.titre} titre={`${enPieces(v.coffre)} dans le coffre`} sousTitre={v.phrase}
        ligneDe={(id) => ({ valeur: enPieces(total(id)) })}
      />
    );
  }
  return (
    <Table
      v={v} joueurDe={joueurDe} etiquette="Gains et totaux" large
      bandeau={<BandeauTour variante="attente" consigne={`${manche.titre}, ${enPieces(v.coffre)}`} />}
      image={verdict.issue === "partage" ? <DessinChoix quoi="partage" /> : verdict.issue === "rafle" ? <DessinChoix quoi="rafle" /> : <DessinCoffre />}
      titre={verdict.titre} sousTitre={verdict.detail}
      ligneDe={(id) => {
        const main = verdict.mains.find((x) => x.joueurId === id);
        const gain = main?.gain ?? 0;
        const geste = main && (serre ? gesteDe(main) : <><span className="sr-only">{gesteDe(main)}</span><span className="pom-tele-signe">{main.aChoisi ? <DessinChoix quoi={main.choix} /> : <DessinCloche />}</span></>);
        return { valeur: <>{geste && <span className="pom-tele-geste">{geste}</span>}<span className={gain < 0 ? "pom-tele-gain pom-tele-perte" : "pom-tele-gain"}>{gain === 0 ? "0" : signe(gain)}</span><span className="pom-tele-total">{enPieces(total(id))}</span></>, accent: gain > 0 ? "partiel" : "aucun" };
      }}
    />
  );
}

/** Tout le monde joue : la télé dit qui a choisi, jamais quoi. */
function TeleChoix({ v, joueurDe, maintenant }: PropsTable) {
  return (
    <Table
      v={v} joueurDe={joueurDe} etiquette="Choix"
      bandeau={<BandeauTour variante="tous" repondu={v.ontChoisi.length} attendus={v.attendus} />}
      image={<DessinCloche />} surtitre={`${v.manche.titre}, ${enPieces(v.coffre)}`} titre={"Partager ou rafler\u00a0?"} sousTitre={v.phrase}
      minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      ligneDe={(id) => ({ accent: v.ontChoisi.includes(id) ? "fait" : "aucun" })}
    />
  );
}

/** Révélation : une cloche après l’autre, à l’heure du serveur. */
function TeleCloches({ v, joueurDe, maintenant }: PropsTable) {
  const ouvertes = mainsOuvertes(v.verdict?.mains ?? [], useFractionRestante(v.finA, v.dureeMs, maintenant), v.dureeMs);
  const derniere = ouvertes.at(-1);
  return (
    <Table
      v={v} joueurDe={joueurDe} etiquette="Choix dévoilés"
      bandeau={<BandeauTour variante="attente" consigne="Les cloches se lèvent" />}
      image={<span key={ouvertes.length}>{derniere?.aChoisi ? <DessinChoix quoi={derniere.choix} /> : <DessinCloche />}</span>}
      surtitre={`${v.manche.titre}, ${enPieces(v.coffre)}`}
      titre={derniere ? `${joueurDe(derniere.joueurId).pseudo} ${gesteDe(derniere)}` : "Qui a raflé\u00a0?"}
      ligneDe={(id) => {
        const main = ouvertes.find((x) => x.joueurId === id);
        return { statut: main && gesteDe(main), valeur: <span className="pom-tele-signe">{main?.aChoisi ? <DessinChoix quoi={main.choix} /> : <DessinCloche />}</span>, accent: !main ? "aucun" : main === derniere ? "fait" : "partiel" };
      }}
    />
  );
}
