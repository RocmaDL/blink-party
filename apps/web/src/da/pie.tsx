// La Pie du Port, à plat : la même chapardeuse que sur la télé (`outils/blender/attractions.py`), huppe lilas, paupières
// lourdes, une pièce au bec. Décor : la phrase à côté dit déjà tout.

const BORD = { stroke: "var(--c-nuit)", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const PLUME = "var(--c-trait)";

export function LaPie({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-62 -66 124 122" aria-hidden="true">
      <path d="M-56 46C-24 40 18 50 56 40" fill="none" stroke="var(--c-releve)" strokeWidth={11} strokeLinecap="round" />
      <path d="M12 30C30 30 38 12 39-10L52-14C56 14 42 42 16 44Z" fill={PLUME} {...BORD} />
      <path d="M39-10C39-20 41-28 47-36 52-30 54-22 52-14Z" fill="var(--j-lilas)" {...BORD} />
      <path d="M-9 40V46M9 40V46" fill="none" stroke="var(--c-store)" strokeWidth={5} strokeLinecap="round" />
      <ellipse cy={18} rx={26} ry={26} fill={PLUME} {...BORD} />
      <path d="M0-4C13-4 16 12 14 24 12 36 6 40 0 40S-12 36-14 24C-16 12-13-4 0-4Z" fill="var(--c-lampe)" />
      <path d="M-22 4C-34 12-34 28-24 36-18 28-16 16-22 4ZM22 4C34 12 34 28 24 36 18 28 16 16 22 4Z" fill="var(--c-releve)" {...BORD} />
      <path d="M-10-38-17-54-3-41ZM10-38 17-54 3-41Z" fill={PLUME} {...BORD} />
      <path d="M-5-38 0-62 5-38Z" fill="var(--j-lilas)" {...BORD} />
      <ellipse cy={-19} rx={29} ry={24} fill={PLUME} {...BORD} />
      <ellipse cx={-11.5} cy={-18} rx={10} ry={11} fill="var(--c-lampe)" />
      <ellipse cx={11.5} cy={-18} rx={10} ry={11} fill="var(--c-lampe)" />
      <circle cx={-8.5} cy={-15} r={4.8} fill="var(--c-nuit)" />
      <circle cx={14.5} cy={-15} r={4.8} fill="var(--c-nuit)" />
      <path d="M-23-31H-1V-18L-23-24ZM23-31H1V-18L23-24Z" fill={PLUME} />
      <path d="M-22.5-24-1.5-18M22.5-24 1.5-18" fill="none" {...BORD} />
      <circle cy={11} r={10} fill="var(--c-argent)" {...BORD} />
      <circle cy={11} r={4.5} fill="none" stroke="var(--c-argent-fonce)" strokeWidth={2.4} />
      <path d="M-7-10Q0-14 7-10L0 7Z" fill="var(--c-cueillette)" {...BORD} />
    </svg>
  );
}
