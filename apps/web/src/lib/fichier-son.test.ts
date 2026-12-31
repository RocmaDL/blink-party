import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";

const adresseModule = new URL("./fichier-son.ts", import.meta.url).href;
type Module = typeof import("./fichier-son");
let m: Module;
let demandes: string[];
let essai = 0;

/** Un navigateur : ce qu’il dit lire, et ce qu’il lit vraiment. */
async function navigateur({ dit, lit }: { dit: boolean; lit: ("ogg" | "mp3")[] }): Promise<BaseAudioContext> {
  demandes = [];
  Object.assign(globalThis, {
    document: { createElement: () => ({ canPlayType: () => (dit ? "probably" : "") }) },
    fetch: async (url: string) => {
      demandes.push(url);
      return { ok: true, arrayBuffer: async () => new TextEncoder().encode(url.slice(-3)).buffer };
    },
  });
  m = (await import(`${adresseModule}?essai=${essai++}`)) as Module; // le format retenu vit dans le module : un neuf à chaque fois
  return {
    decodeAudioData: async (octets: ArrayBuffer) => {
      const format = new TextDecoder().decode(octets);
      if (!lit.includes(format as "ogg")) throw new Error("illisible");
      return { format } as unknown as AudioBuffer;
    },
  } as unknown as BaseAudioContext;
}

describe("la copie d’un son que le navigateur sait lire", () => {
  beforeEach(() => navigateur({ dit: true, lit: ["ogg", "mp3"] }));

  it("prend l’Ogg quand il est lu, et ne demande rien d’autre", async () => {
    const c = await navigateur({ dit: true, lit: ["ogg", "mp3"] });
    assert.deepEqual(await m.decoderSon(c, "/son/clic"), { format: "ogg" });
    assert.deepEqual(demandes, ["/son/clic.ogg"]);
  });

  it("prend tout de suite le MP3 sur un Safari d’avant 18.4", async () => {
    const c = await navigateur({ dit: false, lit: ["mp3"] });
    assert.deepEqual(await m.decoderSon(c, "/voix/a"), { format: "mp3" });
    assert.deepEqual(demandes, ["/voix/a.mp3"]);
  });

  it("un navigateur qui se vante : l’Ogg échoue une fois, puis toute la page passe au MP3", async () => {
    const c = await navigateur({ dit: true, lit: ["mp3"] });
    const garde = await m.telechargerSon("/voix/b");
    assert.deepEqual(await m.decoderSon(c, "/voix/a"), { format: "mp3" });
    assert.deepEqual(await m.decoderSon(c, "/voix/b", garde), { format: "mp3" });
    assert.deepEqual(demandes, ["/voix/b.ogg", "/voix/a.ogg", "/voix/a.mp3", "/voix/b.mp3"]);
  });

  it("rien de lisible, ou pas de réseau : `null`, jamais une erreur", async () => {
    assert.equal(await m.decoderSon(await navigateur({ dit: true, lit: [] }), "/son/clic"), null);
    const c = await navigateur({ dit: true, lit: ["ogg"] });
    Object.assign(globalThis, { fetch: async () => { throw new Error("coupé"); } });
    assert.equal(await m.decoderSon(c, "/son/clic"), null);
  });

  it("une boucle en MP3 tourne à l’intérieur de ses marges, une boucle en Ogg sur toute sa longueur", () => {
    const source = (duration: number) => ({ buffer: { duration }, loop: false, loopStart: 0, loopEnd: 0 }) as unknown as AudioBufferSourceNode;
    const mp3 = source(8.25);
    assert.ok(Math.abs(m.reglerBoucle(mp3, 8, 10) - 2.1) < 1e-9);
    assert.deepEqual([mp3.loop, mp3.loopStart, mp3.loopEnd], [true, 0.1, 8.1]);
    const ogg = source(8);
    assert.equal(m.reglerBoucle(ogg, 8, 10), 2);
    assert.deepEqual([ogg.loop, ogg.loopStart, ogg.loopEnd], [true, 0, 0]);
  });

  it("chaque fichier Ogg livré a sa copie MP3 (sinon : python3 outils/son/mp3.py)", () => {
    for (const dossier of ["son", "voix"]) {
      const racine = new URL(`../../public/${dossier}/`, import.meta.url);
      const sans = readdirSync(racine).filter((f) => f.endsWith(".ogg") && !existsSync(new URL(f.replace(/ogg$/, "mp3"), racine)));
      assert.deepEqual(sans, []);
    }
  });
});
