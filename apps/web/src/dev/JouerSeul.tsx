"use client";

// Mode « jouer ce mini-jeu seul » (développement) : le VRAI module serveur du mini-jeu tourne dans le navigateur, piloté
// par `HoteLocal` (apps/server/src/mini-jeux/hote-local.ts) qui rejoue le cycle du moteur (intro, jeu, résultats,
// validation des messages et des vues, bots, déconnexions, minimum de joueurs). Les écrans sont les vrais : `HoteMiniJeu`
// pour la télé, `EcranTelephone` pour chaque téléphone simulé. Rien à lancer côté serveur.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EtatPrive } from "@blink/shared";
import { HoteLocal, RefusHoteLocal, type EtatHoteLocal, type ModuleMiniJeu } from "@serveur/mini-jeux/index.js";
import { privePour } from "../apercu/fixtures";
import { fixerVitesseHorloge } from "../mini-jeux/hotes/HoteIframe";
import { HoteMiniJeu, TransitionClin } from "../tele/MiniJeuTele";
import { EcranTelephone, type PropsEcranTelephone } from "../telephone/EcranTelephone";
import { useCompteARebours } from "../lib/horloge";
import { trouverModule } from "./catalogue-mini-jeux";
import { etatPublic } from "./etat-essai";

interface Reglages {
  joueurs: number;
  humains: number;
  graine: number;
  dejaJoue: boolean;
  /** Une manche pour de faux, comme la première fois dans une partie. */
  entrainement: boolean;
}

const VITESSES = [1, 2, 4] as const;
type Vitesse = (typeof VITESSES)[number];

/** Zone 1920 × 1080 de la télé, mise à l’échelle dans son conteneur (la télé réelle fait la même chose plein écran). */
function CadreTele({ largeur, children }: { largeur: number; children: React.ReactNode }) {
  const s = largeur / 1920;
  return (
    <div className="dev-ecran__cadre" style={{ width: largeur, height: 1080 * s }}>
      <div className="bp-tele" style={{ width: 1920, height: 1080, transform: `scale(${s})`, overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function Telephone({ id, hote, module, etat, votes, passer, vue, refus, scale }: { id: string; votes: readonly string[] | undefined; passer: (id: string) => void; hote: HoteLocal; module: ModuleMiniJeu; etat: EtatHoteLocal; vue: unknown; refus: { texte: string; n: number } | null; scale: number }) {
  const j = etat.joueurs.find((x) => x.id === id);
  const maintenant = useCallback(() => hote.maintenant(), [hote]);
  const pub = useMemo(() => etatPublic(module, etat, hote.maintenant(), votes), [module, etat, hote, votes]);
  const prive: EtatPrive = useMemo(() => privePour({ joueurId: id, actionAttendue: { type: "mini_jeu" }, estCapitaine: id === "j1" }), [id]);
  const envoyer: PropsEcranTelephone["envoyer"] = useCallback(
    (type, message) => {
      if (type === "passer") passer(id);
      if (type !== "miniJeu") return;
      try {
        hote.envoyer(id, (message as { message: unknown }).message);
      } catch (e) {
        if (!(e instanceof RefusHoteLocal)) throw e;
        window.dispatchEvent(new CustomEvent("dev-refus", { detail: { id, texte: e.message } }));
      }
    },
    [hote, id, passer],
  );
  if (!j) return null;
  return (
    <div className="dev-ecran__cadre" style={{ width: 390 * scale, height: 844 * scale }}>
      <div className="bp-tel" style={{ width: 390, height: 844, transform: `scale(${scale})` }}>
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
  const [passes, setPasses] = useState<string[]>([]);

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
        entrainement: reglages.entrainement,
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
  const passer = useCallback((id: string) => setPasses((p) => (p.includes(id) ? p : [...p, id])), []);
  // Tous les téléphones connectés veulent passer l’entraînement : comme le serveur, on arrête la manche.
  const enEssai = reglages.entrainement && etat?.sousPhase === "jeu";
  const unanimes = enEssai && passes.length > 0 && etat.joueurs.every((j) => !j.humain || !j.connecte || passes.includes(j.id));
  useEffect(() => {
    if (unanimes) hote?.forcerFin();
  }, [unanimes, hote]);

  if (!hote || !etat) {
    return (
      <div role="status">
        {journal.length > 0 ? journal.map((l) => <p key={l}>{l}</p>) : "Démarrage…"}
      </div>
    );
  }

  const votes = reglages.entrainement ? passes : undefined;
  const pub = etatPublic(module, etat, hote.maintenant(), votes);
  const humains = etat.joueurs.filter((j) => j.humain);
  const fini = etat.sousPhase === "termine" || etat.sousPhase === "annule";
  const pseudo = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? id;

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section aria-label="Commandes" className="dev-rangee">
        <strong className="dev-sous-titre">
          Phase{"\u00a0"}: {enEssai ? "entraînement" : etat.sousPhase} <Compte finA={etat.finA} maintenant={maintenant} />
        </strong>
        <span className="dev-rangee" role="group" aria-label="Vitesse de l’horloge">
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

      <div className="dev-ecrans">
        <div className="dev-ecran">
          <h2 className="dev-sous-titre">Télé</h2>
          <CadreTele largeur={880}>
            {etat.sousPhase === "intro" ? (
              <HoteMiniJeu etat={pub} vue={vueTele} maintenant={maintenant} />
            ) : fini ? (
              <TransitionClin etat={pub} maintenant={maintenant} />
            ) : (
              <HoteMiniJeu etat={pub} vue={vueTele} maintenant={maintenant} />
            )}
          </CadreTele>
        </div>
        {humains.map((j) => (
          <div key={j.id} className="dev-ecran">
            <h2 className="dev-sous-titre">
              Téléphone de {j.pseudo} {j.connecte ? "" : "(déconnecté)"}
            </h2>
            <Telephone id={j.id} hote={hote} module={module} etat={etat} votes={votes} passer={passer} vue={vuesTel[j.id] ?? null} refus={refus[j.id] ?? null} scale={0.8} />
          </div>
        ))}
      </div>

      <section aria-label="Classement final">
        <h2 className="dev-sous-titre">Classement</h2>
        {etat.classement ? (
          <ol style={{ margin: 0 }}>
            {etat.classement.map((id) => (
              <li key={id}>
                {pseudo(id)} ({id}){etat.joueurs.find((j) => j.id === id)?.parti ? ", parti en cours de jeu" : ""}
              </li>
            ))}
          </ol>
        ) : etat.sousPhase === "annule" ? (
          <p className="dev-texte">Tour annulé{"\u00a0"}: {etat.raisonAnnulation}</p>
        ) : (
          <p className="dev-texte dev-doux">Pas encore de classement.</p>
        )}
        {etat.faitsMarquants.map((f) => (
          <p key={f} className="dev-texte">{f}</p>
        ))}
      </section>

      <section aria-label="Journal" className="dev-journal">
        {journal.length === 0 ? "Journal vide\u00a0: le cœur y note les erreurs du jeu, les vues refusées et les débits dépassés." : journal.map((l, i) => <div key={i}>{l}</div>)}
      </section>
    </div>
  );
}


export function JouerSeul({ id }: { id: string }) {
  const entree = useMemo(() => trouverModule(id), [id]);
  if (!entree) {
    return (
      <main className="dev-page">
        <p>Mini-jeu inconnu{"\u00a0"}: {id}. <a href="/dev/mini-jeu">Voir la liste</a></p>
      </main>
    );
  }
  return <Page key={id} module={entree.module} />;
}

function Page({ module }: { module: ModuleMiniJeu }) {
  const d = module.declaration;
  const [reglages, setReglages] = useState<Reglages>(() => ({ joueurs: Math.max(d.joueursMin, Math.min(5, d.joueursMax)), humains: 2, graine: 12345, dejaJoue: false, entrainement: false }));
  const [saisie, setSaisie] = useState<Reglages>(reglages);
  const [vitesse, setVitesse] = useState<Vitesse>(1);
  // chaque relance remonte le banc : vues, refus et connexions de l’essai précédent ne réapparaissent pas
  const [essai, setEssai] = useState(0);
  const maj = <K extends keyof Reglages>(k: K, v: Reglages[K]) => setSaisie((s) => ({ ...s, [k]: v }));
  const lancer = (r: Reglages) => {
    setSaisie(r);
    setReglages({ ...r, humains: Math.min(r.humains, r.joueurs) });
    setEssai((n) => n + 1);
  };
  return (
    <main className="dev-page">
      <header className="dev-rangee" style={{ alignItems: "baseline" }}>
        <h1 className="dev-titre">{d.nom.fr}</h1>
        <code>{d.id}</code>
        <a href="/dev/mini-jeu">Autres mini-jeux</a>
      </header>
      <section aria-label="Réglages de la partie d’essai" className="dev-rangee" style={{ alignItems: "end" }}>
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
        <label className="dev-champ dev-champ--case">
          <input type="checkbox" checked={saisie.dejaJoue} onChange={(e) => maj("dejaJoue", e.target.checked)} />
          Déjà joué (rappel court)
        </label>
        <button type="button" className="dev-bouton" onClick={() => lancer(saisie)}>Appliquer et relancer</button>
        <button type="button" className="dev-bouton" aria-pressed={reglages.entrainement} onClick={() => lancer({ ...saisie, entrainement: !reglages.entrainement })}>Entraînement</button>
      </section>
      <Banc key={essai} module={module} reglages={reglages} vitesse={vitesse} onVitesse={setVitesse} relancer={() => setEssai((n) => n + 1)} />
    </main>
  );
}
