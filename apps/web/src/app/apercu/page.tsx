import Link from "next/link";
import { notFound } from "next/navigation";
import { apercuDisponible } from "../../apercu/disponible";
import { SCENARIOS } from "../../apercu/scenarios";

// Aperçu des écrans sans serveur : développement uniquement.
export default function IndexApercu() {
  if (!apercuDisponible()) notFound();
  const entrees = Object.entries(SCENARIOS);
  return (
    <main style={{ padding: 32, maxWidth: 900, margin: "0 auto", display: "grid", gap: 24 }}>
      <h1 style={{ font: "800 32px var(--police-titre)", margin: 0 }}>Aperçu des écrans</h1>
      {(["tele", "tel"] as const).map((type) => (
        <section key={type}>
          <h2 style={{ font: "800 22px var(--police-titre)" }}>{type === "tele" ? "Télé (1920 × 1080)" : "Téléphone (390 × 844)"}</h2>
          <ul style={{ lineHeight: 2, fontSize: 18 }}>
            {entrees.filter(([, s]) => s.type === type).map(([id, s]) => (
              <li key={id}><Link href={`/apercu/${id}`}>{s.titre}</Link></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
