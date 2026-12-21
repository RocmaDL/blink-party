"use client";

// Mode « jouer ce mini-jeu seul » (développement) : le VRAI module serveur du mini-jeu tourne dans le navigateur, piloté
// par `HoteLocal` (apps/server/src/mini-jeux/hote-local.ts) qui rejoue le cycle du moteur (intro, jeu, résultats,
// validation des messages et des vues, bots, déconnexions, minimum de joueurs). Les écrans sont les vrais : `HoteMiniJeu`
// pour la télé, `EcranTelephone` pour chaque téléphone simulé. Rien à lancer côté serveur.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";
import { HoteLocal, RefusHoteLocal, type EtatHoteLocal, type ModuleMiniJeu } from "@serveur/mini-jeux/index.js";
import { etatBase, privePour } from "../apercu/fixtures";
import { fixerVitesseHorloge } from "../mini-jeux/hotes/HoteIframe";
import { HoteMiniJeu, TransitionClin } from "../tele/MiniJeuTele";
import { EcranTelephone, type PropsEcranTelephone } from "../telephone/EcranTelephone";
import { useCompteARebours } from "../lib/horloge";
import { trouverModule } from "./catalogue";

interface Reglages {
  joueurs: number;
  humains: number;
  graine: number;
  dejaJoue: boolean;
}

const VITESSES = [1, 2, 4] as const;
type Vitesse = (typeof VITESSES)[number];

const CSS = `
.dev-cadre-tel .tel { height: 100%; }
.dev-cadre-tel .tel__corps { min-height: 0; }
.dev-bouton { font: 600 15px system-ui, sans-serif; padding: 8px 12px; border-radius: 8px; border: 1px solid #6D78C8; background: #1C2A86; color: #FFF3D6; cursor: pointer; }
.dev-bouton[aria-pressed="true"] { background: #FFF3D6; color: #0E1652; }
.dev-bouton:disabled { opacity: .45; cursor: default; }
.dev-champ { display: grid; gap: 4px; font: 600 14px system-ui, sans-serif; color: #B9C2F0; }
.dev-champ input, .dev-champ select { font: 16px system-ui, sans-serif; padding: 6px 8px; width: 110px; border-radius: 6px; border: 1px solid #6D78C8; background: #0E1652; color: #FFF3D6; }
`;

function joueursPublics(e: EtatHoteLocal): JoueurPublic[] {
  return e.joueurs.map((j, i) => ({
    id: j.id,
    pseudo: j.pseudo,
    astre: j.astre as JoueurPublic["astre"],
    couleur: j.couleur as JoueurPublic["couleur"],
    estBot: !j.humain,
    connecte: j.connecte,
    position: null,
    pieces: 0,
    blinks: 0,
    nbObjets: 0,
    rang: i + 1,
    effets: [],
    aAgi: false,
    tourArrivee: 1,
  }));
}

function etatPublic(module: ModuleMiniJeu, e: EtatHoteLocal, maintenant: number): EtatPublic {
  const d = module.declaration;
  const sous = e.sousPhase === "jeu" || e.sousPhase === "resultats" ? e.sousPhase : "intro";
  const js = joueursPublics(e);
  return etatBase("mini_jeu", {
    sousPhase: sous,
    miniJeu: { id: d.id, nom: d.nom.fr, regle: d.regleEnUnePhrase.fr, numero: 1, sousPhase: sous },
    joueurs: js,
    classement: js.map((j) => j.id),
    phaseFinA: e.finA,
    maintenantServeur: maintenant,
  });
}

/** Zone 1920 × 1080 de la télé, mise à l’échelle dans son conteneur (la télé réelle fait la même chose plein écran). */
function CadreTele({ largeur, children }: { largeur: number; children: React.ReactNode }) {
  const s = largeur / 1920;
  return (
    <div style={{ width: largeur, height: 1080 * s, position: "relative", overflow: "hidden", borderRadius: 8, border: "1px solid #6D78C8" }}>
      <div className="bp-tele" style={{ width: 1920, height: 1080, position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `scale(${s})`, background: "var(--c-outremer)", overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function Telephone({ id, hote, module, etat, vue, refus, scale }: { id: string; hote: HoteLocal; module: ModuleMiniJeu; etat: EtatHoteLocal; vue: unknown; refus: { texte: string; n: number } | null; scale: number }) {
  const j = etat.joueurs.find((x) => x.id === id);
  const maintenant = useCallback(() => hote.maintenant(), [hote]);
  const pub = useMemo(() => etatPublic(module, etat, hote.maintenant()), [module, etat, hote]);
  const prive: EtatPrive = useMemo(() => privePour({ joueurId: id, actionAttendue: { type: "mini_jeu" }, estCapitaine: id === "j1" }), [id]);
  const envoyer: PropsEcranTelephone["envoyer"] = useCallback(
    (type, message) => {
      if (type !== "miniJeu") return;
      try {
        hote.envoyer(id, (message as { message: unknown }).message);
      } catch (e) {
        if (!(e instanceof RefusHoteLocal)) throw e;
        window.dispatchEvent(new CustomEvent("dev-refus", { detail: { id, texte: e.message } }));
      }
    },
    [hote, id],
  );
  if (!j) return null;
  const decale: CSSProperties = { width: 390 * scale, height: 844 * scale, position: "relative", borderRadius: 18, border: "2px solid #6D78C8", overflow: "hidden", flex: "none" };
  return (
    <div style={{ display: "grid", gap: 6, justifyItems: "center" }}>
      <div className="dev-cadre-tel" style={decale}>
        <div className="bp-tel" style={{ width: 390, height: 844, position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `scale(${scale})` }}>
          <EcranTelephone
            etat={pub}
            prive={prive}
            statut={j.connecte ? "connecte" : "reconnexion"}
            vueMiniJeu={vue === null || vue === undefined ? null : { miniJeuId: module.declaration.id, vue }}
            erreur={refus ? { code: "mini_jeu", message: refus.texte, n: refus.n } : null}
            envoyer={envoyer}
            rejoindre={() => undefined}
            maintenant={maintenant}
          />
        </div>
      </div>
    </div>
  );
}

function Compte({ finA, maintenant }: { finA: number | null; maintenant: () => number }) {
  const s = useCompteARebours(finA, maintenant);
  return <>{finA === null || s === null ? "" : `${s} s`}</>;
}

function Banc({ module, reglages, vitesse, onVitesse, relancer }: { module: ModuleMiniJeu; reglages: Reglages; vitesse: Vitesse; onVitesse: (v: Vitesse) => void; relancer: () => void }) {
  const [hote, setHote] = useState<HoteLocal | null>(null);
  const [etat, setEtat] = useState<EtatHoteLocal | null>(null);
  const [vueTele, setVueTele] = useState<unknown>(null);
  const [vuesTel, setVuesTel] = useState<Record<string, unknown>>({});
  const [journal, setJournal] = useState<string[]>([]);
  const [refus, setRefus] = useState<Record<string, { texte: string; n: number }>>({});
  const vitesseRef = useRef<Vitesse>(vitesse);
  const connectes = useRef<Record<string, boolean>>({});

  useEffect(() => {
    vitesseRef.current = vitesse;
    fixerVitesseHorloge(vitesse);
    // en quittant le banc, les vraies parties retrouvent le temps normal
    return () => fixerVitesseHorloge(1);
  }, [vitesse]);

  useEffect(() => {
    let h: HoteLocal;
    try {
      h = new HoteLocal({
        module,
        joueurs: reglages.joueurs,
        humains: reglages.humains,
        graine: reglages.graine,
        dejaJoue: reglages.dejaJoue,
        ecouteur: {
          vueTele: (v) => setVueTele(v),
          vueTelephone: (id, v) => {
            if (connectes.current[id] === false) return; // un téléphone déconnecté ne reçoit rien
            setVuesTel((a) => ({ ...a, [id]: v }));
          },
          changement: (e) => {
            for (const j of e.joueurs) connectes.current[j.id] = j.connecte;
            setEtat(e);
          },
          journal: (niveau, texte) => setJournal((l) => [...l.slice(-199), `${niveau === "info" ? "·" : niveau === "avertissement" ? "!" : "✗"} ${texte}`]),
        },
      });
    } catch (e) {
      const texte = `✗ ${e instanceof Error ? e.message : String(e)}`;
      queueMicrotask(() => setJournal([texte]));
      return;
    }
    const surRefus = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; texte: string }>).detail;
      setRefus((r) => ({ ...r, [d.id]: { texte: d.texte, n: (r[d.id]?.n ?? 0) + 1 } }));
    };
    window.addEventListener("dev-refus", surRefus);
    h.demarrer();
    setHote(h);
    let dernier = performance.now();
    const id = setInterval(() => {
      const t = performance.now();
      h.avancer((t - dernier) * vitesseRef.current);
      dernier = t;
    }, 50);
    return () => {
      clearInterval(id);
      window.removeEventListener("dev-refus", surRefus);
      h.detruire();
    };
  }, [module, reglages]);

  const maintenant = useCallback(() => hote?.maintenant() ?? Date.now(), [hote]);

  if (!hote || !etat) {
    return (
      <div role="status" style={{ padding: 16 }}>
        {journal.length > 0 ? journal.map((l) => <p key={l}>{l}</p>) : "Démarrage…"}
      </div>
    );
  }

  const pub = etatPublic(module, etat, hote.maintenant());
  const humains = etat.joueurs.filter((j) => j.humain);
  const fini = etat.sousPhase === "termine" || etat.sousPhase === "annule";
  const pseudo = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? id;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section aria-label="Commandes" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <strong style={{ fontSize: 16 }}>
          Phase : {etat.sousPhase} <Compte finA={etat.finA} maintenant={maintenant} />
        </strong>
        <span style={{ display: "flex", gap: 6 }} role="group" aria-label="Vitesse de l’horloge">
          {VITESSES.map((v) => (
            <button key={v} type="button" className="dev-bouton" aria-pressed={vitesse === v} onClick={() => onVitesse(v)}>
              ×{v}
            </button>
          ))}
        </span>
        <button type="button" className="dev-bouton" disabled={fini} onClick={() => hote.forcerFin()}>
          Forcer la fin de la phase
        </button>
        <button type="button" className="dev-bouton" onClick={relancer}>
          Relancer
        </button>
        {humains.map((j) => (
          <button key={j.id} type="button" className="dev-bouton" disabled={fini} onClick={() => (j.connecte ? hote.deconnecter(j.id) : hote.reconnecter(j.id))}>
            {j.connecte ? "Déconnecter" : "Reconnecter"} {j.pseudo}
          </button>
        ))}
      </section>

      <div style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 8 }}>
          <h2 style={{ margin: 0, font: "700 16px system-ui, sans-serif" }}>Télé</h2>
          <CadreTele largeur={880}>
            {etat.sousPhase === "intro" ? (
              <HoteMiniJeu etat={pub} vue={vueTele} maintenant={maintenant} secondes={null} />
            ) : fini ? (
              <TransitionClin etat={pub} />
            ) : (
              <TeleJeu etat={pub} vue={vueTele} maintenant={maintenant} finA={etat.finA} />
            )}
          </CadreTele>
        </div>
        {humains.map((j) => (
          <div key={j.id} style={{ display: "grid", gap: 8 }}>
            <h2 style={{ margin: 0, font: "700 16px system-ui, sans-serif" }}>
              Téléphone de {j.pseudo} {j.connecte ? "" : "(déconnecté)"}
            </h2>
            <Telephone id={j.id} hote={hote} module={module} etat={etat} vue={vuesTel[j.id] ?? null} refus={refus[j.id] ?? null} scale={0.8} />
          </div>
        ))}
      </div>

      <section aria-label="Classement final" style={{ fontSize: 16 }}>
        <h2 style={{ margin: "0 0 6px", font: "700 18px system-ui, sans-serif" }}>Classement</h2>
        {etat.classement ? (
          <ol style={{ margin: 0 }}>
            {etat.classement.map((id) => (
              <li key={id}>
                {pseudo(id)} ({id}){etat.joueurs.find((j) => j.id === id)?.parti ? ", parti en cours de jeu" : ""}
              </li>
            ))}
          </ol>
        ) : etat.sousPhase === "annule" ? (
          <p style={{ margin: 0 }}>Tour annulé : {etat.raisonAnnulation}</p>
        ) : (
          <p style={{ margin: 0, opacity: 0.7 }}>Pas encore de classement.</p>
        )}
        {etat.faitsMarquants.map((f) => (
          <p key={f} style={{ margin: "4px 0 0" }}>{f}</p>
        ))}
      </section>

      <section aria-label="Journal" style={{ fontSize: 14, fontFamily: "ui-monospace, monospace", maxHeight: 220, overflowY: "auto", background: "#080D3A", padding: 10, borderRadius: 8 }}>
        {journal.length === 0 ? "Journal vide : le cœur y note les erreurs du jeu, les vues refusées et les débits dépassés." : journal.map((l, i) => <div key={i}>{l}</div>)}
      </section>
    </div>
  );
}

/** Même écran que la télé pendant le jeu et les résultats (barre du haut + zone du jeu). */
function TeleJeu({ etat, vue, maintenant, finA }: { etat: EtatPublic; vue: unknown; maintenant: () => number; finA: number | null }) {
  const secondes = useCompteARebours(finA, maintenant);
  return <HoteMiniJeu etat={etat} vue={vue} maintenant={maintenant} secondes={secondes} />;
}

export function JouerSeul({ id }: { id: string }) {
  const entree = useMemo(() => trouverModule(id), [id]);
  if (!entree) {
    return (
      <main style={{ padding: 32 }}>
        <p>Mini-jeu inconnu : {id}. <a href="/dev/mini-jeu">Voir la liste</a></p>
      </main>
    );
  }
  return <Page key={id} module={entree.module} />;
}

function Page({ module }: { module: ModuleMiniJeu }) {
  const d = module.declaration;
  const [reglages, setReglages] = useState<Reglages>(() => ({ joueurs: Math.max(d.joueursMin, Math.min(5, d.joueursMax)), humains: 2, graine: 12345, dejaJoue: false }));
  const [saisie, setSaisie] = useState<Reglages>(reglages);
  const [vitesse, setVitesse] = useState<Vitesse>(1);
  // chaque relance remonte le banc : vues, refus et connexions de l’essai précédent ne réapparaissent pas
  const [essai, setEssai] = useState(0);
  const maj = <K extends keyof Reglages>(k: K, v: Reglages[K]) => setSaisie((s) => ({ ...s, [k]: v }));
  const appliquer = () => {
    setReglages({ ...saisie, humains: Math.min(saisie.humains, saisie.joueurs) });
    setEssai((n) => n + 1);
  };
  return (
    <main style={{ padding: 20, display: "grid", gap: 16, height: "100dvh", overflowY: "auto", boxSizing: "border-box", alignContent: "start" }}>
      <style>{CSS}</style>
      <header style={{ display: "flex", gap: 16, alignItems: "baseline", flexWrap: "wrap" }}>
        <h1 style={{ font: "800 26px var(--police-titre)", margin: 0 }}>{d.nom.fr} <span style={{ fontSize: 15, opacity: 0.7 }}>({d.id}, jouer seul)</span></h1>
        <a href="/dev/mini-jeu" style={{ fontSize: 15 }}>Autres mini-jeux</a>
      </header>
      <section aria-label="Réglages de la partie d’essai" style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "end" }}>
        <label className="dev-champ">
          Joueurs ({d.joueursMin} à {d.joueursMax})
          <input type="number" min={d.joueursMin} max={d.joueursMax} value={saisie.joueurs} onChange={(e) => maj("joueurs", Math.max(d.joueursMin, Math.min(d.joueursMax, Number(e.target.value) || d.joueursMin)))} />
        </label>
        <label className="dev-champ">
          Téléphones humains
          <input type="number" min={0} max={Math.min(4, saisie.joueurs)} value={saisie.humains} onChange={(e) => maj("humains", Math.max(0, Math.min(4, Number(e.target.value) || 0)))} />
        </label>
        <label className="dev-champ">
          Graine
          <input type="number" value={saisie.graine} onChange={(e) => maj("graine", Math.trunc(Number(e.target.value) || 0))} />
        </label>
        <label className="dev-champ" style={{ gridAutoFlow: "column", alignItems: "center", gap: 8 }}>
          <input type="checkbox" checked={saisie.dejaJoue} style={{ width: 20 }} onChange={(e) => maj("dejaJoue", e.target.checked)} />
          Déjà joué (rappel court)
        </label>
        <button type="button" className="dev-bouton" onClick={appliquer}>Appliquer et relancer</button>
      </section>
      <Banc key={essai} module={module} reglages={reglages} vitesse={vitesse} onVitesse={setVitesse} relancer={() => setEssai((n) => n + 1)} />
    </main>
  );
}
