import assert from "node:assert/strict";
import { test } from "node:test";
import { HABILLAGE_MS, RETARD_MAX_MS, ecranBalade, prochainChangement } from "./balade-rideau.ts";

const ouvertA = 100_000;

test("avant l’ouverture, le rideau reste fermé, vidéo lancée ou non", () => {
  for (const litDepuis of [null, ouvertA - 9000, ouvertA - 100]) assert.equal(ecranBalade({ maintenant: ouvertA - 1, ouvertA, litDepuis }), "rideau");
});

test("une vidéo lancée assez tôt se montre à l’heure pile", () => {
  assert.equal(ecranBalade({ maintenant: ouvertA, ouvertA, litDepuis: ouvertA - HABILLAGE_MS }), "video");
});

test("une vidéo lancée juste avant attend la fin de l’habillage, mais jamais plus de 2,5 s", () => {
  const unPeuTard = { ouvertA, litDepuis: ouvertA - HABILLAGE_MS + 1000 };
  assert.equal(ecranBalade({ ...unPeuTard, maintenant: ouvertA + 900 }), "rideau");
  assert.equal(ecranBalade({ ...unPeuTard, maintenant: ouvertA + 1000 }), "video");
  const tresTard = { ouvertA, litDepuis: ouvertA };
  assert.equal(ecranBalade({ ...tresTard, maintenant: ouvertA + RETARD_MAX_MS - 1 }), "rideau");
  assert.equal(ecranBalade({ ...tresTard, maintenant: ouvertA + RETARD_MAX_MS }), "video");
});

test("sans vidéo, les indices ; si elle arrive ensuite, ils restent le temps de l’habillage", () => {
  assert.equal(ecranBalade({ maintenant: ouvertA + 5000, ouvertA, litDepuis: null }), "indices");
  const litDepuis = ouvertA + 5000;
  assert.equal(ecranBalade({ maintenant: litDepuis + 10, ouvertA, litDepuis }), "indices");
  assert.equal(ecranBalade({ maintenant: litDepuis + HABILLAGE_MS, ouvertA, litDepuis }), "video");
});

test("entre deux changements annoncés, l’écran ne bouge pas", () => {
  for (const litDepuis of [null, ouvertA - 9000, ouvertA - 3000, ouvertA, ouvertA + 700, ouvertA + 8000]) {
    let maintenant = ouvertA - 10_000;
    let ecran = ecranBalade({ maintenant, ouvertA, litDepuis });
    let suivant = prochainChangement({ maintenant, ouvertA, litDepuis });
    for (; maintenant < ouvertA + 30_000; maintenant += 50) {
      if (suivant !== null && maintenant >= suivant) {
        ecran = ecranBalade({ maintenant, ouvertA, litDepuis });
        suivant = prochainChangement({ maintenant, ouvertA, litDepuis });
      }
      if (litDepuis !== null && maintenant < litDepuis) continue;
      assert.equal(ecranBalade({ maintenant, ouvertA, litDepuis }), ecran);
    }
  }
});
