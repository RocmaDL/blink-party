// Album de la partie : ce que le moteur garde des mini-jeux, ce que la persistance enregistre, et les deux routes HTTP.
// Aucun accès à Internet : le téléchargement des images de fond est remplacé par un faux `fetch`.
import { createServer } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import type { AlbumSouvenirs, Souvenir } from "@blink/shared";
import { MODELES } from "../src/mini-jeux/meme-pas-peur-modeles.js";
import { Partie } from "../src/moteur/partie.js";
import { garderSouvenirs, nouvelAlbum, oublierSouvenirs, SOUVENIR_MAX_OCTETS, souvenirsPublics, SOUVENIRS_MAX, type SouvenirsPartie } from "../src/moteur/souvenirs-moteur.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { PersistanceMemoire } from "../src/persistance/memoire.js";
import { demarrerServeur, type ServeurJeu } from "../src/serveur.js";
import { enregistrerAvecReprises } from "../src/souvenirs/enregistrer.js";
import { IMAGE_MAX_OCTETS, ImagesFond, modelesCites, type Telecharger } from "../src/souvenirs/images.js";
import { lirePortion } from "../src/souvenirs/routes.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { banc3, type Banc } from "./aides.js";

const dessin = (titre: string, donnees: unknown = { traits: [[0, 0, 1, 1]] }): Souvenir => ({ genre: "dessin", titre, auteur: { pseudo: "Lou", couleur: "tomate" }, donnees });
const IMAGE = MODELES.find((m) => m.fichier.endsWith(".jpg"))!;
const VIDEO = MODELES.find((m) => m.fichier.endsWith(".mp4"))!;

let erreurs: MockInstance<typeof console.error>;
let avertissements: MockInstance<typeof console.warn>;
beforeEach(() => {
  erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
  avertissements = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => void vi.restoreAllMocks());

/** Partie en cours, et ce que l’écouteur reçoit pour l’enregistrer. */
function bancAlbum(): { banc: Banc; ajouts: SouvenirsPartie[] } {
  const banc = banc3();
  const ajouts: SouvenirsPartie[] = [];
  banc.partie.ecouteur.souvenirs = (a) => ajouts.push(a);
  return { banc, ajouts };
}

describe("le moteur", () => {
  it("chaque partie a son jeton, long et tiré au hasard ; il ne dépend pas de la graine", () => {
    const a = banc3({ graine: 7 }).partie.s.souvenirs;
    const b = banc3({ graine: 7 }).partie.s.souvenirs;
    expect(a?.jeton).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a?.jeton).not.toBe(b?.jeton);
    expect(new Set(Array.from({ length: 200 }, () => nouvelAlbum().jeton)).size).toBe(200);
  });

  it("confie les souvenirs à l’écouteur et ne garde dans l’état que leur nombre", () => {
    const { banc, ajouts } = bancAlbum();
    const donnees = { traits: ["très-long".repeat(100)] };
    garderSouvenirs(banc.partie, [dessin("chat", donnees), { ...dessin("chien"), coeurs: 3, genre: "meme" }]);
    donnees.traits.push("ajouté après coup");
    const { partieId, code, souvenirs } = banc.partie.s;
    expect(ajouts).toEqual([{ partieId, code, jeton: souvenirs?.jeton, souvenirs: [dessin("chat", { traits: ["très-long".repeat(100)] }), { ...dessin("chien"), coeurs: 3, genre: "meme" }] }]);
    expect(souvenirs?.nombre).toBe(2);
    expect(JSON.stringify(banc.partie.s)).not.toContain("très-long");
  });

  it("écarte ce qui ne va pas, garde le reste, et n’arrête jamais la partie", () => {
    const { banc, ajouts } = bancAlbum();
    const boucle: Record<string, unknown> = {};
    boucle["moi"] = boucle;
    const mauvais = [null, 42, {}, { ...dessin("x"), genre: "photo" }, dessin(""), { ...dessin("x"), auteur: null }, { ...dessin("x"), coeurs: -1 }, dessin("x", boucle), dessin("x", "a".repeat(SOUVENIR_MAX_OCTETS))];
    expect(() => garderSouvenirs(banc.partie, [...mauvais, dessin("bon")])).not.toThrow();
    expect(ajouts.flatMap((a) => a.souvenirs.map((s) => s.titre))).toEqual(["bon"]);
    expect(erreurs).toHaveBeenCalledTimes(mauvais.length);
    expect(() => garderSouvenirs(banc.partie, "pas une liste")).not.toThrow();
    expect(() => garderSouvenirs(banc.partie, undefined)).not.toThrow();
    expect(banc.partie.s.souvenirs?.nombre).toBe(1);
  });

  it("garde 200 souvenirs au plus par partie", () => {
    const { banc, ajouts } = bancAlbum();
    garderSouvenirs(banc.partie, Array.from({ length: SOUVENIRS_MAX - 1 }, (_, i) => dessin(`d${i}`)));
    garderSouvenirs(banc.partie, [dessin("avant-dernier"), dessin("de trop")]);
    expect(banc.partie.s.souvenirs?.nombre).toBe(SOUVENIRS_MAX);
    expect(ajouts.flatMap((a) => a.souvenirs)).toHaveLength(SOUVENIRS_MAX);
  });

  it("une base en panne ne gêne pas la partie", () => {
    const { banc } = bancAlbum();
    banc.partie.ecouteur.souvenirs = () => {
      throw new Error("base coupée");
    };
    expect(() => garderSouvenirs(banc.partie, [dessin("chat")])).not.toThrow();
  });

  it("le jeton n’est montré qu’au podium, et seulement s’il y a quelque chose à voir", () => {
    const { banc } = bancAlbum();
    const p = banc.partie;
    const public_ = () => {
      p.transaction(() => p.signaler());
      return banc.rec.etats.at(-1)!.souvenirs;
    };
    garderSouvenirs(p, [dessin("chat")]);
    expect(public_()).toBeNull();
    expect(JSON.stringify(banc.rec.etats)).not.toContain(p.s.souvenirs!.jeton);
    p.annulerMinuteurs();
    p.s.phase = "podium";
    expect(public_()).toEqual({ jeton: p.s.souvenirs!.jeton, nombre: 1 });
    p.s.souvenirs = nouvelAlbum();
    expect(public_()).toBeNull();
  });

  it("l’album survit à un redémarrage", () => {
    const { banc } = bancAlbum();
    garderSouvenirs(banc.partie, [dessin("chat")]);
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const reprise = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, etat);
    expect(reprise.s.souvenirs?.jeton).toBe(banc.partie.s.souvenirs?.jeton);
  });
});

describe("l’écriture en base", () => {
  const ajout: SouvenirsPartie = { partieId: "p", code: "ABCD", jeton: "j", souvenirs: [dessin("chat"), dessin("chien")] };

  it("recommence quand la base ne répond pas, puis s’arrête dès que c’est écrit", async () => {
    const enregistrerSouvenirs = vi.fn().mockRejectedValueOnce(new Error("base occupée")).mockResolvedValue(undefined);
    expect(await enregistrerAvecReprises({ enregistrerSouvenirs }, ajout, [0, 0])).toBe(true);
    expect(enregistrerSouvenirs).toHaveBeenCalledTimes(2);
  });

  it("dit que c’est perdu après le dernier essai, sans lever d’exception", async () => {
    const enregistrerSouvenirs = vi.fn().mockRejectedValue(new Error("base absente"));
    expect(await enregistrerAvecReprises({ enregistrerSouvenirs }, ajout, [0, 0])).toBe(false);
    expect(enregistrerSouvenirs).toHaveBeenCalledTimes(3);
  });

  it("un album perdu n’est plus promis au podium ; un autre album n’y change rien", () => {
    const { banc, ajouts } = bancAlbum();
    garderSouvenirs(banc.partie, [dessin("chat"), dessin("chien")]);
    banc.partie.s.phase = "podium";
    oublierSouvenirs(banc.partie, { ...ajouts[0]!, jeton: "ancienne partie" });
    expect(souvenirsPublics(banc.partie)?.nombre).toBe(2);
    oublierSouvenirs(banc.partie, ajouts[0]!);
    expect(souvenirsPublics(banc.partie)).toBeNull();
  });
});

describe("la persistance en mémoire", () => {
  it("rend l’album dans l’ordre, avec des identifiants différents ; null si le jeton est inconnu", async () => {
    const db = new PersistanceMemoire();
    const jeton = nouvelAlbum().jeton;
    await db.enregistrerSouvenirs({ partieId: "p1", code: "ABCD", jeton, souvenirs: [dessin("un"), dessin("deux")] });
    await db.enregistrerSouvenirs({ partieId: "p1", code: "ABCD", jeton, souvenirs: [dessin("trois")] });
    const album = await db.album(jeton);
    expect(album?.code).toBe("ABCD");
    expect(album?.date).toBeGreaterThan(0);
    expect(album?.souvenirs.map((s) => s.titre)).toEqual(["un", "deux", "trois"]);
    expect(new Set(album?.souvenirs.map((s) => s.id)).size).toBe(3);
    expect(await db.album("inconnu")).toBeNull();
  });

  it("n’en garde pas plus de 200 par partie", async () => {
    const db = new PersistanceMemoire();
    const ajout = { partieId: "p1", code: "ABCD", jeton: nouvelAlbum().jeton, souvenirs: Array.from({ length: 150 }, (_, i) => dessin(`d${i}`)) };
    await db.enregistrerSouvenirs(ajout);
    await db.enregistrerSouvenirs(ajout);
    expect((await db.album(ajout.jeton))?.souvenirs).toHaveLength(SOUVENIRS_MAX);
  });
});

/** Faux `fetch` : rend toujours la même réponse et note ce qu’on lui demande. */
function fauxFetch(reponse: () => Response | Promise<Response>): Telecharger & { demandes: { adresse: string; options: RequestInit }[] } {
  const demandes: { adresse: string; options: RequestInit }[] = [];
  return Object.assign(
    async (adresse: string, options: RequestInit) => {
      demandes.push({ adresse, options });
      return reponse();
    },
    { demandes },
  );
}
const jpeg = (contenu: Uint8Array<ArrayBuffer> | string = "octets", type = "image/jpeg"): Response => new Response(contenu, { headers: { "content-type": type } });

describe("les images de fond", () => {
  it("une image connue est téléchargée une seule fois, depuis i.imgflip.com, sans suivre de redirection", async () => {
    const db = new PersistanceMemoire();
    const telecharger = fauxFetch(() => jpeg());
    const images = new ImagesFond(db, telecharger);
    const [a, b] = await Promise.all([images.lire(IMAGE.id), images.lire(IMAGE.id)]);
    expect(Buffer.from(a!.contenu).toString()).toBe("octets");
    expect(b).toEqual(a);
    expect(await images.lire(IMAGE.id)).toMatchObject({ type: "image/jpeg" });
    expect(await new ImagesFond(db, null).lire(IMAGE.id)).not.toBeNull(); // déjà en base : plus besoin d’Internet
    expect(telecharger.demandes).toHaveLength(1);
    expect(telecharger.demandes[0]?.adresse).toBe(`https://i.imgflip.com/${IMAGE.fichier}`);
    expect(telecharger.demandes[0]?.options).toMatchObject({ redirect: "error" });
    expect(telecharger.demandes[0]?.options.signal).toBeInstanceOf(AbortSignal);
    expect(telecharger.demandes[0]?.options.headers).toBeUndefined();
  });

  it("un modèle inconnu n’est jamais demandé à Internet", async () => {
    const telecharger = fauxFetch(() => jpeg());
    const images = new ImagesFond(new PersistanceMemoire(), telecharger);
    for (const id of ["0", "../secret", "https://ailleurs.example/x.jpg", ""]) expect(await images.lire(id)).toBeNull();
    expect(telecharger.demandes).toEqual([]);
  });

  it("tous les modèles ont une adresse et un type acceptés", async () => {
    for (const m of MODELES) {
      const type = m.fichier.endsWith(".mp4") ? "video/mp4" : m.fichier.endsWith(".png") ? "image/png" : "image/jpeg";
      const image = await new ImagesFond(new PersistanceMemoire(), fauxFetch(() => jpeg("x", type))).lire(m.id);
      expect(image?.type, m.fichier).toBe(type);
    }
  });

  it("un échec rend null, sans exception, et n’est retenté qu’après une minute", async () => {
    let maintenant = 0;
    for (const [raison, reponse] of [
      ["réponse 404", () => new Response("non", { status: 404 })],
      ["mauvais type", () => jpeg("<html>", "text/html")],
      ["trop gros", () => jpeg(new Uint8Array(IMAGE_MAX_OCTETS + 1))],
      ["vide", () => jpeg("")],
      ["réseau", () => Promise.reject(new Error("délai dépassé"))],
    ] as [string, () => Response | Promise<Response>][]) {
      const db = new PersistanceMemoire();
      const telecharger = fauxFetch(reponse);
      const images = new ImagesFond(db, telecharger, () => maintenant);
      expect(await images.lire(IMAGE.id), raison).toBeNull();
      expect(await images.lire(IMAGE.id), raison).toBeNull();
      expect(telecharger.demandes, raison).toHaveLength(1);
      expect(db.images.size, raison).toBe(0);
      maintenant += 60_000;
      await images.lire(IMAGE.id);
      expect(telecharger.demandes, raison).toHaveLength(2);
    }
    expect(avertissements).toHaveBeenCalled();
  });

  it("les modèles cités par un mème sont trouvés, quelle que soit la forme de ses données", async () => {
    const donnees = { support: { src: `https://i.imgflip.com/${IMAGE.fichier}` }, autres: [`/souvenirs/image/${VIDEO.id}`, "https://ailleurs.example/x.jpg"] };
    expect(modelesCites(donnees).sort()).toEqual([IMAGE.id, VIDEO.id].sort());
    expect(modelesCites(undefined)).toEqual([]);
    const db = new PersistanceMemoire();
    const images = new ImagesFond(db, fauxFetch(() => jpeg()));
    await images.prechauffer([dessin("un dessin n’a pas de fond", donnees), { ...dessin("mème", donnees), genre: "meme" }]);
    expect([...db.images.keys()]).toEqual([IMAGE.id]); // la vidéo, servie ici avec un mauvais type, est écartée sans bruit
  });

  it("portion demandée (Range) : début, milieu, fin, hors de l’image", () => {
    expect(lirePortion(undefined, 100)).toBeNull();
    expect(lirePortion("bytes=0-1", 100)).toEqual([0, 1]);
    expect(lirePortion("bytes=90-", 100)).toEqual([90, 99]);
    expect(lirePortion("bytes=-10", 100)).toEqual([90, 99]);
    expect(lirePortion("bytes=50-500", 100)).toEqual([50, 99]);
    expect(lirePortion("bytes=100-", 100)).toBe("impossible");
    expect(lirePortion("bytes=0-1,5-6", 100)).toBeNull();
  });
});

describe("les routes HTTP", () => {
  let jeu: ServeurJeu | null = null;
  afterEach(async () => {
    await jeu?.arreter().catch(() => undefined);
    jeu = null;
  });

  async function demarrer(db: PersistanceMemoire, telechargerImages?: Telecharger): Promise<string> {
    const port = await new Promise<number>((resolve, reject) => {
      const s = createServer();
      s.on("error", reject);
      s.listen(0, "127.0.0.1", () => {
        const p = (s.address() as { port: number }).port;
        s.close(() => resolve(p));
      });
    });
    jeu = await demarrerServeur({ port, hote: "127.0.0.1", persistance: db, arretPropre: false, ...(telechargerImages ? { telechargerImages } : {}) });
    return `http://127.0.0.1:${port}`;
  }

  it("GET /souvenirs/<jeton> rend l’album, lisible par le site ; 404 sinon", async () => {
    const db = new PersistanceMemoire();
    const jeton = nouvelAlbum().jeton;
    await db.enregistrerSouvenirs({ partieId: "p1", code: "ABCD", jeton, souvenirs: [dessin("chat")] });
    const base = await demarrer(db);
    const rep = await fetch(`${base}/souvenirs/${jeton}`);
    expect(rep.status).toBe(200);
    expect(rep.headers.get("access-control-allow-origin")).toBe((await fetch(`${base}/sante`)).headers.get("access-control-allow-origin"));
    expect(rep.headers.get("access-control-allow-origin")).toBeTruthy();
    expect((await rep.json()) as AlbumSouvenirs).toMatchObject({ code: "ABCD", souvenirs: [{ genre: "dessin", titre: "chat" }] });
    for (const mauvais of [nouvelAlbum().jeton, "court", `${jeton}x`, "%2e%2e%2fsante"]) expect((await fetch(`${base}/souvenirs/${mauvais}`)).status, mauvais).toBe(404);
  });

  it("GET /souvenirs/image/<id> rend l’image ou un morceau ; 404 si elle manque", async () => {
    const base = await demarrer(new PersistanceMemoire(), fauxFetch(() => jpeg("0123456789")));
    const rep = await fetch(`${base}/souvenirs/image/${IMAGE.id}`);
    expect(rep.status).toBe(200);
    expect(rep.headers.get("content-type")).toMatch(/^image\/jpeg/);
    expect(rep.headers.get("x-content-type-options")).toBe("nosniff");
    expect(rep.headers.get("access-control-allow-origin")).toBeTruthy();
    expect(await rep.text()).toBe("0123456789");
    const morceau = await fetch(`${base}/souvenirs/image/${IMAGE.id}`, { headers: { Range: "bytes=2-4" } });
    expect(morceau.status).toBe(206);
    expect(morceau.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await morceau.text()).toBe("234");
    expect((await fetch(`${base}/souvenirs/image/${IMAGE.id}`, { headers: { Range: "bytes=50-" } })).status).toBe(416);
    expect((await fetch(`${base}/souvenirs/image/12`)).status).toBe(404);
  });

  it("sans téléchargement permis, une image absente est un simple 404", async () => {
    const base = await demarrer(new PersistanceMemoire());
    expect((await fetch(`${base}/souvenirs/image/${IMAGE.id}`)).status).toBe(404);
  });
});
