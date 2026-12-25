"use client";

// Banc d’écrans : un seul écran d’un mini-jeu (la télé ou un téléphone), à sa vraie taille, piloté par un programme.
// `npm run verifier-mini-jeu` l’ouvre dans un navigateur sans fenêtre (scripts/mini-jeu/navigateur.mjs) et mesure ce
// que voit le joueur. Le temps n’avance que sur commande : un écran se photographie sans se presser.
// Pour jouer à la main : /dev/mini-jeu/<id> (JouerSeul).

import { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { EtatPrive } from "@blink/shared";
import { Alea } from "@serveur/moteur/alea.js";
import { HoteLocal, RefusHoteLocal, type EtatHoteLocal, type ModuleMiniJeu } from "@serveur/mini-jeux/index.js";
import { privePour } from "../apercu/fixtures";
import { HoteMiniJeu } from "../tele/MiniJeuTele";
import { EcranTelephone, type PropsEcranTelephone } from "../telephone/EcranTelephone";
// Extension écrite : `Catalogue.tsx` et `catalogue.ts` ne diffèrent que par la casse, l’assembleur les confond.
import { trouverModule } from "./catalogue.ts";
import { etatPublic } from "./etat-essai";

/** Les plus longs pseudos permis (12 caractères) : le pire cas pour la mise en page. */
const PSEUDOS_LONGS = ["Maximilienne", "Bartholomeus", "Wilhelmina-W", "Mohammed-Amn", "Anne-Marieke", "Christabelle", "Guillaumette", "Emmanuelle-B"];

/** Ce que le programme de vérification peut demander à la page. */
export interface CommandesBanc {
  avancer(ms: number): void;
  /** Étape en cours, telle que la nomme la vue : `jeu/ecoute`. */
  etape(): string;
  /** Une question est-elle posée au téléphone de j1 ? */
  question(): boolean;
  /** j1 envoie ce que son bot enverrait, tout de suite. Rend le refus éventuel, ou `rien` s’il n’a rien à dire. */
  jouer(): string | null;
  /**
   * Montre les résultats comme si deux scores étaient égaux : la règle de départage s’affiche. Une partie jouée d’avance
   * tombe rarement sur une égalité. `false` : la vue des résultats n’a pas d’`issue`, l’écran ne peut pas être essayé.
   */
  egalite(): boolean;
  passer(): void;
}

declare global {
  interface Window {
    bancEcrans?: CommandesBanc;
  }
}

interface Reglages {
  cible: "tele" | "telephone";
  joueurs: number;
  graine: number;
}

function Banc({ module, reglages }: { module: ModuleMiniJeu; reglages: Reglages }) {
  const [hote, setHote] = useState<HoteLocal | null>(null);
  const [etat, setEtat] = useState<EtatHoteLocal | null>(null);
  const [vue, setVue] = useState<unknown>(null);
  const tele = reglages.cible === "tele";

  useEffect(() => {
    const h = new HoteLocal({
      module,
      joueurs: reglages.joueurs,
      humains: 1,
      graine: reglages.graine,
      ecouteur: {
        vueTele: (v) => tele && setVue(v),
        vueTelephone: (id, v) => !tele && id === "j1" && setVue(v),
        changement: (e) => {
          setHote(h);
          setEtat({ ...e, joueurs: e.joueurs.map((j, i) => ({ ...j, pseudo: PSEUDOS_LONGS[i] ?? j.pseudo })) });
        },
        journal: (niveau, texte) => (niveau === "erreur" ? console.error(texte) : undefined),
      },
    });
    h.demarrer();
    window.bancEcrans = {
      avancer: (ms) => h.avancer(ms),
      etape: () => {
        const v = h.derniereVue(tele ? "tele" : "j1") as Record<string, unknown> | null;
        // `mode` et `serie` : une variante du même écran (épreuve, dernière manche…) est un écran de plus à relire.
        return [h.etat().sousPhase, v?.["etape"], v?.["mode"], v?.["serie"]].filter((x) => typeof x === "string").join("/");
      },
      question: () => h.etat().sousPhase === "jeu" && module.bot.question(h.derniereVue("j1")) !== null,
      jouer: () => {
        const e = h.etat();
        const joueurs = e.joueurs.map((j) => ({ id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: j.connecte }));
        const [premiere] = [...module.bot.repondre({ vue: h.derniereVue("j1"), reponse: h.bonneReponse(), niveau: 1, joueur: joueurs[0]!, joueurs, alea: new Alea(reglages.graine), maintenant: h.maintenant(), finJeuA: h.finDuJeuA() ?? h.maintenant() })];
        if (!premiere) return "rien";
        try {
          h.envoyer("j1", premiere.message);
          return null;
        } catch (erreur) {
          if (erreur instanceof RefusHoteLocal) return erreur.message;
          throw erreur;
        }
      },
      egalite: () => {
        const v = h.derniereVue(tele ? "tele" : "j1") as { issue?: object } | null;
        if (!v?.issue) return false;
        setVue({ ...v, issue: { gagnant: true, departage: module.declaration.regleDepartage.fr } });
        return true;
      },
      passer: () => h.forcerFin(),
    };
    return () => {
      delete window.bancEcrans;
      h.detruire();
    };
  }, [module, reglages, tele]);

  const maintenant = useCallback(() => hote?.maintenant() ?? 0, [hote]);
  const prive: EtatPrive = useMemo(() => privePour({ joueurId: "j1", actionAttendue: { type: "mini_jeu" }, estCapitaine: true }), []);
  const envoyer: PropsEcranTelephone["envoyer"] = useCallback(
    (type, message) => {
      if (type === "miniJeu") hote?.envoyer("j1", (message as { message: unknown }).message);
    },
    [hote],
  );
  if (!hote || !etat) return null;
  const pub = etatPublic(module, etat, hote.maintenant());
  if (tele) {
    return (
      <div className="bp-tele" style={{ width: 1920, height: 1080, position: "relative", overflow: "hidden", background: "var(--c-outremer)" }}>
        <HoteMiniJeu etat={pub} vue={vue} maintenant={maintenant} />
      </div>
    );
  }
  return (
    <EcranTelephone
      etat={pub}
      prive={prive}
      statut="connecte"
      vueMiniJeu={vue === null ? null : { miniJeuId: module.declaration.id, vue }}
      erreur={null}
      envoyer={envoyer}
      rejoindre={() => undefined}
      maintenant={maintenant}
    />
  );
}

/** Ouvre le banc décrit par l’adresse : `?jeu=blind-test&cible=tele&joueurs=8&graine=1`. */
export function ouvrirBancEcrans(racine: HTMLElement): void {
  const p = new URLSearchParams(window.location.search);
  const entree = trouverModule(p.get("jeu") ?? "");
  if (!entree) throw new Error(`Mini-jeu inconnu\u00a0: ${p.get("jeu")}`);
  const reglages: Reglages = { cible: p.get("cible") === "tele" ? "tele" : "telephone", joueurs: Number(p.get("joueurs")), graine: Number(p.get("graine") ?? 1) };
  createRoot(racine).render(<Banc module={entree.module} reglages={reglages} />);
}
