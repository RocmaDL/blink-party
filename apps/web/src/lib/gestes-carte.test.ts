import assert from "node:assert/strict";
import { test } from "node:test";
import { borner, cadrer, facteurMolette, GestesCarte, interpoler, kEntiere, kPleine, versCarte, versEcran, zoomerAutour, type CadreCarte, type PointCarte, type VueCarte } from "./gestes-carte.ts";

const CADRE: CadreCarte = { largeur: 390, hauteur: 520, carteL: 1000, carteH: 520, kMin: 0.39, kMax: 40 };
const DEPART: VueCarte = { k: 1, x: -300, y: 0 };
const proche = (a: number, b: number, marge = 1e-6) => assert.ok(Math.abs(a - b) <= marge, `${a} au lieu de ${b}`);

/** Joue un geste comme le fait la page : la vue rendue devient la vue courante. */
class Main {
  gestes = new GestesCarte();
  vue: VueCarte;
  t = 0;
  constructor(vue = DEPART) {
    this.vue = vue;
  }
  bas(id: number, x: number, y: number) {
    this.gestes.appuyer(id, { x, y }, this.t, this.vue);
  }
  vers(id: number, x: number, y: number, dt = 16) {
    this.t += dt;
    const v = this.gestes.deplacer(id, { x, y }, this.t, this.vue, CADRE);
    if (v) this.vue = v;
    return v;
  }
  haut(id: number, x: number, y: number, dt = 16) {
    this.t += dt;
    return this.gestes.relever(id, { x, y }, this.t, this.vue);
  }
}

test("pincer : écarter les doigts quatre fois plus zoome quatre fois, en 5 pas comme en 200", () => {
  for (const pas of [5, 20, 200]) {
    const m = new Main();
    m.bas(1, 175, 260);
    m.bas(2, 215, 260);
    for (let i = 1; i <= pas; i++) {
      m.vers(1, 175 - (60 * i) / pas, 260, 1);
      m.vers(2, 215 + (60 * i) / pas, 260, 1);
    }
    proche(m.vue.k, 4, 1e-9);
  }
});

test("pincer : le lieu sous le milieu des doigts les suit", () => {
  const m = new Main({ k: 6, x: -2500, y: -1200 });
  const lieu = versCarte(m.vue, { x: 200, y: 300 });
  m.bas(1, 150, 300);
  m.bas(2, 250, 300);
  m.vers(1, 110, 260);
  m.vers(2, 290, 260);
  const ecran = versEcran(m.vue, lieu);
  proche(ecran.x, 200);
  proche(ecran.y, 260);
});

test("pincer : jamais d’épingle, même si le second doigt se lève bien après le premier", () => {
  const m = new Main();
  m.bas(1, 150, 300);
  m.bas(2, 250, 300);
  m.vers(2, 300, 300);
  assert.equal(m.haut(2, 300, 300), null);
  assert.equal(m.haut(1, 150, 300, 60), null);
});

test("lever un doigt après un pincement ne fait pas sauter la carte", () => {
  const m = new Main({ k: 6, x: -2500, y: -1200 });
  m.bas(1, 150, 300);
  m.bas(2, 250, 300);
  m.vers(2, 330, 300);
  const avant = m.vue;
  m.haut(2, 330, 300);
  assert.deepEqual(m.vers(1, 150, 300), avant);
  m.vers(1, 160, 290);
  proche(m.vue.x, avant.x + 10);
  proche(m.vue.y, avant.y - 10);
});

test("appui : posé où le doigt s’est levé, même s’il a tremblé", () => {
  const m = new Main();
  m.bas(1, 100, 100);
  assert.equal(m.vers(1, 104, 103), null);
  assert.deepEqual(m.haut(1, 104, 103), { genre: "appui", x: 104, y: 103 });
  assert.deepEqual(m.vue, DEPART);
});

test("un doigt qui se repose sur l’écran n’est pas un appui", () => {
  const m = new Main();
  m.bas(1, 100, 100);
  assert.equal(m.haut(1, 100, 100, 1500), null);
});

test("glisser : la carte suit le doigt et ne pose rien, même revenu à son départ", () => {
  const m = new Main({ k: 4, x: -1500, y: -700 });
  m.bas(1, 200, 200);
  m.vers(1, 230, 200);
  m.vers(1, 280, 240);
  // L’ancre se prend une fois la tolérance dépassée : la carte ne saute pas.
  proche(m.vue.x, -1500 + 50);
  proche(m.vue.y, -700 + 40);
  m.vers(1, 200, 200, 300);
  assert.equal(m.haut(1, 200, 200, 200), null);
});

test("glisser vite lance la carte ; s’arrêter avant de lever le doigt, non", () => {
  const vite = new Main({ k: 4, x: -1500, y: -700 });
  vite.bas(1, 200, 200);
  for (let i = 1; i <= 5; i++) vite.vers(1, 200 + 20 * i, 200);
  const effet = vite.haut(1, 300, 200, 8);
  assert.equal(effet?.genre, "elan");
  assert.ok(effet?.genre === "elan" && effet.vx > 0.8 && Math.abs(effet.vy) < 0.01);
  const pose = new Main({ k: 4, x: -1500, y: -700 });
  pose.bas(1, 200, 200);
  for (let i = 1; i <= 5; i++) pose.vers(1, 200 + 20 * i, 200);
  assert.equal(pose.haut(1, 300, 200, 200), null);
});

test("double appui : rendu une fois, un troisième appui redevient simple", () => {
  const m = new Main();
  const taper = (x: number) => {
    m.bas(1, x, 100);
    return m.haut(1, x, 100, 40)?.genre;
  };
  assert.equal(taper(100), "appui");
  m.t += 120;
  assert.equal(taper(110), "double");
  m.t += 120;
  assert.equal(taper(110), "appui");
  m.t += 120;
  assert.equal(taper(200), "appui", "trop loin du premier");
  m.t += 600;
  assert.equal(taper(200), "appui", "trop tard");
});

test("doigt repris par le système : rien n’est posé et la carte ne bouge plus", () => {
  const m = new Main();
  m.bas(1, 100, 100);
  m.gestes.annuler(1, m.vue);
  assert.equal(m.gestes.nombre, 0);
  assert.equal(m.haut(1, 100, 100), null);
  assert.equal(m.vers(1, 300, 300), null);
});

test("bornes : jamais de vide autour de la carte, et le zoom reste dans ses limites", () => {
  for (const v of [{ k: 0.01, x: 900, y: 900 }, { k: 2, x: 500, y: -9000 }, { k: 900, x: 0, y: 0 }]) {
    const b = borner(v, CADRE);
    assert.ok(b.k >= CADRE.kMin && b.k <= CADRE.kMax);
    for (const [d, cadre, carte] of [[b.x, CADRE.largeur, CADRE.carteL * b.k], [b.y, CADRE.hauteur, CADRE.carteH * b.k]] as const) {
      if (carte <= cadre) proche(d, (cadre - carte) / 2);
      else assert.ok(d <= 0 && d >= cadre - carte - 1e-6);
    }
  }
  proche(kEntiere(CADRE), 0.39);
  proche(kPleine(CADRE), 1);
});

test("pincer au-delà du zoom maximal s’arrête net, sans dériver", () => {
  const m = new Main({ k: 38, x: -15000, y: -8000 });
  m.bas(1, 180, 260);
  m.bas(2, 210, 260);
  m.vers(1, 20, 260);
  m.vers(2, 370, 260);
  proche(m.vue.k, 40);
  const avant = m.vue;
  m.vers(1, 10, 260);
  m.vers(2, 380, 260);
  proche(m.vue.x, avant.x, 1e-6);
});

test("zoom des boutons et de la molette : le point visé ne bouge pas", () => {
  const vise: PointCarte = { x: 120, y: 200 };
  const depart = { k: 5, x: -2000, y: -900 };
  const v = zoomerAutour(depart, 2, vise, CADRE);
  proche(v.k, 10);
  const p = versEcran(v, versCarte(depart, vise));
  proche(p.x, vise.x);
  proche(p.y, vise.y);
  assert.ok(facteurMolette(-100) > 1 && facteurMolette(100) < 1);
  proche(facteurMolette(-100) * facteurMolette(100), 1);
  assert.ok(facteurMolette(-3, 1) > 1.05, "une molette en lignes zoome aussi");
});

test("cadrer : tous les points sont visibles, avec leur marge, et un point seul ne colle pas au sol", () => {
  const points = [{ x: 480, y: 120 }, { x: 620, y: 260 }, { x: 510, y: 300 }];
  const v = cadrer(points, CADRE, 40);
  for (const p of points.map((q) => versEcran(v, q))) {
    assert.ok(p.x >= 40 - 1e-6 && p.x <= CADRE.largeur - 40 + 1e-6, `x ${p.x}`);
    assert.ok(p.y >= 40 - 1e-6 && p.y <= CADRE.hauteur - 40 + 1e-6, `y ${p.y}`);
  }
  assert.equal(cadrer([{ x: 500, y: 200 }], CADRE, 40, 12).k, 12);
});

test("interpoler : part de l’une, arrive à l’autre, et reste entre les deux", () => {
  const a = { k: 1, x: -300, y: 0 };
  const b = zoomerAutour(a, 16, { x: 100, y: 100 }, CADRE);
  assert.deepEqual(interpoler(a, b, 0), a);
  assert.deepEqual(interpoler(a, b, 1), b);
  const m = interpoler(a, b, 0.5);
  proche(m.k, 4);
  // Le point visé reste fixe pendant tout le zoom.
  const p = versEcran(m, versCarte(a, { x: 100, y: 100 }));
  proche(p.x, 100, 1e-6);
  proche(p.y, 100, 1e-6);
});
