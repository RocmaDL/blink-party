"use client";

// Les trois votes et le coup de cœur, dessinés : un pouce levé, une vague, un pouce baissé, un cœur. Des formes différentes,
// pour que la couleur ne porte jamais l’information.
import type { VoteMeme } from "@blink/shared";

const POUCE = "M7 21H4.5A1.5 1.5 0 0 1 3 19.5v-8A1.5 1.5 0 0 1 4.5 10H7m0 11V10m0 11h9.6a2.4 2.4 0 0 0 2.3-1.8l1.9-7A2.4 2.4 0 0 0 18.500 9H14l.8-4.200A2.200 2.200 0 0 0 12.700 2L7 10";

export function DessinVote({ vote }: { vote: VoteMeme }) {
  return (
    <svg className="mpp-dessin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {vote === "pour" && <path d={POUCE} />}
      {vote === "contre" && <path d={POUCE} transform="rotate(180 12 12)" />}
      {vote === "bof" && <path d="M3 13.500c2-3.400 4.200-3.400 6 0s4 3.400 6 0 4.200-3.400 6 0" />}
    </svg>
  );
}

export function DessinCoeur() {
  return (
    <svg className="mpp-dessin" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.500 4.200 12.900a5 5 0 0 1 7.100-7.100l.7.7.7-.7a5 5 0 0 1 7.100 7.100Z" />
    </svg>
  );
}
