"use client";

// Journal des événements du tour (pour l’écran des récompenses). Les animations et les sons du
// plateau (pas, dé, pièces, scènes, Blink…) sont joués par Godot ; Next ne garde que ce journal.

import { useEffect, useMemo, useState } from "react";
import type { Evenement } from "@blink/shared";

export function useJournal(abonner: (cb: (lot: Evenement[]) => void) => () => void, tour: number): Evenement[] {
  const [journal, setJournal] = useState<Evenement[]>([]);
  useEffect(() => abonner((lot) => setJournal((j) => [...j, ...lot].slice(-200))), [abonner]);
  // Le journal ne garde que le tour en cours.
  return useMemo(() => journal.filter((e) => e.tour === tour), [journal, tour]);
}
