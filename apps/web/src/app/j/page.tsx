"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ALPHABET_CODE, COULEUR_PAR_DEFAUT, LONGUEUR_CODE, type Astre } from "@blink/shared";
import { Bouton, PionJoueur } from "../../composants";
import { Logo } from "../../da";
import { useClavier } from "../../telephone/ecran";

/** Un astre par case. Le croissant a la couleur du sol : il n’y est pas. */
const ASTRES: Astre[] = ["comete", "anneau", "soleil", "satellite"];

/** Saisie du code en 4 cases : les caractères ambigus (O, 0, I, 1, L, S, 5, B, 8, Z, 2) sont refusés. Chaque lettre réveille son astre. */
export default function SaisieCode() {
  const router = useRouter();
  const [cases, setCases] = useState<string[]>(Array(LONGUEUR_CODE).fill(""));
  const [refuse, setRefuse] = useState(false);
  /** La case qui attend, et celle qui vient de secouer la tête. */
  const [actif, setActif] = useState(0);
  const [secoue, setSecoue] = useState<number | null>(null);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const cadre = useRef<HTMLElement>(null);
  useClavier(cadre);

  const nettoyer = (t: string) => t.toUpperCase().split("").filter((c) => ALPHABET_CODE.includes(c));

  const remplir = (debut: number, texte: string) => {
    const brut = texte.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const bons = nettoyer(texte);
    setRefuse(bons.length < brut.length);
    setSecoue(bons.length < brut.length ? debut : null);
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

  // Réseau lent : ce qu’on a tapé avant que la page réponde est resté dans la première case. On le répartit.
  useEffect(() => {
    const deja = refs.current[0]?.value;
    if (deja) remplir(0, deja);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const code = cases.join("");
  const complet = code.length === LONGUEUR_CODE;

  return (
    <main ref={cadre} className="tel bp-tel accueil">
      <div className="tel__corps">
        <div className="accueil__haut">
          <Logo variante="empile" largeur={200} />
          <h1>Tape le code de la télé</h1>
        </div>
        <div className="accueil__astres" aria-hidden="true">
          {ASTRES.map((astre, i) => (
            <span key={astre} className={cases[i] ? "accueil__reveil" : undefined}>
              <PionJoueur joueur={{ pseudo: "", astre, couleur: COULEUR_PAR_DEFAUT[astre] }} delai={i * 0.29} regard={secoue === i ? "surpris" : cases[i] ? "bas" : actif === i ? "concentre" : "dort"} />
            </span>
          ))}
        </div>
        <form
          className="bp-tel-feuille bp-papier accueil__feuille"
          onSubmit={(e) => {
            e.preventDefault();
            if (complet) router.push(`/j/${code}`);
          }}
        >
          <div className="code-cases" role="group" aria-label="Code de la partie">
            {cases.map((c, i) => (
              <input
                key={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className={secoue === i ? "bp-refus" : undefined}
                value={c}
                aria-label={`Caractère ${i + 1}`}
                inputMode="text"
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                maxLength={LONGUEUR_CODE}
                autoFocus={i === 0}
                onFocus={() => setActif(i)}
                onAnimationEnd={() => setSecoue(null)}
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
          <p role="status">{refuse && "Ce caractère n’est jamais dans un code."}</p>
          <Bouton type="submit" large disabled={!complet} appelle={complet}>Embarquer</Bouton>
        </form>
      </div>
    </main>
  );
}
