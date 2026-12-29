import assert from "node:assert/strict";
import { test } from "node:test";
import { HABILLAGE_MS, RETARD_MAX_MS, ecranBalade, prochainChangement } from "./balade-rideau.ts";

const ouvertA = 100_000;
/** La dernière heure où une vidéo peut partir pour être montrée propre. */
const limite = ouvertA + RETARD_MAX_MS - HABILLAGE_MS;

test("avant l’ouverture, le rideau reste fermé tant que la vidéo peut encore être prête", () => {
  for (const litDepuis of [null, ouvertA - 9000]) assert.equal(ecranBalade({ maintenant: limite - 1, ouvertA, litDepuis }), "rideau");
  assert.equal(ecranBalade({ maintenant: ouvertA - 1, ouvertA, litDepuis: ouvertA - 9000 }), "rideau");
});

test("réseau coupé : les indices n’attendent pas la fin du rideau", () => {
  assert.equal(ecranBalade({ maintenant: limite, ouvertA, litDepuis: null }), "indices");
  assert.equal(prochainChangement({ maintenant: 0, ouvertA, litDepuis: null }), limite);
});

test("une vidéo lancée assez tôt se montre à l’heure pile", () => {
  assert.equal(ecranBalade({ maintenant: ouvertA, ouvertA, litDepuis: ouvertA - HABILLAGE_MS }), "video");
});

test("une vidéo lancée juste avant attend la fin de l’habillage, mais jamais plus de 2,5 s", () => {
  const unPeuTard = { ouvertA, litDepuis: ouvertA - HABILLAGE_MS + 1000 };
  assert.equal(ecranBalade({ ...unPeuTard, maintenant: ouvertA + 900 }), "rideau");
  assert.equal(ecranBalade({ ...unPeuTard, maintenant: ouvertA + 1000 }), "video");
  const auPlusTard = { ouvertA, litDepuis: limite };
  assert.equal(ecranBalade({ ...auPlusTard, maintenant: ouvertA + RETARD_MAX_MS - 1 }), "rideau");
  assert.equal(ecranBalade({ ...auPlusTard, maintenant: ouvertA + RETARD_MAX_MS }), "video");
});

test("une vidéo partie trop tard ne montre jamais le nom de la ville : les indices tiennent jusqu’à ce qu’il s’efface", () => {
  for (const litDepuis of [limite + 1, ouvertA - 100, ouvertA]) {
    assert.equal(ecranBalade({ maintenant: litDepuis + 10, ouvertA, litDepuis }), "indices");
    assert.equal(ecranBalade({ maintenant: litDepuis + HABILLAGE_MS - 1, ouvertA, litDepuis }), "indices");
    assert.equal(ecranBalade({ maintenant: litDepuis + HABILLAGE_MS, ouvertA, litDepuis }), "video");
  }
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
