// Ciel de fond : quelques étoiles fixes, 40 au plus qui scintillent (DESIGN.md §8).
const ETOILES = Array.from({ length: 46 }, (_, i) => {
  const a = (i * 9301 + 49297) % 233280;
  const b = (i * 7919 + 12347) % 104729;
  return { x: (a % 1920), y: (b % 1080), tail: 5 + (i % 4) * 2, anime: i < 36, d: ((i * 37) % 50) / 10, du: 4 + (i % 5) };
});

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
