"use client";

// Les attractions du plateau (Serre, Lunette, Pie, Cueillette) et le duel de dés. Un seul panneau : le nom du lieu en
// haut, ce qu’on y choisit au milieu, « Passer » et l’action en bas. Options, prix et refus viennent du serveur.

import { useContext, useState, type ReactNode } from "react";
import { LIBELLE_QUARTIER, type ActionAttendue, type AttractionPublique, type EtatPublic, type JoueurPublic, type OptionAttraction } from "@blink/shared";
import { DemandeAction, Icone, Ligne, type ReponseDemande } from "../composants";
import { Blink, Piece, Pion } from "../da";
import { LaPie } from "../da/pie";
import { Pousse } from "../da/cases";
import { insecables, pluriel, sansArticle } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { choixPie, pommesRestantes, type Butin } from "./calculs-attraction";
import { CartePartie } from "./CartePartie";
import type { Cliche } from "./carte";
import { LienContexte, Prix, Tuile, useEnvoi, vibrer } from "./commun";
import { BoutonDe } from "./De3D";

interface PropsAttraction {
  attraction: AttractionPublique;
  etat: EtatPublic;
  moi: JoueurPublic;
  montre: Cliche;
  /** La télé joue la scène : l’écran reste tel quel, sans bouton actif. */
  fige?: boolean;
}

interface Question {
  titre?: string;
  phrase?: string;
  visuel?: ReactNode;
  /** Le gros bouton ; sans lui, la réponse est dans le contenu. */
  principal?: ReponseDemande;
  /** Remplace « Passer ». */
  secondaire?: ReponseDemande;
}

interface PropsPanneau extends PropsAttraction {
  enCours: string | null;
  choisir: (option: string) => void;
  /** Le gros bouton d’une option : son attente, et rien d’autre ne répond pendant ce temps. */
  reponse: (option: string, r: Pick<ReponseDemande, "libelle"> & Partial<ReponseDemande>) => ReponseDemande;
  cadre: (question: Question, contenu?: ReactNode) => ReactNode;
}

export function Attraction(props: PropsAttraction) {
  const { attraction: a, etat, fige = false } = props;
  const { enLigne } = useContext(LienContexte);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${a.id}:${a.cueillette?.cueillies ?? 0}:${fige}`);
  const choisir = (option: string) => {
    vibrer([15, 30, 40]);
    envoyer(option, { type: "choisir_attraction", option });
  };
  const reponse: PropsPanneau["reponse"] = (option, r) => ({
    surAppui: () => choisir(option),
    ...r,
    etat: enCours === option ? "attente" : "repos",
    desactivee: r.desactivee || enCours !== null || fige,
  });
  const cadre: PropsPanneau["cadre"] = (q, contenu) => (
    <DemandeAction
      cle={`${etat.tour}:${a.id}`}
      variante="serree"
      inerte={!enLigne || fige}
      titre={q.titre ?? a.nom}
      phrase={fige ? "Regarde la télé" : (q.phrase ?? insecables(a.consigne))}
      visuel={q.visuel}
      principal={q.principal}
      secondaire={q.secondaire ?? reponse("passer", { libelle: "Passer" })}
    >
      {contenu}
    </DemandeAction>
  );
  const Panneau = PANNEAUX[a.id];
  return <Panneau {...props} fige={fige} enCours={enCours} choisir={choisir} reponse={reponse} cadre={cadre} />;
}

// ---------- La Serre ----------

function Serre({ attraction, moi, reponse, cadre }: PropsPanneau) {
  const graine = attraction.options.find((o) => o.id === "graine");
  const prix = graine?.prix ?? 0;
  return cadre(
    {
      principal: graine && reponse("graine", { libelle: <>Acheter<Prix n={prix} /></>, etiquette: `Acheter une Graine, ${pluriel(prix, "pièce", "pièces")}`, desactivee: !graine.disponible }),
    },
    <div className="halte">
      <svg className="halte__pousse" viewBox="-30 -30 60 48" aria-hidden="true">
        <ellipse cy={7} rx={20} ry={8} fill="var(--c-case-bleue)" stroke="var(--c-nuit)" strokeWidth={2.4} />
        <g transform="translate(0 6) scale(1.15)"><Pousse couleur={`var(--j-${moi.couleur})`} /></g>
      </svg>
      <p className="halte__phrase">{OBJET.graine.effet}</p>
      {graine && !graine.disponible ? (
        <p className="halte__phrase halte__refus"><Icone nom="alerte" />{insecables(graine.raison ?? "Pas disponible")}.</p>
      ) : (
        <p className="halte__phrase halte__phrase--calme">Il te restera {pluriel(moi.pieces - prix, "pièce", "pièces")}.</p>
      )}
    </div>,
  );
}

// ---------- La Lunette ----------

function Lunette({ attraction, etat, moi, montre, enCours, reponse, cadre }: PropsPanneau) {
  const [vise, setVise] = useState<string | null>(null);
  const libres = attraction.options.filter((o) => o.quartier && o.disponible);
  const option = libres.find((o) => o.quartier === vise);
  const prix = option?.prix ?? libres[0]?.prix ?? 0;
  const nom = option?.quartier && LIBELLE_QUARTIER[option.quartier];
  return cadre(
    {
      phrase: nom ? `Le Blink part vers ${nom}. Il te restera ${pluriel(moi.pieces - prix, "pièce", "pièces")}.` : undefined,
      principal: reponse(option?.id ?? "", { libelle: <>Envoyer<Prix n={prix} /></>, etiquette: nom ? `Envoyer le Blink vers ${nom}, ${pluriel(prix, "pièce", "pièces")}` : "Envoyer le Blink", desactivee: !option }),
    },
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
    </div>,
  );
}

// ---------- La Pie ----------

function Pie({ attraction, etat, moi, enCours, reponse, cadre }: PropsPanneau) {
  const [butin, setButin] = useState<Butin | null>(null);
  const [vise, setVise] = useState<string | null>(null);
  const choix = choixPie(attraction.options);
  const c = choix.find((x) => x.butin === butin);
  if (!c) {
    return cadre(
      {},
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
                setVise(null);
              }}
            />
          ))}
        </div>
      </>,
    );
  }
  const option = c.victimes.find((o) => o.id === vise && o.disponible);
  const lui = option && etat.joueurs.find((j) => j.id === option.joueurId);
  const prise = c.butin === "blink" ? "un Blink" : (option?.detail ? insecables(option.detail) : "des pièces");
  return cadre(
    {
      titre: "À qui\u00A0?",
      phrase: c.butin === "blink" ? `Un Blink pour ${pluriel(c.prix, "pièce", "pièces")}. Il te restera ${pluriel(moi.pieces - c.prix, "pièce", "pièces")}.` : `${plusGrosButin(c.victimes)}, gratuit`,
      principal: reponse(option?.id ?? "", { libelle: lui ? <>Chiper {prise}{c.prix > 0 && <Prix n={c.prix} />}</> : "Choisis un joueur", etiquette: lui ? `Chiper ${prise} à ${lui.pseudo}${c.prix > 0 ? `, ${pluriel(c.prix, "pièce", "pièces")}` : ""}` : undefined, desactivee: !option }),
      secondaire: { libelle: "Retour", desactivee: enCours !== null, surAppui: () => setButin(null) },
    },
    <div className="cibles cibles--grandes" role="group" aria-label="Joueurs">
      {c.victimes.map((o) => <Victime key={o.id} option={o} butin={c.butin} joueur={etat.joueurs.find((j) => j.id === o.joueurId)} choisie={o.id === vise} bloque={enCours !== null} surAppui={() => setVise(o.id)} />)}
    </div>,
  );
}

/** « 5 pièces » : le butin annoncé par le serveur chez la victime la mieux pourvue. */
const plusGrosButin = (victimes: readonly OptionAttraction[]): string => victimes.filter((o) => o.disponible && o.detail).map((o) => o.detail!).sort((a, b) => parseInt(b, 10) - parseInt(a, 10))[0] ?? "Des pièces";

function Victime({ option: o, butin, joueur: j, choisie, bloque, surAppui }: { option: OptionAttraction; butin: Butin; joueur: JoueurPublic | undefined; choisie: boolean; bloque: boolean; surAppui: () => void }) {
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
      choisie={choisie}
      desactivee={!o.disponible || bloque}
      surAppui={surAppui}
    />
  );
}

// ---------- La Cueillette ----------

function Cueillette({ attraction, reponse, cadre }: PropsPanneau) {
  const c = attraction.cueillette ?? { panier: 0, cueillies: 0, pommes: 6 };
  const restent = pommesRestantes(c);
  const garder = attraction.options.some((o) => o.id === "garder" && o.disponible) && c.panier > 0;
  return cadre(
    {
      phrase: `${pluriel(restent, "pomme", "pommes")}, dont une véreuse\u00A0: elle vide ton panier.`,
      principal: reponse("cueillir", { libelle: garder ? "Encore une" : "Cueillir" }),
      secondaire: garder ? reponse("garder", { libelle: "Je garde" }) : undefined,
    },
    <div className="halte">
      <p className="panier" role="img" aria-label={`Dans ton panier\u00A0: ${pluriel(c.panier, "pièce", "pièces")}`}>
        <Piece taille={56} />
        <b>{c.panier}</b>
      </p>
      <div className="pommes" aria-hidden="true">
        {Array.from({ length: c.pommes }, (_, i) => <Pomme key={i} cueillie={i >= restent} />)}
      </div>
    </div>,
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
  const { enLigne } = useContext(LienContexte);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.adversaireId}:${action.deJaLance}`);
  const lui = etat.joueurs.find((j) => j.id === action.adversaireId);
  const lance = action.deJaLance;
  const parti = enCours !== null;
  const aLance = (j: JoueurPublic) => (j.id === moi.id ? lance || parti : etat.duel?.valeurs[j.id] !== undefined);
  return (
    <DemandeAction
      cle={`duel:${etat.tour}:${action.adversaireId}`}
      inerte={!enLigne}
      titre={lance ? "Regarde la télé" : undefined}
      phrase={`Duel contre ${lui?.pseudo ?? "un joueur"}\u00A0: ${pluriel(action.mise, "pièce", "pièces")}`}
      detail="Le plus grand dé gagne."
      visuel={
        <div className="duel" role="img" aria-label={lui ? `${lui.pseudo}\u00A0: ${aLance(lui) ? "dé lancé" : "n’a pas encore lancé"}` : "Duel"}>
          {[moi, lui].map((j) => j && (
            <span key={j.id} className={`duel__joueur ${aLance(j) ? "duel__joueur--lance" : ""}`}>
              <Pion astre={j.astre} couleur={j.couleur} taille={84} vivant={false} />
              {aLance(j) && <span className="duel__coche"><Icone nom="coche" taille={22} /></span>}
            </span>
          ))}
        </div>
      }
    >
      {!lance && <div className="demande-de"><BoutonDe nom="Lancer le dé du duel" parti={parti} surLancer={() => envoyer("de", { type: "lancer_de" })} /></div>}
    </DemandeAction>
  );
}
