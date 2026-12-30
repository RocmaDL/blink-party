"use client";

// « Trait pour trait » au téléphone : choisir un mot et le dessiner au doigt, ou écrire ce qu’on reconnaît.

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { MessageTrait, VueTelephoneTrait } from "@blink/shared";
import { Annonce, BandeauTour, Choix, classes, Clavier, EcranCentre, Gabarit, Icone, lettresMoyennes, Minuteur, PionJoueur, Presence, type JoueurAffiche } from "../../composants";
import { de, nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import { useApresLaTele } from "../apres-la-tele";
import { ajouterLettre, effacerLettre, lettreDeTouche } from "../ca-va-sauter/logique";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { Crayon } from "./crayon";
import { TeleFeuille } from "./feuille";
import { couperMot, ecrireReponse, lettresSeules, lireCases, nombreDeLettres, poserFrappe, type Usure } from "./logique";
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
      <EcranCentre variante="intro" titre="Trait pour trait" note="Regarde la télé">
        <span className="sr-only">{v?.regle ?? "L’un dessine au doigt, les autres écrivent le mot qu’ils reconnaissent."} Chacun son tour au crayon.</span>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
        <b>{points(v.points)}</b>
      </EcranCentre>
    );
  }

  const nom = etat.joueurs.find((j) => j.id === v.dessinateurId)?.pseudo ?? "Un joueur";
  const auCrayon = v.dessinateurId === joueur.id;
  if (v.etape === "revelation") return <TelephoneRevelation v={v} auCrayon={auCrayon} nom={nom} />;
  if (v.etape === "passe") {
    return (
      <EcranCentre regard={auCrayon ? "decu" : "haut"} titre={auCrayon ? "Tu passes ton tour" : `${nom} passe son tour`}>
        <span className={auCrayon ? undefined : "sr-only"}>Aucun mot choisi à temps.</span>
      </EcranCentre>
    );
  }
  if (v.etape === "choix") {
    if (v.mots) return <TelephoneChoix key={`${v.essai}-${v.tour}`} v={v} mots={v.mots} envoyer={envoyer} maintenant={maintenant} />;
    return (
      <EcranCentre regard="haut" titre={`${nom} choisit un mot`} note="Ton clavier arrive.">
        <span className="sr-only">{v.titre}. Tu verras le dessin ici et à la télé. Écris ce que tu reconnais.</span>
      </EcranCentre>
    );
  }
  if (v.etape === "dessine") return <TelephoneDessin key={`${v.essai}-${v.tour}`} v={v} joueur={joueur} envoyer={envoyer} maintenant={maintenant} />;
  if (v.trouve !== null) {
    return (
      <EcranCentre variante="envoye" coche surtitre={<span className="sr-only">{v.dernier && ecrireReponse(v.cases, v.dernier.mot)}</span>} titre={`Trouvé, ${rangOrdinal(v.trouve)}\u00a0!`} geant={v.gain > 0 ? signe(v.gain) : undefined} note="Pas un mot aux autres.">
        <span className="sr-only">{nom} dessine encore. On attend les autres.</span>
      </EcranCentre>
    );
  }
  return <TelephoneDevine key={`${v.essai}-${v.tour}`} v={v} nom={nom} joueur={joueur} envoyer={envoyer} maintenant={maintenant} />;
}

/** Le mot tombe d’abord à la télé, lettre par lettre : le téléphone retient son souffle. */
function TelephoneRevelation({ v, auCrayon, nom }: { v: Vue<"revelation">; auCrayon: boolean; nom: string }) {
  const montre = useApresLaTele(1700);
  if (!montre) return <EcranCentre regard="haut" geant="…" />;
  const morceau = Math.max(...v.mot.split(/[ ’-]/).map((m) => m.length));
  return (
    <EcranCentre
      key="montre"
      variante={v.gain > 0 ? "envoye" : "resultat"}
      surtitre={<span className="sr-only">Le mot était</span>}
      titre={<span className="tpt-tel-mot" style={{ "--n": morceau } as CSSProperties}>{v.mot}</span>}
      geant={v.gain > 0 ? signe(v.gain) : "Raté"}
      ton={v.gain > 0 ? "neutre" : "perte"}
      note={v.essai ? <span className="sr-only">C’était l’essai{"\u00a0"}: rien ne compte.</span> : <b>{points(v.points)}</b>}
    >
      {auCrayon && v.gain <= 0 ? "Personne ne l’a trouvé." : <span className="sr-only">{auCrayon ? "Ton dessin a parlé." : `Dessin\u00a0: ${nom}.`} {!v.essai && `Tu es ${rangOrdinal(v.rang)}.`}</span>}
    </EcranCentre>
  );
}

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
        consigne={<span className="sr-only">{v.essai ? "Un dessin pour essayer\u00a0: trois mots faciles." : "Tu vas le dessiner, les autres devront l’écrire."}</span>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={v.essai ? undefined : <p>Sans choix, tu passes ton tour.</p>}
      >
        <Choix
          variante="cartes"
          colonnes={1}
          etiquette="Ton mot"
          options={mots.map((mot, i) => ({ valeur: i, libelle: <span className="tpt-tel-choix">{mot}</span>, detail: v.essai ? undefined : NIVEAUX[i] }))}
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

/** « Presque usé » se dit une fois, puis s’en va. */
const DIT_MS = 4200;

/** En lettres moyennes : le mot sur une ligne, et sa plus longue ligne quand on le coupe au mieux entre deux mots. */
function largeurs(mot: string) {
  const long = (t: string) => lettresMoyennes(t.toLowerCase());
  return { "--n": long(mot), "--m": Math.min(long(mot), ...[...mot.matchAll(/[ -]/g)].map(({ index }) => Math.max(long(mot.slice(0, index)), long(mot.slice(index + 1))))) };
}

function TelephoneDessin({ v, joueur, envoyer, maintenant }: { v: Vue<"dessine">; joueur: JoueurAffiche; envoyer: Envoyer; maintenant: () => number }) {
  const ecran = useRef<HTMLDivElement>(null);
  const feuille = useRef<HTMLDivElement>(null);
  const fond = useRef<HTMLCanvasElement>(null);
  const pointe = useRef<HTMLCanvasElement>(null);
  const crayon = useRef<Crayon | null>(null);
  const [couleur, setCouleur] = useState(0);
  const [taille, setTaille] = useState(1);
  const [etat, setEtat] = useState<{ traits: number; usure: Usure }>({ traits: v.traits.length, usure: "neuf" });
  const [dit, setDit] = useState<Usure>("neuf");
  useEffect(() => {
    const id = window.setTimeout(() => setDit(etat.usure), DIT_MS);
    return () => window.clearTimeout(id);
  }, [etat.usure]);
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
          <>
            <span className="tpt-dessin__verbe">Dessine<span className="sr-only"> {v.mot}</span></span>
            <span role="status">
              <span className="tpt-dessin__trouves" aria-hidden="true"><Icone nom="coche" />{Array.from({ length: v.sur }, (_, i) => <i key={i} data-fait={i < v.trouves || undefined} />)}</span>
              <span className="sr-only">{v.trouves} sur {v.sur} ont trouvé</span>
            </span>
          </>
        }
      />
      <div className="tpt-dessin__temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <div className="tpt-dessin__place">
        <div className="tpt-dessin__carre">
          <b className="tpt-dessin__mot" style={largeurs(v.mot) as CSSProperties} aria-hidden="true">{v.mot}</b>
          {/* Quelqu’un a trouvé : il bondit. */}
          <span key={v.trouves} className="tpt-dessin__pion" aria-hidden="true"><PionJoueur joueur={joueur} regard="concentre" /></span>
          <div ref={feuille} className="tpt-dessin__feuille" role="img" aria-label={`Ta feuille\u00a0: ${pluriel(etat.traits, "trait", "traits")}. Le dessin se fait au doigt.`}>
            <canvas ref={fond} />
            <canvas ref={pointe} />
          </div>
          <div className="tpt-dessin__usure" role="status">
            <Presence>
              {etat.usure === "use" ? <Annonce titre="Crayon usé">Annule un trait pour continuer.</Annonce> : etat.usure === "presque" && dit !== "presque" ? <Annonce titre="Crayon presque usé">Garde l’essentiel.</Annonce> : null}
            </Presence>
          </div>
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

function TelephoneDevine({ v, nom, joueur, envoyer, maintenant }: { v: Vue<"devine">; nom: string; joueur: JoueurAffiche; envoyer: Envoyer; maintenant: () => number }) {
  const { tour, dernier } = v;
  const total = nombreDeLettres(v.cases);
  const juge = dernier ? lettresSeules(dernier.mot) : null;
  /** Page rechargée : la dernière réponse jugée revient dans ses cases. */
  const [frappe, setFrappe] = useState(juge ?? "");
  const [envoi, setEnvoi] = useState<{ mot: string; essai: number | null } | null>(null);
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
  /** Le retour reste jusqu’à la lettre suivante. « Juste » change d’écran. */
  const retour = dernier && dernier.verdict !== "juste" && frappe === juge ? dernier : null;
  return (
    <div className="tpt-devine">
      <BandeauTour variante="tous" moi consigne={<>Devine le mot<span className="sr-only">{`, dessin ${de(nom)}${nom}`}</span></>} />
      <div className="tpt-devine__temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <div className="tpt-devine__haut">
        <div className="tpt-devine__dessin"><TeleFeuille traits={v.traits} etiquette={v.commence ? `Le dessin ${de(nom)}${nom}` : "Feuille blanche"}>{!v.commence && <><i /><i /><i /></>}</TeleFeuille></div>
        <div className="tpt-devine__cote">
          <div className="tpt-devine__retour" role="status">
            {retour ? (
              <p key={retour.id}>{retour.verdict === "presque" ? <><b>Presque{"\u00a0"}!</b> Change une lettre.</> : <><b>Raté{"\u00a0"}!</b><span className="sr-only"> Ce n’est pas {ecrireReponse(v.cases, retour.mot)}.</span></>}</p>
            ) : attend ? (
              <p className="tpt-devine__attend"><i /><i /><i /><span className="sr-only">Envoyé…</span></p>
            ) : (
              <p className="sr-only">{frappe === "" ? (v.commence ? "Écris le mot que tu reconnais." : `${nom} réfléchit.`) : manque > 0 ? `Encore ${pluriel(manque, "lettre", "lettres")}` : "Le compte y est\u00a0: envoie."}</p>
            )}
          </div>
          <span key={retour?.id} className={classes("tpt-devine__pion", !!retour && `tpt-devine__pion--${retour.verdict}`)} aria-hidden="true"><PionJoueur joueur={joueur} regard={retour ? (retour.verdict === "presque" ? "surpris" : "decu") : attend || !v.commence ? "haut" : "gauche"} /></span>
        </div>
      </div>
      <p className="sr-only" role="status">{frappe ? `Tu écris ${[...frappe].join(" ")}` : lireCases(v.cases)}</p>
      <div className="tpt-devine__cases" aria-hidden="true" data-verdict={retour?.verdict} key={dernier?.id ?? "aucun"} style={{ "--n": plusLongue } as CSSProperties}>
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
