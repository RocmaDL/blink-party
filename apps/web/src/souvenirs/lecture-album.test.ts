// L’album de fin de partie : lecture sur le serveur de jeu, phrases, noms de fichiers.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AlbumSouvenirs } from "@blink/shared";
import { decrireSouvenir, lireAlbum, nomDeFichier, sousTitreAlbum } from "./lecture-album.ts";

const dessin = { id: "1", genre: "dessin" as const, titre: "Chat perché", auteur: { pseudo: "Léa", couleur: "mandarine" as const }, donnees: {} };
const meme = { ...dessin, id: "2", genre: "meme" as const, titre: "« OK » 👵🏻 à une photo de 2014, dans le groupe de famille" };
const album = (souvenirs: AlbumSouvenirs["souvenirs"]): AlbumSouvenirs => ({ code: "K7PX", date: new Date(2026, 11, 28, 23).getTime(), souvenirs });
const repond = (status: number, corps: unknown = {}) => (async () => new Response(JSON.stringify(corps), { status })) as unknown as typeof fetch;

describe("album de souvenirs", () => {
  it("un album lu, un jeton inconnu, une panne : trois réponses différentes", async () => {
    let adresse = "";
    const lire = (async (url: string) => {
      adresse = url;
      return new Response(JSON.stringify(album([dessin])));
    }) as unknown as typeof fetch;
    const lu = await lireAlbum("http://192.168.1.20:2567", "abc_-", lire);
    assert.equal(adresse, "http://192.168.1.20:2567/souvenirs/abc_-");
    assert.equal(lu.etat === "pret" && lu.album.souvenirs.length, 1);
    assert.deepEqual(await lireAlbum("", "x", repond(404)), { etat: "introuvable" });
    assert.deepEqual(await lireAlbum("", "x", repond(503)), { etat: "panne" });
    assert.deepEqual(await lireAlbum("", "x", (async () => Promise.reject(new Error("réseau"))) as unknown as typeof fetch), { etat: "panne" });
  });

  it("le sous-titre : la date, et ce qu’il y a dedans", () => {
    assert.equal(sousTitreAlbum(album([dessin, meme, meme])), "28\u00A0décembre\u00A02026, 1\u00A0dessin et 2\u00A0mèmes");
    assert.equal(sousTitreAlbum(album([dessin])), "28\u00A0décembre\u00A02026, 1\u00A0dessin");
    assert.equal(sousTitreAlbum(album([])), "28\u00A0décembre\u00A02026");
  });

  it("les noms de fichiers : ni accent, ni émoji, ni longueur sans fin", () => {
    assert.equal(nomDeFichier(dessin, 0), "blink-01-lea-chat-perche.png");
    assert.equal(nomDeFichier(meme, 11), "blink-12-lea-ok-a-une-photo-de-2014-dans-le-groupe-de.png");
    assert.equal(nomDeFichier({ ...dessin, titre: "🎄", auteur: { ...dessin.auteur, pseudo: "?!" } }, 2), "blink-03.png");
  });

  it("chaque souvenir se dit à voix haute", () => assert.equal(decrireSouvenir(dessin), "Dessin de Léa\u00A0: Chat perché"));
});
