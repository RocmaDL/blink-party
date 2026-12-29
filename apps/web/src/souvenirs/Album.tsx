"use client";

// « Nos souvenirs » : les dessins et les mèmes d’une partie, sur n’importe quel téléphone du même Wi-Fi, sans être en partie.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { AlbumSouvenirs, Souvenir } from "@blink/shared";
import { Bouton, Icone, Message } from "../composants";
import { Mira } from "../da";
import { chargerConfig, urlServeurHttp } from "../lib/config";
import { modeleDuSouvenir, pngSouvenirMeme, SouvenirMeme } from "../mini-jeux/meme-pas-peur/SouvenirMeme";
import { pngSouvenirDessin, SouvenirDessin } from "../mini-jeux/trait-pour-trait/SouvenirDessin";
import { decrireSouvenir, lireAlbum, nomDeFichier, sousTitreAlbum, type LectureAlbum } from "./lecture-album";
import "./souvenirs.css";

/** L’image d’un modèle de mème passe par le serveur de jeu : sans lui, le téléphone ne pourrait pas l’enregistrer. */
function imageDe(s: Souvenir, serveur: string): string | undefined {
  const id = modeleDuSouvenir(s);
  return id === null ? undefined : `${serveur}/souvenirs/image/${id}`;
}

function UnSouvenir({ souvenir: s, serveur, fige }: { souvenir: Souvenir; serveur: string; fige?: boolean }) {
  return s.genre === "dessin" ? <SouvenirDessin souvenir={s} /> : <SouvenirMeme souvenir={s} image={imageDe(s, serveur)} fige={fige} />;
}

async function enImage(s: Souvenir, rang: number, serveur: string): Promise<File> {
  const png = await (s.genre === "dessin" ? pngSouvenirDessin(s) : pngSouvenirMeme(s, imageDe(s, serveur)));
  return new File([png], nomDeFichier(s, rang), { type: "image/png" });
}

/** Le menu du téléphone d’abord (« Enregistrer l’image » va dans les photos) ; sans lui, un téléchargement. */
async function garder(fichiers: File[]): Promise<void> {
  if (navigator.canShare?.({ files: fichiers })) {
    try {
      await navigator.share({ files: fichiers });
      return;
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return;
    }
  }
  for (const [i, f] of fichiers.entries()) {
    // Trop rapprochés, les téléchargements suivants sont ignorés par le navigateur.
    if (i > 0) await new Promise((suite) => setTimeout(suite, 350));
    const adresse = URL.createObjectURL(f);
    const lien = Object.assign(document.createElement("a"), { href: adresse, download: f.name });
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
  }
}

export function Album({ jeton }: { jeton: string }) {
  const [serveur, setServeur] = useState("");
  const [lecture, setLecture] = useState<LectureAlbum>({ etat: "attente" });
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let actif = true;
    void chargerConfig().then(async ({ portServeur }) => {
      const base = urlServeurHttp(portServeur);
      const lu = await lireAlbum(base, jeton);
      if (!actif) return;
      setServeur(base);
      setLecture(lu);
    });
    return () => {
      actif = false;
    };
  }, [jeton, essai]);
  if (lecture.etat === "pret") return <PagesAlbum album={lecture.album} serveur={serveur} />;
  return (
    <main className="souvenirs souvenirs--seul">
      <Mira taille={132} />
      {lecture.etat === "attente" ? (
        <h1>On ouvre l’album…</h1>
      ) : lecture.etat === "introuvable" ? (
        <><h1>Cet album n’existe pas</h1><p>Reprends le lien sur la télé, ou sur ton téléphone à la fin de la partie.</p></>
      ) : (
        <><h1>L’album ne répond pas</h1><p>Il faut être sur le même Wi-Fi que la télé, avec le jeu allumé.</p><Bouton large onClick={() => { setLecture({ etat: "attente" }); setEssai((n) => n + 1); }}>Réessayer</Bouton></>
      )}
    </main>
  );
}

/** L’album ouvert. `serveur` : adresse du serveur de jeu, d’où viennent les images des mèmes. */
export function PagesAlbum({ album, serveur }: { album: AlbumSouvenirs; serveur: string }) {
  const [grand, setGrand] = useState<number | null>(null);
  /** Ce qui s’enregistre : un numéro, ou « tout ». */
  const [enCours, setEnCours] = useState<number | "tout" | null>(null);
  const [fait, setFait] = useState(0);
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const { souvenirs } = album;

  const enregistrer = async (quoi: number | "tout") => {
    if (enCours !== null) return;
    setEnCours(quoi);
    setMessage(null);
    setFait(0);
    const rangs = quoi === "tout" ? souvenirs.map((_, i) => i) : [quoi];
    const fichiers: File[] = [];
    // Une par une : préparer trente images d’un coup viderait la mémoire d’un petit téléphone.
    for (const i of rangs) {
      const f = await enImage(souvenirs[i]!, i, serveur).catch(() => null);
      if (f) fichiers.push(f);
      setFait((n) => n + 1);
    }
    if (fichiers.length > 0) await garder(fichiers).catch(() => undefined);
    const rates = rangs.length - fichiers.length;
    if (rates > 0) setMessage({ erreur: true, texte: rangs.length === 1 ? "Cette image n’a pas pu être préparée. Réessaie, ou fais une capture d’écran." : `${rates} image${rates > 1 ? "s" : ""} sur ${rangs.length} n’${rates > 1 ? "ont" : "a"} pas pu être préparée${rates > 1 ? "s" : ""}.` });
    setEnCours(null);
  };
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(id);
  }, [message]);

  const avis = message && <Message variante={message.erreur ? "erreur" : undefined}>{message.texte}</Message>;
  if (souvenirs.length === 0) {
    return (
      <main className="souvenirs souvenirs--seul">
        <Mira taille={132} />
        <h1>Album vide</h1>
        <p>Personne n’a dessiné ni écrit de mème pendant cette partie.</p>
      </main>
    );
  }
  return (
    <main className="souvenirs">
      <header className="souvenirs__tete">
        <h1>Nos souvenirs</h1>
        <p>{sousTitreAlbum(album)}</p>
        {souvenirs.length > 1 && (
          <Bouton large variante="secondaire" taille="moyen" disabled={enCours !== null} onClick={() => void enregistrer("tout")}>
            <Icone nom="enregistrer" />{enCours === "tout" ? `${fait} sur ${souvenirs.length}` : "Tout enregistrer"}
          </Bouton>
        )}
      </header>
      <ul className="souvenirs__liste">
        {souvenirs.map((s, i) => (
          <li key={s.id} className="souvenir" style={{ ["--joueur" as string]: `var(--j-${s.auteur.couleur})` } as CSSProperties}>
            <UnSouvenir souvenir={s} serveur={serveur} fige />
            <button type="button" className="souvenir__voir" aria-label={`Agrandir. ${decrireSouvenir(s)}`} onClick={() => setGrand(i)} />
            <button type="button" className="souvenir__garder" aria-label={`Enregistrer. ${decrireSouvenir(s)}`} disabled={enCours !== null} aria-busy={enCours === i || undefined} onClick={() => void enregistrer(i)}>
              <Icone nom="enregistrer" taille={24} />
            </button>
          </li>
        ))}
      </ul>
      {grand !== null && (
        <EnGrand souvenir={souvenirs[grand]!} rang={grand} total={souvenirs.length} serveur={serveur} aller={setGrand} fermer={() => setGrand(null)} attente={enCours === grand} garder={() => void enregistrer(grand)} message={avis} />
      )}
      <div className="souvenirs__message">{grand === null && avis}</div>
    </main>
  );
}

/** Un souvenir seul, en grand, animé. On passe au suivant du doigt ou par les flèches. */
function EnGrand({ souvenir: s, rang, total, serveur, aller, fermer, attente, garder: enregistrer, message }: { souvenir: Souvenir; rang: number; total: number; serveur: string; aller: (rang: number) => void; fermer: () => void; attente: boolean; garder: () => void; message: ReactNode }) {
  const boite = useRef<HTMLDialogElement>(null);
  const depart = useRef<number | null>(null);
  useEffect(() => {
    const d = boite.current;
    if (d && !d.open) d.showModal();
  }, []);
  const vers = useCallback((pas: number) => aller(Math.min(total - 1, Math.max(0, rang + pas))), [aller, rang, total]);
  return (
    <dialog
      ref={boite}
      className="souvenir-grand"
      aria-label={decrireSouvenir(s)}
      onClose={fermer}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") vers(1);
        if (e.key === "ArrowLeft") vers(-1);
      }}
    >
      <div className="souvenir-grand__tete">
        <span>{rang + 1} sur {total}</span>
        <button type="button" aria-label="Fermer" onClick={() => boite.current?.close()}><Icone nom="croix" taille={28} /></button>
      </div>
      <div
        className="souvenir-grand__image"
        onPointerDown={(e) => {
          depart.current = e.clientX;
        }}
        onPointerUp={(e) => {
          const dx = depart.current === null ? 0 : e.clientX - depart.current;
          depart.current = null;
          if (Math.abs(dx) > 48) vers(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          depart.current = null;
        }}
      >
        <UnSouvenir key={rang} souvenir={s} serveur={serveur} />
      </div>
      {/* Ici, et pas dans la page : une boîte modale recouvre tout le reste. */}
      <div role="status" className="souvenir-grand__message">{message}</div>
      <div className="souvenir-grand__bas">
        <button type="button" className="souvenir-grand__fleche" aria-label="Précédent" disabled={rang === 0} onClick={() => vers(-1)}><Icone nom="gauche" taille={28} /></button>
        <Bouton large etat={attente ? "attente" : "repos"} onClick={enregistrer}>Enregistrer</Bouton>
        <button type="button" className="souvenir-grand__fleche" aria-label="Suivant" disabled={rang === total - 1} onClick={() => vers(1)}><Icone nom="droite" taille={28} /></button>
      </div>
    </dialog>
  );
}
