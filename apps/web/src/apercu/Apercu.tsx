"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Evenement } from "@blink/shared";
import { EcranTele } from "../tele/Tele";
import { Echelle } from "../tele/Echelle";
import { EcranTelephone } from "../telephone/EcranTelephone";
import { BandeauNavigateur } from "../telephone/BandeauNavigateur";
import { SCENARIOS, type ScenarioTel, type ScenarioTele } from "./scenarios";

function useMonte(): boolean {
  return useSyncExternalStore(() => () => undefined, () => true, () => false);
}

function ApercuTele({ s }: { s: ScenarioTele }) {
  const [etat] = useState(s.etat);
  const [lot] = useState(() => s.evenements?.() ?? []);
  const [vue] = useState(() => s.vue?.() ?? null);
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
        vueMiniJeu={s.vue ? { miniJeuId: "compte-juste", vue } : null}
      />
    </Echelle>
  );
}

function ApercuTel({ s }: { s: ScenarioTel }) {
  const [etat] = useState(s.etat);
  const [prive] = useState(s.prive);
  const [vue] = useState(() => s.vue?.() ?? null);
  const maintenant = useCallback(() => Date.now(), []);
  return (
    <>
      {s.bandeau && <BandeauNavigateur />}
      <EcranTelephone
        etat={etat}
        prive={prive}
        statut={s.statut ?? "connecte"}
        vueMiniJeu={vue ? { miniJeuId: "compte-juste", vue } : null}
        erreur={null}
        envoyer={() => undefined}
        rejoindre={() => undefined}
        maintenant={maintenant}
      />
    </>
  );
}

export function Apercu({ id }: { id: string }): ReactNode {
  const monte = useMonte();
  const s = SCENARIOS[id];
  if (!s) return <main style={{ padding: 24 }}>Aperçu inconnu : {id}</main>;
  if (!monte) return null;
  return s.type === "tele" ? <ApercuTele s={s} /> : <ApercuTel s={s} />;
}
