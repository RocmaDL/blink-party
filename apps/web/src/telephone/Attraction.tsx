"use client";

// Les attractions du plateau (Serre, Lunette, Pie, Cueillette) et le duel de dés. Un seul panneau : le nom du lieu en
// haut, ce qu’on y choisit au milieu, « Passer » et l’action en bas. Options, prix et refus viennent du serveur.

import { useState, type ReactNode } from "react";
import { dureeMs, LIBELLE_QUARTIER, type ActionAttendue, type AttractionPublique, type EtatPublic, type JoueurPublic, type OptionAttraction } from "@blink/shared";
import { Bouton, Icone, Ligne } from "../composants";
import { Blink, Piece, Pion } from "../da";
import { LaPie } from "../da/pie";
import { Pousse } from "../da/cases";
import { insecables, pluriel, sansArticle } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { choixPie, pommesRestantes, type Butin } from "./calculs-attraction";
import { CartePartie } from "./CartePartie";
import type { Cliche } from "./carte";
import { EcranAction, Tuile, useEnvoi, vibrer } from "./commun";
import { BoutonDe } from "./De3D";

/** Un prix, avec sa pièce : le même dessin partout. */
const Prix = ({ n }: { n: number }) => <span className="prix-tel"><Piece taille={22} />{n}</span>;

interface PropsAttraction {
  attraction: AttractionPublique;
  etat: EtatPublic;
  moi: JoueurPublic;
  montre: Cliche;
  /** La télé joue la scène : l’écran reste tel quel, sans bouton actif. */
  fige?: boolean;
}

interface PropsPanneau extends PropsAttraction {
  enCours: string | null;
  choisir: (option: string) => void;
  /** Le bouton « Passer », le même dans les quatre panneaux. */
  passer: ReactNode;
  cadre: (contenu: ReactNode, question?: { titre: string; sousTitre?: string }) => ReactNode;
}

export function Attraction(props: PropsAttraction) {
  const { attraction: a, etat, fige = false } = props;
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${a.id}:${a.cueillette?.cueillies ?? 0}:${fige}`);
  const choisir = (option: string) => {
    vibrer([15, 30, 40]);
    envoyer(option, { type: "choisir_attraction", option });
  };
  const passer = (
    <Bouton variante="secondaire" etat={enCours === "passer" ? "attente" : "repos"} disabled={enCours !== null || fige} onClick={() => choisir("passer")}>
      Passer
    </Bouton>
  );
  const cadre: PropsPanneau["cadre"] = (contenu, question) => (
    <EcranAction titre={question?.titre ?? a.nom} sousTitre={fige ? "Regarde la télé" : question ? question.sousTitre : insecables(a.consigne)} finA={fige ? null : a.finA} dureeMs={dureeMs(a.id === "cueillette" ? "cueillette_max" : "attraction_max")}>
      {contenu}
    </EcranAction>
  );
  const Panneau = PANNEAUX[a.id];
  return <Panneau {...props} fige={fige} enCours={enCours} choisir={choisir} passer={passer} cadre={cadre} />;
}

// ---------- La Serre ----------

function Serre({ attraction, moi, enCours, choisir, passer, cadre }: PropsPanneau) {
  const graine = attraction.options.find((o) => o.id === "graine");
  return cadre(
    <>
      <div className="halte">
        <svg className="halte__pousse" viewBox="-30 -30 60 48" aria-hidden="true">
          <ellipse cy={7} rx={20} ry={8} fill="var(--c-case-bleue)" stroke="var(--c-nuit)" strokeWidth={2.4} />
          <g transform="translate(0 6) scale(1.15)"><Pousse couleur={`var(--j-${moi.couleur})`} /></g>
        </svg>
        <p className="halte__phrase">{graine && !graine.disponible ? `${insecables(graine.raison ?? "Pas disponible")}.` : OBJET.graine.effet}</p>
      </div>
      <div className="duo duo--action">
        {passer}
        {graine && (
          <Bouton etat={enCours === "graine" ? "attente" : "repos"} disabled={!graine.disponible || enCours !== null} aria-label={`Acheter une Graine, ${pluriel(graine.prix ?? 0, "pièce", "pièces")}`} onClick={() => choisir("graine")}>
            Acheter<Prix n={graine.prix ?? 0} />
          </Bouton>
        )}
      </div>
    </>,
  );
}

// ---------- La Lunette ----------

function Lunette({ attraction, etat, moi, montre, enCours, choisir, passer, cadre }: PropsPanneau) {
  const [vise, setVise] = useState<string | null>(null);
  const libres = attraction.options.filter((o) => o.quartier && o.disponible);
  const option = libres.find((o) => o.quartier === vise);
  const prix = option?.prix ?? libres[0]?.prix ?? 0;
  const nom = option?.quartier && LIBELLE_QUARTIER[option.quartier];
  return cadre(
    <>
      <div className="halte__carte">
        <CartePartie
          etat={etat}
          montre={montre}
          moiId={moi.id}
          variante="petite"
          quartiers={libres.map((o) => ({ id: o.quartier!, nom: sansArticle(LIBELLE_QUARTIER[o.quartier!]) }))}
          quartierChoisi={vise}
          surQuartier={(id) => {
            if (enCours !== null) return;
            vibrer(10);
            setVise(id);
          }}
        />
      </div>
      <div className="duo duo--action">
        {passer}
        <Bouton etat={option && enCours === option.id ? "attente" : "repos"} disabled={!option || enCours !== null} aria-label={nom ? `Envoyer le Blink vers ${nom}, ${pluriel(prix, "pièce", "pièces")}` : "Envoyer le Blink"} onClick={() => option && choisir(option.id)}>
          Envoyer<Prix n={prix} />
        </Bouton>
      </div>
    </>,
  );
}

// ---------- La Pie ----------

function Pie({ attraction, etat, enCours, choisir, passer, cadre }: PropsPanneau) {
  const [butin, setButin] = useState<Butin | null>(null);
  const choix = choixPie(attraction.options);
  const c = choix.find((x) => x.butin === butin);
  if (!c) {
    return cadre(
      <>
        <div className="halte halte--pie"><LaPie className="halte__pie" /></div>
        <div className="offres" role="group" aria-label={"Que chiper\u00A0?"}>
          {choix.map((x) => (
            <Ligne
              key={x.butin}
              debut={<span className="halte__butin">{x.butin === "blink" ? <Blink largeur={56} /> : <Piece taille={48} />}</span>}
              titre={x.butin === "blink" ? "Un Blink" : "Des pièces"}
              detail={x.raison !== null ? insecables(x.raison) : (x.butin === "blink" ? undefined : `${plusGrosButin(x.victimes)}, gratuit`)}
              fin={x.prix > 0 ? <Prix n={x.prix} /> : undefined}
              desactivee={x.raison !== null || enCours !== null}
              surAppui={() => {
                vibrer(20);
                setButin(x.butin);
              }}
            />
          ))}
        </div>
        {passer}
      </>,
    );
  }
  return cadre(
    <>
      <div className="halte halte--pie"><LaPie className="halte__pie" /></div>
      <div className="cibles cibles--grandes" role="group" aria-label="Joueurs">
        {c.victimes.map((o) => <Victime key={o.id} option={o} butin={c.butin} joueur={etat.joueurs.find((j) => j.id === o.joueurId)} enCours={enCours} choisir={choisir} />)}
      </div>
      <div className="duo">
        {passer}
        <Bouton variante="secondaire" icone={<Icone nom="gauche" />} disabled={enCours !== null} onClick={() => setButin(null)}>Retour</Bouton>
      </div>
    </>,
    { titre: "À qui\u00A0?", sousTitre: c.butin === "blink" ? `Un Blink pour ${pluriel(c.prix, "pièce", "pièces")}` : plusGrosButin(c.victimes) },
  );
}

/** « 5 pièces » : le butin annoncé par le serveur chez la victime la mieux pourvue. */
const plusGrosButin = (victimes: readonly OptionAttraction[]): string => victimes.filter((o) => o.disponible && o.detail).map((o) => o.detail!).sort((a, b) => parseInt(b, 10) - parseInt(a, 10))[0] ?? "Des pièces";

function Victime({ option: o, butin, joueur: j, enCours, choisir }: { option: OptionAttraction; butin: Butin; joueur: JoueurPublic | undefined; enCours: string | null; choisir: (option: string) => void }) {
  if (!j) return null;
  const avoir = butin === "blink" ? pluriel(j.blinks, "Blink", "Blinks") : pluriel(j.pieces, "pièce", "pièces");
  return (
    <Tuile
      classe="cible"
      visuel={<Pion astre={j.astre} couleur={j.couleur} taille={56} vivant={false} estompe={!o.disponible} />}
      nom={j.pseudo}
      detail={o.disponible ? butin === "blink" ? <><Blink largeur={26} />{j.blinks}</> : <><Piece taille={18} />{j.pieces}</> : (o.raison ?? "Impossible")}
      etiquette={`${j.pseudo}, ${o.disponible ? avoir : (o.raison ?? "impossible")}`}
      eteinte={!o.disponible}
      attente={enCours === o.id}
      desactivee={!o.disponible || enCours !== null}
      surAppui={() => choisir(o.id)}
    />
  );
}

// ---------- La Cueillette ----------

function Cueillette({ attraction, fige = false, enCours, choisir, passer, cadre }: PropsPanneau) {
  const c = attraction.cueillette ?? { panier: 0, cueillies: 0, pommes: 6 };
  const restent = pommesRestantes(c);
  const garder = attraction.options.some((o) => o.id === "garder" && o.disponible) && c.panier > 0;
  return cadre(
    <>
      <div className="halte">
        <p className="panier" role="img" aria-label={`Dans ton panier\u00A0: ${pluriel(c.panier, "pièce", "pièces")}`}>
          <Piece taille={56} />
          <b>{c.panier}</b>
        </p>
        <div className="pommes" aria-hidden="true">
          {Array.from({ length: c.pommes }, (_, i) => <Pomme key={i} cueillie={i >= restent} />)}
        </div>
      </div>
      <div className="duo">
        {garder ? (
          <Bouton variante="secondaire" etat={enCours === "garder" ? "attente" : "repos"} disabled={enCours !== null || fige} onClick={() => choisir("garder")}>Je garde</Bouton>
        ) : (
          passer
        )}
        <Bouton etat={enCours === "cueillir" ? "attente" : "repos"} disabled={enCours !== null || fige} onClick={() => choisir("cueillir")}>{garder ? "Encore une" : "Cueillir"}</Bouton>
      </div>
    </>,
    { titre: attraction.nom, sousTitre: `${pluriel(restent, "pomme", "pommes")}, dont une véreuse` },
  );
}

function Pomme({ cueillie }: { cueillie: boolean }) {
  return (
    <svg className={cueillie ? "pommes__vide" : undefined} viewBox="-14 -17 28 31">
      <path d="M0-8.6C2.6-12.4 12.6-12 12.6-2 12.6 6 6.6 12.4 2.6 12.4 1.2 12.4 1 11.6 0 11.6S-1.2 12.4-2.6 12.4C-6.6 12.4-12.6 6-12.6-2-12.6-12-2.6-12.4 0-8.6Z" />
      {!cueillie && <path className="pommes__feuille" d="M0-9C0-13.4 3-16 7.4-15.6 7.4-11.4 4.4-8.8 0-9Z" />}
    </svg>
  );
}

const PANNEAUX: Record<AttractionPublique["id"], (p: PropsPanneau) => ReactNode> = { serre: Serre, lunette: Lunette, pie: Pie, cueillette: Cueillette };

// ---------- Le duel ----------

/** Pour les deux joueurs : le même dé qu’au début du tour. Le résultat se lit sur la télé, jamais ici. */
export function Duel({ action, etat, moi }: { action: Extract<ActionAttendue, { type: "duel" }>; etat: EtatPublic; moi: JoueurPublic }) {
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.adversaireId}:${action.deJaLance}`);
  const lui = etat.joueurs.find((j) => j.id === action.adversaireId);
  const lance = action.deJaLance;
  const parti = enCours !== null;
  const aLance = (j: JoueurPublic) => (j.id === moi.id ? lance || parti : etat.duel?.valeurs[j.id] !== undefined);
  return (
    <EcranAction titre={`Duel contre ${lui?.pseudo ?? "un joueur"}\u00A0: ${pluriel(action.mise, "pièce", "pièces")}`} sousTitre={lance ? "Regarde la télé" : "Le plus grand dé gagne"} finA={lance || parti ? null : (etat.duel?.finA ?? etat.phaseFinA)} dureeMs={dureeMs("duel_max")} centre>
      <div className="duel" role="img" aria-label={lui ? `${lui.pseudo}\u00A0: ${aLance(lui) ? "dé lancé" : "n’a pas encore lancé"}` : undefined}>
        {[moi, lui].map((j) => j && (
          <span key={j.id} className={`duel__joueur ${aLance(j) ? "duel__joueur--lance" : ""}`}>
            <Pion astre={j.astre} couleur={j.couleur} taille={84} vivant={false} />
            {aLance(j) && <span className="duel__coche"><Icone nom="coche" taille={22} /></span>}
          </span>
        ))}
      </div>
      {!lance && <BoutonDe nom="Lancer le dé du duel" parti={parti} surLancer={() => envoyer("de", { type: "lancer_de" })} />}
    </EcranAction>
  );
}
