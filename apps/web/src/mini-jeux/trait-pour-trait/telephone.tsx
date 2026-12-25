"use client";

// « Trait pour trait » au téléphone : choisir un mot et le dessiner au doigt, ou écrire ce qu’on reconnaît.

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageTrait, VueTelephoneTrait } from "@blink/shared";
import { Choix, Clavier, EcranCentre, Gabarit, Icone, Minuteur, PionJoueur } from "../../composants";
import { nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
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
  const v = lireVue<VueTelephoneTrait>(vue, ["intro", "choix", "dessine", "devine", "revelation", "resultats"]);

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
      <EcranCentre surtitre="Le mot était" titre={<span className="tpt-tel-mot" style={{ ["--taille" as string]: `${tailleMot(v.mot.length)}px` }}>{v.mot}</span>} geant={v.gain > 0 ? signe(v.gain) : "0"} note={`Tu es ${rangOrdinal(v.rang)}, avec ${points(v.points)}.`}>
        <p>{v.dessinateurId === joueur.id ? (v.gain > 0 ? "Ton dessin a parlé." : "Personne ne l’a trouvé.") : v.gain > 0 ? `Bien vu. Dessin\u00a0: ${nom}` : `Dessin\u00a0: ${nom}`}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "choix") {
    if (v.mots) return <TelephoneChoix key={v.tour} v={v} mots={v.mots} envoyer={envoyer} maintenant={maintenant} />;
    return (
      <EcranCentre joueur={artiste} surtitre={v.titre} titre={`${nom} choisit son mot`} note="Ton clavier arrive.">
        <p>Tu verras le dessin ici et à la télé. Écris ce que tu reconnais.</p>
      </EcranCentre>
    );
  }
  if (v.etape === "dessine") return <TelephoneDessin key={v.tour} v={v} envoyer={envoyer} maintenant={maintenant} />;
  if (v.trouve !== null) {
    return (
      <EcranCentre variante="envoye" joueur={joueur} surtitre={v.essai && avecSignes(v.cases, v.essai.mot)} titre={`Trouvé, ${rangOrdinal(v.trouve)}\u00a0!`} geant={v.gain > 0 ? signe(v.gain) : undefined} note={`Pas un mot aux autres\u00a0: ${nom} dessine encore.`} />
    );
  }
  return <TelephoneDevine key={v.tour} v={v} nom={nom} artiste={artiste} envoyer={envoyer} maintenant={maintenant} />;
}

/** Le mot tient sur une ligne à 360 px, jusqu’à 20 lettres. */
const tailleMot = (n: number) => (n <= 9 ? 30 : n <= 12 ? 25 : n <= 15 ? 20 : 17);

// ---------- Choisir ----------

function TelephoneChoix({ v, mots, envoyer, maintenant }: { v: Vue<"choix">; mots: { mot: string; theme: string }[]; envoyer: Envoyer; maintenant: () => number }) {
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
    <Gabarit
      variante="plein"
      consigne={<b>À toi{"\u00a0"}! Choisis un mot, sans le dire.</b>}
      minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      bas={<p>Sans choix, ce sera le premier.</p>}
    >
      <Choix
        variante="cartes"
        colonnes={1}
        etiquette="Ton mot"
        options={mots.map((m, i) => ({ valeur: i, libelle: m.mot, detail: `${m.theme}, ${["facile", "moyen", "difficile"][i] ?? "au choix"}` }))}
        valeur={choix}
        verrouille={choix !== null}
        surChoix={(i) => {
          setChoix(i);
          envoyer({ tour: v.tour, choix: i });
        }}
      />
    </Gabarit>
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
      <div className="tpt-dessin__haut">
        <p className="tpt-dessin__mot"><span>Dessine</span> <b className="tpt-tel-mot" style={{ ["--taille" as string]: `${tailleMot(v.mot.length) - 3}px` }}>{v.mot}</b></p>
        <p className="tpt-dessin__trouves" role="status"><Icone nom="coche" /> {v.trouves}<span className="sr-only"> ont trouvé</span> sur {v.sur}</p>
      </div>
      <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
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

function TelephoneDevine({ v, nom, artiste, envoyer, maintenant }: { v: Vue<"devine">; nom: string; artiste: PropsMiniJeuTelephone["joueur"] | undefined; envoyer: Envoyer; maintenant: () => number }) {
  const { tour, essai } = v;
  const total = nombreDeLettres(v.cases);
  const [frappe, setFrappe] = useState("");
  const [envoi, setEnvoi] = useState<{ mot: string; essai: number | null } | null>(null);
  const juge = essai ? lettresSeules(essai.mot) : null;
  const attend = envoi !== null && envoi.mot === frappe && envoi.essai === (essai?.id ?? null);
  const manque = total - frappe.length;
  const peutEnvoyer = manque === 0 && !attend && frappe !== juge;

  /** Une réponse fausse s’efface à la lettre suivante. « Presque » reste : il n’y a qu’une lettre à changer. */
  const fausse = useRef<string | null>(null);
  useEffect(() => {
    fausse.current = essai?.verdict === "faux" ? juge : null;
  }, [essai, juge]);
  const lettre = useCallback((l: string) => setFrappe((f) => (f !== "" && f === fausse.current ? l : ajouterLettre(f, l, total))), [total]);
  const effacer = useCallback(() => setFrappe(effacerLettre), []);
  const proposer = useCallback(() => {
    if (!peutEnvoyer) return;
    envoyer({ tour, mot: frappe });
    setEnvoi({ mot: frappe, essai: essai?.id ?? null });
  }, [peutEnvoyer, envoyer, tour, frappe, essai]);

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
      <div className="tpt-devine__haut">
        <div className="tpt-devine__dessin"><TeleFeuille traits={v.traits} etiquette={v.commence ? `Le dessin de ${nom}` : "Feuille blanche"} /></div>
        <div className="tpt-devine__cote">
          <p className="tpt-devine__qui">{artiste && <span aria-hidden="true"><PionJoueur joueur={artiste} taille={28} /></span>}<span>{nom} {v.commence ? "dessine" : "réfléchit"}</span></p>
          <p><b>{v.theme}</b></p>
          <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
          <div className="tpt-devine__retour">
            {essai && essai.verdict !== "juste" && (frappe === juge || frappe === "") ? (
              <p key={essai.id} role="status" data-verdict={essai.verdict}>{essai.verdict === "presque" ? <>Presque{"\u00a0"}! Une lettre à changer.</> : <><Icone nom="croix" /> Pas {essai.mot}.</>}</p>
            ) : (
              <p>{attend ? "Envoyé…" : frappe === "" ? "Écris le mot que tu reconnais." : manque > 0 ? `Encore ${pluriel(manque, "lettre", "lettres")}` : "Le compte y est\u00a0: envoie."}</p>
            )}
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">{frappe ? `Tu écris ${[...frappe].join(" ")}` : lireCases(v.cases)}</p>
      <div className="tpt-devine__cases" aria-hidden="true" data-verdict={essai && frappe === juge ? essai.verdict : undefined} key={essai?.id ?? "aucun"} style={{ ["--n" as string]: plusLongue, ["--taille" as string]: `${plusLongue <= 8 ? 24 : plusLongue <= 10 ? 21 : plusLongue <= 12 ? 18 : 15}px` }}>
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
