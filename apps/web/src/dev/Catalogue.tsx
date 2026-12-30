"use client";

// Catalogue de la bibliothèque de composants (src/composants) : chaque exemple rendu sur sa surface, son code et les
// mini-jeux qui s’en servent. Tout vient du registre généré : rien à tenir à jour ici.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Bouton, Champ, Choix, Moi } from "../composants";
import { EXEMPLES } from "../composants/catalogue.generated";
import registre from "../composants/registre.json";
import type { ContexteExemple, Exemple, Surface } from "../composants/types";
import "./catalogue.css";

const JOUEURS: ContexteExemple["joueurs"] = [
  { id: "a", pseudo: "Nadia", astre: "comete", couleur: "tomate", connecte: true },
  { id: "b", pseudo: "Théo", astre: "anneau", couleur: "ciel", connecte: true },
  { id: "c", pseudo: "Maxence-Lou", astre: "soleil", couleur: "pomme", connecte: true },
  { id: "d", pseudo: "Inès", astre: "croissant", couleur: "mandarine", connecte: false },
];
const DUREE_MS = 20_000;
const maintenant = () => Date.now();

type Filtre = "toutes" | Surface;
const sansAccent = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Les fiches écrivent le code entre accents graves, comme en Markdown. */
const avecCode = (t: string): ReactNode => t.split("`").map((bout, i) => (i % 2 ? <code key={i}>{bout}</code> : bout));

/** La zone d’un mini-jeu à la télé, à sa vraie largeur (1728 px), réduite à la place disponible. */
function CadreTele({ children }: { children: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null);
  const contenu = useRef<HTMLDivElement>(null);
  const [mesure, setMesure] = useState({ echelle: 0.4, hauteur: 200 });
  useEffect(() => {
    const mesurer = () => {
      if (!boite.current || !contenu.current) return;
      const echelle = boite.current.clientWidth / 1728;
      const hauteur = Math.round(contenu.current.offsetHeight * echelle);
      setMesure((m) => (m.echelle === echelle && m.hauteur === hauteur ? m : { echelle, hauteur }));
    };
    const obs = new ResizeObserver(mesurer);
    if (boite.current) obs.observe(boite.current);
    if (contenu.current) obs.observe(contenu.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={boite} className="cat-tele" style={{ height: mesure.hauteur }}>
      <div ref={contenu} className="bp-tele cat-tele__zone" style={{ transform: `scale(${mesure.echelle})` }}>
        {children}
      </div>
    </div>
  );
}

function CadreTelephone({ joueur, pleinEcran, children }: { joueur: ContexteExemple["joueur"]; pleinEcran: boolean; children: ReactNode }) {
  return (
    <Moi value={joueur}>
      <div className={`tel bp-tel cat-tel${pleinEcran ? " cat-tel--ecran" : ""}`} style={{ ["--joueur" as string]: `var(--j-${joueur.couleur})` } as CSSProperties}>
        {pleinEcran ? children : <div className="cat-tel__feuille bp-papier">{children}</div>}
      </div>
    </Moi>
  );
}

function BlocExemple({ exemple, code, contexte, pleinEcran }: { exemple: Exemple; code: string; contexte: ContexteExemple; pleinEcran: boolean }) {
  const [copie, setCopie] = useState(false);
  const { Rendu } = exemple;
  const copier = () => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopie(true);
      setTimeout(() => setCopie(false), 1500);
    });
  };
  return (
    <article className="cat-exemple">
      <h3>
        {exemple.nom} <small>{exemple.surface === "tele" ? "télé" : "téléphone"}{exemple.variante ? `, variante « ${exemple.variante} »` : ""}</small>
      </h3>
      <div className="cat-exemple__corps">
        {exemple.surface === "tele" ? (
          <CadreTele><Rendu {...contexte} /></CadreTele>
        ) : (
          <CadreTelephone joueur={contexte.joueur} pleinEcran={pleinEcran}><Rendu {...contexte} /></CadreTelephone>
        )}
        <div className="cat-code">
          <pre tabIndex={0}><code>{code}</code></pre>
          <Bouton variante="secondaire" taille="compact" onClick={copier}>{copie ? "Copié" : "Copier le code"}</Bouton>
        </div>
      </div>
    </article>
  );
}

export function Catalogue() {
  const [recherche, setRecherche] = useState("");
  const [surface, setSurface] = useState<Filtre>("toutes");
  // Les minuteurs des exemples repartent toutes les 20 s.
  const [finA, setFinA] = useState<number | null>(null);
  useEffect(() => {
    const relancer = () => setFinA(Date.now() + DUREE_MS);
    const premier = setTimeout(relancer, 0);
    const id = setInterval(relancer, DUREE_MS + 1500);
    return () => {
      clearTimeout(premier);
      clearInterval(id);
    };
  }, []);

  const composants = useMemo(() => {
    const mots = sansAccent(recherche).split(/\s+/).filter(Boolean);
    return registre.composants.filter((c) => {
      const texte = sansAccent([c.nom, c.role, c.famille, ...c.motsCles, ...Object.keys(c.variantes)].join(" "));
      return mots.every((m) => texte.includes(m)) && (surface === "toutes" || c.surfaces.includes(surface));
    });
  }, [recherche, surface]);

  if (finA === null) return <main className="cat bp-tel bp-papier" aria-busy="true" />;
  const contexte: ContexteExemple = { joueur: JOUEURS[1]!, joueurs: JOUEURS, finA, maintenant };

  return (
    <main className="cat bp-tel bp-papier">
      <header className="cat-tete">
        <h1>Bibliothèque de composants</h1>
        <p>
          {registre.composants.length} composants partagés par la télé, le téléphone et les mini-jeux. Règle de contribution{"\u00a0"}: <code>apps/web/src/composants/CLAUDE.md</code>.{" "}
          <Link href="/dev/mini-jeu">Jouer un mini-jeu seul</Link>
        </p>
        <div className="cat-filtres">
          <Champ etiquette="Chercher" valeur={recherche} surChange={setRecherche} placeholder="minuteur, liste, réponse…" />
          <Choix
            etiquette="Surface"
            options={[
              { valeur: "toutes", libelle: "Toutes" },
              { valeur: "tele", libelle: "Télé" },
              { valeur: "telephone", libelle: "Téléphone" },
            ]}
            valeur={surface}
            surChoix={(v) => setSurface(v as Filtre)}
          />
        </div>
        <nav aria-label="Composants">
          {composants.map((c) => (
            <a key={c.nom} href={`#${c.nom}`}>{c.nom}</a>
          ))}
        </nav>
      </header>

      {composants.length === 0 && <p>Aucun composant ne correspond. S’il manque vraiment{"\u00a0"}: <code>npm run composants -- --nouveau mon-composant</code></p>}

      {composants.map((c) => (
        <section key={c.nom} id={c.nom} className="cat-composant" data-composant={c.nom}>
          <h2>{c.nom}</h2>
          <p>{avecCode(c.role)}</p>
          <dl>
            <dt>Mini-jeux</dt>
            <dd>{c.miniJeux.length === 0 ? "aucun pour l’instant" : c.miniJeux.map((id, i) => <span key={id}>{i > 0 && ", "}<Link href={`/dev/mini-jeu/${id}`}>{id}</Link></span>)}</dd>
            <dt>Pas pour</dt>
            <dd>{avecCode(c.pasPour)}</dd>
            <dt>États</dt>
            <dd>{c.etats.join(", ")}</dd>
            {Object.entries(c.variantes).map(([v, usage]) => (
              <div key={v}><dt><code>{v}</code></dt><dd>{avecCode(usage)}</dd></div>
            ))}
          </dl>
          <details>
            <summary>Props</summary>
            <table>
              <thead><tr><th>Nom</th><th>Type</th><th>Défaut</th><th>Rôle</th></tr></thead>
              <tbody>
                {c.props.map((p) => (
                  <tr key={p.nom}><td><code>{p.nom}{p.requis ? "" : "?"}</code></td><td><code>{p.type}</code></td><td>{"defaut" in p && p.defaut ? <code>{p.defaut}</code> : p.requis ? "requis" : ""}</td><td>{avecCode(p.role)}</td></tr>
                ))}
              </tbody>
            </table>
            {c.herite && <p>Accepte aussi les attributs de <code>{`<${c.herite}>`}</code>.</p>}
          </details>
          {(EXEMPLES[c.nom] ?? []).map((e, i) =>
            surface === "toutes" || e.surface === surface ? (
              <BlocExemple key={e.nom} exemple={e} code={c.exemples[i]?.code ?? ""} contexte={contexte} pleinEcran={["Gabarit", "EcranCentre", "DemandeAction", "Feuille"].includes(c.nom)} />
            ) : null,
          )}
        </section>
      ))}
    </main>
  );
}
