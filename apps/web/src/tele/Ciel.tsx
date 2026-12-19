// Ciel de fond : quelques étoiles fixes, 40 au plus qui scintillent (DESIGN.md §8).
// Zones de texte du lobby (marges de 24 px comprises) : aucune étoile dedans, pour ne pas gêner la lecture.
const ZONES_TEXTE = [
  { x0: 72, y0: 30, x1: 840, y1: 1056 }, // logo + carte de gauche
  { x0: 840, y0: 30, x1: 1848, y1: 190 }, // bandeau en haut à droite (état + réglages)
  { x0: 1488, y0: 940, x1: 1848, y1: 1056 }, // bouton son du lobby
];
const dansZoneTexte = (x: number, y: number, t: number) => ZONES_TEXTE.some((z) => x + t > z.x0 && x < z.x1 && y + t > z.y0 && y < z.y1);

const ETOILES = Array.from({ length: 80 }, (_, i) => {
  const a = (i * 9301 + 49297) % 233280;
  const b = (i * 7919 + 12347) % 104729;
  return { x: (a % 1920), y: (b % 1080), tail: 5 + (i % 4) * 2, anime: i < 36, d: ((i * 37) % 50) / 10, du: 4 + (i % 5) };
})
  .filter((e) => !dansZoneTexte(e.x, e.y, e.tail))
  .slice(0, 40)
  .map((e, i) => ({ ...e, anime: i < 36 }));

export function Ciel() {
  return (
    <div className="tele-ciel" aria-hidden="true">
      {ETOILES.map((e, i) => (
        <i
          key={i}
          className={e.anime ? "sc" : ""}
          style={{ left: e.x, top: e.y, width: e.tail, height: e.tail, ["--d" as string]: `${e.d}s`, ["--du" as string]: `${e.du}s` }}
        />
      ))}
    </div>
  );
}
