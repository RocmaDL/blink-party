// La bombe : une petite ronde inquiète qui tient sa pancarte et suit des yeux celui qui l’a. Dessin propre à Blink Party.
import type { Ref } from "react";
import type { Temps } from "./logique";

/** Les yeux de chaque temps : de tranquille à terrifié. Dedans, elle les serre. */
const YEUX = {
  calme: { rx: 31, ry: 35, pupille: 14 },
  inquiet: { rx: 33, ry: 38, pupille: 12 },
  panique: { rx: 38, ry: 42, pupille: 8 },
} as const;

/** `angle` : vers qui elle regarde, en degrés, 0 vers le haut. `null` : elle dort. `rouge` : le voile qui la fait rougir. */
export function Bombe({ angle, temps = "calme", rouge }: { angle: number | null; temps?: Temps; rouge?: Ref<SVGCircleElement> }) {
  const a = ((angle ?? 0) * Math.PI) / 180;
  const regard = { transform: `translate(${(Math.sin(a) * 13).toFixed(1)}px, ${(-Math.cos(a) * 14).toFixed(1)}px)` };
  const serre = temps === "dedans";
  const oeil = YEUX[serre ? "panique" : temps];
  return (
    <svg className="cvs-bombe" viewBox="0 0 420 420" aria-hidden="true">
      <g strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="152" cy="388" rx="36" ry="17" fill="var(--c-nuit)" />
        <ellipse cx="268" cy="388" rx="36" ry="17" fill="var(--c-nuit)" />
        <rect x="168" y="50" width="84" height="54" rx="12" fill="var(--c-argent)" stroke="var(--c-nuit)" strokeWidth="9" />
        <path d="M226 55v32" stroke="var(--c-argent-fonce)" strokeWidth="14" />
        <circle cx="210" cy="232" r="152" fill="var(--c-store)" />
        <path d="M292 104a152 152 0 1 1-226 178 170 170 0 0 0 226-178Z" fill="var(--d-braise)" />
        {/* Le rouge monte avec la mèche. */}
        <circle ref={rouge} cx="210" cy="232" r="152" fill="var(--j-tomate)" opacity="0" />
        <circle cx="210" cy="232" r="152" fill="none" stroke="var(--c-nuit)" strokeWidth="9" />
        <ellipse cx="122" cy="142" rx="25" ry="13" transform="rotate(-42 122 142)" fill="var(--c-anneau-rouge)" />
        {serre && (
          <>
            {/* La flamme est dedans : la lumière passe par les coutures, elle retient son souffle. */}
            <g className="cvs-bombe__coutures" fill="none">
              <path d="M172 108h76" stroke="var(--c-lampe)" strokeWidth="12" />
              <path d="M196 116 208 134 198 150 212 172" stroke="var(--c-nuit)" strokeWidth="17" />
              <path d="M196 116 208 134 198 150 212 172" stroke="var(--c-lampe)" strokeWidth="8" />
              <path d="M318 138 330 160 352 164" stroke="var(--c-nuit)" strokeWidth="17" />
              <path d="M318 138 330 160 352 164" stroke="var(--c-lampe)" strokeWidth="8" />
              <path d="M74 176 92 168 98 186" stroke="var(--c-nuit)" strokeWidth="17" />
              <path d="M74 176 92 168 98 186" stroke="var(--c-lampe)" strokeWidth="8" />
            </g>
            <circle cx="78" cy="214" r="36" fill="var(--j-tomate)" stroke="var(--c-nuit)" strokeWidth="9" />
            <circle cx="342" cy="214" r="36" fill="var(--j-tomate)" stroke="var(--c-nuit)" strokeWidth="9" />
          </>
        )}
        {angle === null ? (
          <path d="M138 172q24 20 48 0M234 172q24 20 48 0" fill="none" stroke="var(--c-nuit)" strokeWidth="9" />
        ) : serre ? (
          <path d="M134 140 184 164 134 188M286 140 236 164 286 188" fill="none" stroke="var(--c-nuit)" strokeWidth="13" />
        ) : (
          <>
            <ellipse cx="164" cy="164" rx={oeil.rx} ry={oeil.ry} fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="8" />
            <ellipse cx="256" cy="164" rx={oeil.rx} ry={oeil.ry} fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="8" />
            <g className="cvs-bombe__regard" style={regard}>
              <circle cx="164" cy="164" r={oeil.pupille} fill="var(--c-nuit)" />
              <circle cx="256" cy="164" r={oeil.pupille} fill="var(--c-nuit)" />
              {temps !== "panique" && <><circle cx="169" cy="158" r="4.5" fill="var(--c-lampe)" /><circle cx="261" cy="158" r="4.5" fill="var(--c-lampe)" /></>}
            </g>
            {temps !== "calme" && <path d={temps === "panique" ? "M136 116 180 100M284 116 240 100" : "M130 120 176 106M290 120 244 106"} fill="none" stroke="var(--c-nuit)" strokeWidth="11" />}
          </>
        )}
        {temps !== "calme" && angle !== null && (
          <g className="cvs-bombe__sueur" fill="var(--j-ciel)" stroke="var(--c-nuit)" strokeWidth="5">
            <path d="M92 118C84 132 80 139 80 146a12 12 0 0 0 24 0c0-7-4-14-12-28Z" />
            {temps !== "inquiet" && <path d="M334 104C326 118 322 125 322 132a12 12 0 0 0 24 0c0-7-4-14-12-28Z" />}
          </g>
        )}
        <rect x="16" y="220" width="388" height="146" rx="22" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="9" />
        <ellipse cx="18" cy="296" rx="20" ry="25" fill="var(--c-store)" stroke="var(--c-nuit)" strokeWidth="8" />
        <ellipse cx="402" cy="296" rx="20" ry="25" fill="var(--c-store)" stroke="var(--c-nuit)" strokeWidth="8" />
      </g>
    </svg>
  );
}

/** Pointes de longueurs inégales, réglées à la main : une étoile régulière aurait l’air d’un autocollant de promotion. */
const POINTES = [1, 0.84, 0.95, 0.8, 1, 0.88, 0.93, 0.82, 0.98, 0.86, 1, 0.8, 0.94, 0.87, 0.97, 0.83];

function eclat(rx: number, ry: number, creux: number): string {
  return POINTES.flatMap((p, i) => {
    const pas = (2 * Math.PI) / POINTES.length;
    return [[i * pas, p], [(i + 0.5) * pas, p * creux]].map(([a, r]) => `${(Math.sin(a as number) * rx * (r as number)).toFixed(0)},${(-Math.cos(a as number) * ry * (r as number)).toFixed(0)}`);
  }).join(" ");
}
const DEHORS = eclat(400, 262, 0.8);
const DEDANS = eclat(334, 208, 0.86);

/** L’explosion : deux aplats, une seule poussée. */
export function Eclat() {
  return (
    <svg className="cvs-eclat" viewBox="-420 -270 840 540" aria-hidden="true">
      <polygon points={DEHORS} fill="var(--c-store)" stroke="var(--c-nuit)" strokeWidth="10" strokeLinejoin="round" />
      <polygon points={DEDANS} fill="var(--c-lampe)" />
    </svg>
  );
}
