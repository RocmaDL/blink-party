"use client";

// « Trait pour trait » au téléphone : choisir un mot et le dessiner au doigt, ou écrire ce qu’on reconnaît.

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageTrait, VueTelephoneTrait } from "@blink/shared";
import { BandeauTour, Choix, Clavier, EcranCentre, Gabarit, Icone, Minuteur } from "../../composants";
import { de, nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import { ajouterLettre, effacerLettre, lettreDeTouche } from "../ca-va-sauter/logique";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { Crayon } from "./crayon";
import { TeleFeuille } from "./feuille";
import { avecSignes, couperMot, lettresSeules, lireCases, nombreDeLettres, poserFrappe, type Usure } from "./logique";
import { TelephoneOutils } from "./outils";
import { lireTraits } from "./palette";
import "./telephone-trait.css";

type Vue<E extends VueTelephoneTrait["etape"]> = Extract<VueTelephoneTrait, { etape: E }>;
type Envoyer = (message: MessageTrait) => void;

/** Sans réponse du serveur au bout de ce temps, la réponse peut repartir. */
const SANS_REPONSE_MS = 2500;
const points = (n: number) => `${nombre(n)}\u00a0${Math.abs(n) > 1 ? "points" : "point"}`;

export function Telephone({ vue, etat, envoyer, joueur, maintenant }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneTrait>(vue, ["intro", "choix", "passe", "dessine", "devine", "revelation", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Trait pour trait" note="Chacun son tour au crayon.">
        <p>{v?.regle ?? "L’un dessine au doigt, les autres écrivent le mot qu’ils reconnaissent."}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? "Le dessin le mieux deviné repasse à la télé." : v.issue.departage}>
        <p><b>{points(v.points)}</b></p>
      </EcranCentre>
    );
  }

  const artiste = etat.joueurs.find((j) => j.id === v.dessinateurId);
  const nom = artiste?.pseudo ?? "Un joueur";
  if (v.etape === "revelation") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} />
        <EcranCentre
          surtitre="Le mot était"
          titre={<span className="tpt-tel-mot" style={{ ["--taille" as string]: `${tailleMot(v.mot.length)}px` }}>{v.mot}</span>}
          geant={v.gain > 0 ? signe(v.gain) : "0"}
          note={v.essai ? "C’était l’essai\u00a0: rien ne compte." : `Tu es ${rangOrdinal(v.rang)}, avec ${points(v.points)}.`}
        >
          <p>{v.dessinateurId === joueur.id ? (v.gain > 0 ? "Ton dessin a parlé." : "Personne ne l’a trouvé.") : v.gain > 0 ? `Bien vu. Dessin\u00a0: ${nom}` : `Dessin\u00a0: ${nom}`}</p>
        </EcranCentre>
      </>
    );
  }
  if (v.etape === "passe") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} />
        <EcranCentre titre={v.dessinateurId === joueur.id ? "Tu passes ton tour" : `${nom} passe son tour`} note="Aucun mot choisi à temps." />
      </>
    );
  }
  if (v.etape === "choix") {
    if (v.mots) return <TelephoneChoix key={`${v.essai}-${v.tour}`} v={v} mots={v.mots} envoyer={envoyer} maintenant={maintenant} />;
    return (
      <>
        <BandeauTour joueur={artiste} moi={false} />
        <EcranCentre surtitre={v.titre} titre={`${nom} choisit un mot`} note="Ton clavier arrive.">
          <p>Tu verras le dessin ici et à la télé. Écris ce que tu reconnais.</p>
        </EcranCentre>
      </>
    );
  }
  if (v.etape === "dessine") return <TelephoneDessin key={`${v.essai}-${v.tour}`} v={v} envoyer={envoyer} maintenant={maintenant} />;
  if (v.trouve !== null) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre variante="envoye" joueur={joueur} surtitre={v.dernier && avecSignes(v.cases, v.dernier.mot)} titre={`Trouvé, ${rangOrdinal(v.trouve)}\u00a0!`} geant={v.gain > 0 ? signe(v.gain) : undefined} note={`Pas un mot aux autres\u00a0: ${nom} dessine encore.`} />
      </>
    );
  }
  return <TelephoneDevine key={`${v.essai}-${v.tour}`} v={v} nom={nom} envoyer={envoyer} maintenant={maintenant} />;
}

/** Le mot tient sur une ligne à 360 px, jusqu’à 20 lettres. */
const tailleMot = (n: number) => (n <= 9 ? 30 : n <= 12 ? 25 : n <= 15 ? 20 : 17);
/** À côté de « À toi ! », dans le bandeau : 190 px à 360 px de large. */
const tailleMotBandeau = (n: number) => Math.min(26, Math.floor(280 / n));

// ---------- Choisir ----------

const NIVEAUX = ["Facile", "Moyen", "Difficile"];

function TelephoneChoix({ v, mots, envoyer, maintenant }: { v: Vue<"choix">; mots: readonly string[]; envoyer: Envoyer; maintenant: () => number }) {
  const [choix, setChoix] = useState<number | null>(null);
  useEffect(() => {
    // Absent de Safari : l’écran qui change suffit alors.
    // Android ne le permet qu’après un premier toucher : le joueur en a déjà fait au salon.
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([70, 50, 70]);
  }, []);
  useEffect(() => {
    if (choix === null) return;
    const id = window.setTimeout(() => setChoix(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [choix]);
  return (
    <>
      <BandeauTour moi consigne="Choisis un mot, sans le dire" />
      <Gabarit
        variante="plein"
        consigne={v.essai ? "Un dessin pour essayer\u00a0: trois mots faciles." : "Tu vas le dessiner, les autres devront l’écrire."}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={<p>Sans choix, tu passes ton tour.</p>}
      >
        <Choix
          variante="cartes"
          colonnes={1}
          etiquette="Ton mot"
          options={mots.map((mot, i) => ({ valeur: i, libelle: mot, detail: v.essai ? undefined : NIVEAUX[i] }))}
          valeur={choix}
          verrouille={choix !== null}
          surChoix={(i) => {
            setChoix(i);
            envoyer({ tour: v.tour, choix: i });
          }}
        />
      </Gabarit>
    </>
  );
}

// ---------- Dessiner ----------

function TelephoneDessin({ v, envoyer, maintenant }: { v: Vue<"dessine">; envoyer: Envoyer; maintenant: () => number }) {
  const ecran = useRef<HTMLDivElement>(null);
  const feuille = useRef<HTMLDivElement>(null);
  const fond = useRef<HTMLCanvasElement>(null);
  const pointe = useRef<HTMLCanvasElement>(null);
  const crayon = useRef<Crayon | null>(null);
  const [couleur, setCouleur] = useState(0);
  const [taille, setTaille] = useState(1);
  const [etat, setEtat] = useState<{ traits: number; usure: Usure }>({ traits: v.traits.length, usure: "neuf" });
  /** Le dessin tel qu’il était à l’ouverture de l’écran : ensuite, c’est la feuille du téléphone qui fait foi. */
  const [depart] = useState(() => ({ tour: v.tour, traits: v.traits, debutA: v.finA - v.dureeMs }));

  const emettre = useRef(envoyer);
  useEffect(() => {
    emettre.current = envoyer;
  }, [envoyer]);

  useEffect(() => {
    if (!feuille.current || !fond.current || !pointe.current) return;
    const c = new Crayon({
      feuille: feuille.current,
      fond: fond.current,
      pointe: pointe.current,
      tour: depart.tour,
      traits: lireTraits(depart.traits),
      age: () => maintenant() - depart.debutA,
      emettre: (m) => emettre.current(m),
      surChange: setEtat,
    });
    crayon.current = c;
    return () => c.fermer();
  }, [depart, maintenant]);
  useEffect(() => {
    if (crayon.current) crayon.current.outil = { couleur, taille };
  }, [couleur, taille, depart, maintenant]);
  useEffect(() => {
    if (v.traits !== depart.traits) crayon.current?.reconcilier(lireTraits(v.traits));
  }, [v.traits, depart]);

  // Safari : seul un écouteur non passif empêche le zoom, la loupe, l’appui long et le retour arrière depuis le bord.
  // Les outils gardent leur appui : on ne bloque que ce qui part d’ailleurs.
  useEffect(() => {
    const el = ecran.current;
    if (!el) return;
    const bloquer = (e: Event) => {
      const surOutil = e.type.startsWith("touch") && e.target instanceof Element && e.target.closest("button");
      if (e.cancelable && !surOutil) e.preventDefault();
    };
    const genres = ["touchstart", "touchmove", "contextmenu", "dblclick", "gesturestart", "selectstart"];
    genres.forEach((g) => el.addEventListener(g, bloquer, { passive: false }));
    return () => genres.forEach((g) => el.removeEventListener(g, bloquer));
  }, []);

  return (
    <div ref={ecran} className="tpt-dessin">
      <BandeauTour
        moi
        consigne={
          <span className="tpt-dessin__consigne">
            <span>Dessine</span>
            <b className="tpt-tel-mot" style={{ ["--taille" as string]: `${tailleMotBandeau(v.mot.length)}px` }}>{v.mot}</b>
          </span>
        }
      />
      <div className="tpt-dessin__haut">
        <div className="tpt-dessin__temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
        <p className="tpt-dessin__trouves" role="status"><Icone nom="coche" /> {v.trouves}<span className="sr-only"> ont trouvé</span> sur {v.sur}</p>
      </div>
      <div className="tpt-dessin__place">
        <div ref={feuille} className="tpt-dessin__feuille" role="img" aria-label={`Ta feuille\u00a0: ${pluriel(etat.traits, "trait", "traits")}. Le dessin se fait au doigt.`}>
          <canvas ref={fond} />
          <canvas ref={pointe} />
          {etat.usure !== "neuf" && (
            <p key={etat.usure} className={`tpt-dessin__usure${etat.usure === "use" ? " tpt-dessin__usure--reste" : ""}`} role="status">
              {etat.usure === "use" ? "Crayon usé\u00a0: annule un trait pour continuer." : "Crayon presque usé\u00a0: garde l’essentiel."}
            </p>
          )}
        </div>
      </div>
      <TelephoneOutils
        couleur={couleur}
        taille={taille}
        vide={etat.traits === 0}
        surCouleur={setCouleur}
        surTaille={setTaille}
        surAnnuler={() => crayon.current?.annuler()}
        surEffacer={() => crayon.current?.effacer()}
      />
    </div>
  );
}

// ---------- Deviner ----------

function TelephoneDevine({ v, nom, envoyer, maintenant }: { v: Vue<"devine">; nom: string; envoyer: Envoyer; maintenant: () => number }) {
  const { tour, dernier } = v;
  const total = nombreDeLettres(v.cases);
  const [frappe, setFrappe] = useState("");
  const [envoi, setEnvoi] = useState<{ mot: string; essai: number | null } | null>(null);
  const juge = dernier ? lettresSeules(dernier.mot) : null;
  const attend = envoi !== null && envoi.mot === frappe && envoi.essai === (dernier?.id ?? null);
  const manque = total - frappe.length;
  const peutEnvoyer = manque === 0 && !attend && frappe !== juge;

  /** Une réponse fausse s’efface à la lettre suivante. « Presque » reste : il n’y a qu’une lettre à changer. */
  const fausse = useRef<string | null>(null);
  useEffect(() => {
    fausse.current = dernier?.verdict === "faux" ? juge : null;
  }, [dernier, juge]);
  const lettre = useCallback((l: string) => setFrappe((f) => (f !== "" && f === fausse.current ? l : ajouterLettre(f, l, total))), [total]);
  const effacer = useCallback(() => setFrappe(effacerLettre), []);
  const proposer = useCallback(() => {
    if (!peutEnvoyer) return;
    envoyer({ tour, mot: frappe });
    setEnvoi({ mot: frappe, essai: dernier?.id ?? null });
  }, [peutEnvoyer, envoyer, tour, frappe, dernier]);

  useEffect(() => {
    if (!attend) return;
    const id = window.setTimeout(() => setEnvoi(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [attend]);

  // Clavier d’ordinateur.
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const l = lettreDeTouche(e.key);
      if (l) lettre(l);
      else if (e.key === "Backspace") effacer();
      // Une touche du jeu a le focus : Entrée la presse, elle n’envoie pas le mot.
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) proposer();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [lettre, effacer, proposer]);

  const tapees = poserFrappe(v.cases, frappe);
  const rangees = couperMot(v.cases, 12, 15);
  const plusLongue = Math.max(...rangees.map((r) => r.cases.length));
  return (
    <div className="tpt-devine">
      <BandeauTour variante="tous" moi consigne={`Devine le dessin ${de(nom)}${nom}`} />
      <div className="tpt-devine__haut">
        <div className="tpt-devine__dessin"><TeleFeuille traits={v.traits} etiquette={v.commence ? `Le dessin de ${nom}` : "Feuille blanche"} /></div>
        <div className="tpt-devine__cote">
          <p><b>{pluriel(total, "lettre", "lettres")}</b></p>
          <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
          <div className="tpt-devine__retour">
            {dernier && dernier.verdict !== "juste" && (frappe === juge || frappe === "") ? (
              <p key={dernier.id} role="status" data-verdict={dernier.verdict}>{dernier.verdict === "presque" ? <>Presque{"\u00a0"}! Une lettre à changer.</> : <><Icone nom="croix" /> Pas {dernier.mot}.</>}</p>
            ) : (
              <p>{attend ? "Envoyé…" : frappe === "" ? (v.commence ? "Écris le mot que tu reconnais." : `${nom} réfléchit.`) : manque > 0 ? `Encore ${pluriel(manque, "lettre", "lettres")}` : "Le compte y est\u00a0: envoie."}</p>
            )}
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">{frappe ? `Tu écris ${[...frappe].join(" ")}` : lireCases(v.cases)}</p>
      <div className="tpt-devine__cases" aria-hidden="true" data-verdict={dernier && frappe === juge ? dernier.verdict : undefined} key={dernier?.id ?? "aucun"} style={{ ["--n" as string]: plusLongue, ["--taille" as string]: `${plusLongue <= 8 ? 24 : plusLongue <= 10 ? 21 : plusLongue <= 12 ? 18 : 15}px` }}>
        {rangees.map((r) => (
          <div key={r.debut} className="tpt-devine__rangee">
            {r.cases.map((c, k) => {
              const tapee = tapees[r.debut + k];
              if (c.separateur) return <span key={k} className="tpt-case tpt-case--signe">{c.lettre}</span>;
              return <span key={k} className={tapee ? "tpt-case tpt-case--tapee" : c.lettre ? "tpt-case tpt-case--indice" : "tpt-case"}>{tapee ?? c.lettre}</span>;
            })}
          </div>
        ))}
      </div>
      <Clavier peutEnvoyer={peutEnvoyer} surLettre={lettre} surEffacer={effacer} surEnvoyer={proposer} />
    </div>
  );
}
