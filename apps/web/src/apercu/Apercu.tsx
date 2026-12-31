"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import type { ActionJoueur, Evenement } from "@blink/shared";
import { EcranTele } from "../tele/Tele";
import { Echelle } from "../tele/Echelle";
import { EcranTelephone } from "../telephone/EcranTelephone";
import { BandeauNavigateur } from "../telephone/BandeauNavigateur";
import { SCENARIOS, type ScenarioTel, type ScenarioTele } from "./scenarios";

function useMonte(): boolean {
  return useSyncExternalStore(() => () => undefined, () => true, () => false);
}

/** Trace lue par les vérifications automatiques, comme les envois du téléphone. */
function tracerPresentation(id: string, etat: string) {
  const f = window as Window & { __envois?: unknown[] };
  (f.__envois ??= []).push(["tele:presentation", { id, etat }]);
}

function ApercuTele({ s }: { s: ScenarioTele }) {
  const [etat, setEtat] = useState(s.etat);
  const { suite } = s;
  useEffect(() => {
    if (!suite) return;
    let fin = false;
    const passer = async () => {
      const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
      do await pause(300); while (!fin && document.querySelector(".chargement"));
      for (const [ms, suivant] of suite) {
        await pause(ms);
        if (fin) return;
        setEtat(suivant());
      }
    };
    void passer();
    return () => {
      fin = true;
    };
  }, [suite]);
  const [lot] = useState(() => s.evenements?.() ?? []);
  const [vue, setVue] = useState<unknown>(() => s.vue?.() ?? null);
  const { vueSuivante } = s;
  useEffect(() => {
    if (!vueSuivante) return;
    const id = setTimeout(() => setVue(vueSuivante[1]()), vueSuivante[0]);
    return () => clearTimeout(id);
  }, [vueSuivante]);
  const abonner = useCallback(
    (cb: (l: Evenement[]) => void) => {
      const id = setTimeout(() => cb(lot), 350);
      return () => clearTimeout(id);
    },
    [lot],
  );
  const maintenant = useCallback(() => Date.now(), []);
  const [jouesIds, setJoues] = useState<string[]>([]);
  return (
    <Echelle>
      <EcranTele
        etat={etat}
        evenements={lot.filter((e) => !jouesIds.includes(e.id))}
        confirmerJoues={(ids) => setJoues((j) => [...j, ...ids])}
        abonnerEvenements={abonner}
        maintenant={maintenant}
        urlPublique="http://192.168.1.20:3000"
        statut={s.statut ?? "connecte"}
        vueMiniJeu={s.vue ? { miniJeuId: etat?.miniJeu?.id ?? "compte-juste", vue } : null}
        onPresentation={tracerPresentation}
      />
    </Echelle>
  );
}

function ApercuTel({ s }: { s: ScenarioTel }) {
  const [etat, setEtat] = useState(s.etat);
  const [prive, setPrive] = useState(s.prive);
  const [erreur, setErreur] = useState(() => (s.erreur ? { code: "apercu", message: s.erreur, n: 1 } : null));
  const [vue] = useState(() => s.vue?.() ?? null);
  const maintenant = useCallback(() => Date.now(), []);
  const { repondre, refuser, suite, suitePrive, toucher } = s;
  useEffect(() => {
    const ids = [...(suite ?? []).map(([ms, suivant]) => setTimeout(() => setEtat(suivant), ms)), ...(suitePrive ?? []).map(([ms, suivant]) => setTimeout(() => setPrive(suivant), ms))];
    return () => ids.forEach(clearTimeout);
  }, [suite, suitePrive]);
  useEffect(() => {
    // Un appui après l’autre, dès que son bouton est là : chacun peut ouvrir ce que touche le suivant. En développement,
    // React monte deux fois, et un second passage annulerait le premier : seul le dernier montage appuie.
    const reste = [...(toucher ?? [])];
    const id = setInterval(() => {
      const bouton = [...document.querySelectorAll("button")].find((b) => (b.ariaLabel ?? b.textContent) === reste[0]);
      if (bouton) {
        bouton.click();
        reste.shift();
      }
      if (reste.length === 0) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [toucher]);
  const envoyer = useCallback<ComponentProps<typeof EcranTelephone>["envoyer"]>(
    (type, message) => {
      // Trace lue par les vérifications automatiques : un double appui ne doit envoyer qu’une action.
      const f = window as Window & { __envois?: unknown[] };
      (f.__envois ??= []).push([type, message]);
      // Comme au serveur, un réglage du lobby revient dans l’état : l’aperçu montre le choix qu’on vient de faire.
      if (type === "reglages") setEtat((e) => ({ ...e, reglages: { ...e.reglages, ...(message as Partial<typeof e.reglages>) } }));
      if (type === "action" && repondre) setTimeout(() => setPrive((p) => repondre(p, message as ActionJoueur)), 250);
      if (type === "action" && refuser) setTimeout(() => setErreur((e) => ({ code: "apercu", message: refuser, n: (e?.n ?? 0) + 1 })), 250);
    },
    [repondre, refuser],
  );
  return (
    <div className={s.bandeau ? "tel-pile" : undefined}>
      {s.bandeau && <BandeauNavigateur />}
      <EcranTelephone
        etat={s.sansEtat ? null : etat}
        prive={s.sansEtat ? null : prive}
        statut={s.statut ?? "connecte"}
        vueMiniJeu={vue ? { miniJeuId: etat?.miniJeu?.id ?? "compte-juste", vue } : null}
        erreur={erreur}
        envoyer={envoyer}
        rejoindre={() => undefined}
        maintenant={maintenant}
      />
    </div>
  );
}

export function Apercu({ id }: { id: string }): ReactNode {
  const monte = useMonte();
  const s = SCENARIOS[id];
  if (!s) return <main style={{ padding: 24 }}>Aperçu inconnu : {id}</main>;
  if (!monte) return null;
  return s.type === "tele" ? <ApercuTele s={s} /> : <ApercuTel s={s} />;
}
