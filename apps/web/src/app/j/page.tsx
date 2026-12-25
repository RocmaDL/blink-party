"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ALPHABET_CODE, LONGUEUR_CODE } from "@blink/shared";
import { Logo } from "../../da";
import { useClavier } from "../../telephone/ecran";

/** Saisie du code en 4 cases : les caractères ambigus (O, 0, I, 1, L, S, 5, B, 8, Z, 2) sont refusés. */
export default function SaisieCode() {
  const router = useRouter();
  const [cases, setCases] = useState<string[]>(Array(LONGUEUR_CODE).fill(""));
  const [refuse, setRefuse] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const cadre = useRef<HTMLElement>(null);
  useClavier(cadre);

  const nettoyer = (t: string) => t.toUpperCase().split("").filter((c) => ALPHABET_CODE.includes(c));

  const remplir = (debut: number, texte: string) => {
    const brut = texte.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const bons = nettoyer(texte);
    setRefuse(bons.length < brut.length);
    if (bons.length === 0) return;
    const suite = [...cases];
    bons.slice(0, LONGUEUR_CODE - debut).forEach((c, k) => {
      suite[debut + k] = c;
    });
    setCases(suite);
    // Code complet : le clavier se referme et découvre « Embarquer ».
    if (suite.every(Boolean)) {
      refs.current[LONGUEUR_CODE - 1]?.focus();
      refs.current[LONGUEUR_CODE - 1]?.blur();
      return;
    }
    const prochain = Math.min(LONGUEUR_CODE - 1, debut + bons.length);
    refs.current[prochain]?.focus();
  };

  const code = cases.join("");
  const complet = code.length === LONGUEUR_CODE;

  return (
    <main ref={cadre} className="tel bp-tel">
      <div className="tel__corps" style={{ justifyContent: "safe center" }}>
        <div className="tel__centre">
          <Logo variante="empile" largeur={150} />
          <h1>Tape le code de la télé</h1>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (complet) router.push(`/j/${code}`);
          }}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <div className="code-cases" role="group" aria-label="Code de la partie">
            {cases.map((c, i) => (
              <input
                key={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                value={c}
                aria-label={`Caractère ${i + 1}`}
                inputMode="text"
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                maxLength={LONGUEUR_CODE}
                autoFocus={i === 0}
                onChange={(e) => {
                  const t = e.target.value;
                  if (t === "") {
                    setCases((s) => s.map((x, k) => (k === i ? "" : x)));
                    return;
                  }
                  remplir(i, t);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !cases[i] && i > 0) refs.current[i - 1]?.focus();
                }}
              />
            ))}
          </div>
          {refuse && <p role="status" className="doux">Ces caractères ne servent jamais dans un code (O, I, L, S, B, Z et les chiffres ambigus).</p>}
          <button type="submit" className="bp-bouton bp-bouton--large" disabled={!complet}>Embarquer</button>
        </form>
      </div>
    </main>
  );
}
