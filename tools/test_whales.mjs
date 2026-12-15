import test from "node:test";
import assert from "node:assert/strict";
import { model, darkness, chase, DARKEN, LENGTH, POD } from "../assets/js/whales.js";

const { data, stride, count } = model();
const vertex = (i) => Array.from(data.subarray(i * stride, (i + 1) * stride));
const all = Array.from({ length: count }, (_, i) => vertex(i));

test("des segments de droite par paires, en très grand nombre (une multitude de raies)", () => {
  assert.equal(stride, 7);
  assert.equal(count % 2, 0);
  assert.ok(count / 2 >= 2000, "segments : " + count / 2);
  assert.ok(data.every(Number.isFinite));
});

test("une baleine longue de LENGTH, nez vers +x, queue vers -x, à peu près symétrique", () => {
  const xs = all.map((v) => v[0]);
  assert.ok(Math.max(...xs) <= LENGTH / 2 + 1e-6 && Math.max(...xs) > LENGTH / 2 - 0.1, "nez");
  assert.ok(Math.min(...xs) >= -LENGTH / 2 - 1.2, "queue");
  assert.ok(Math.abs(all.reduce((a, v) => a + v[2], 0) / count) < 0.05, "symétrie gauche-droite");
});

test("t va de 0 au nez à 1 à la queue, les nageoires de queue dépassent 1", () => {
  const ts = all.map((v) => v[3]);
  assert.ok(Math.min(...ts) >= 0 && Math.min(...ts) < 0.01);
  assert.ok(Math.max(...ts) > 1 && Math.max(...ts) < 1.2);
});

test("bleu foncé : le bleu domine, aucune couleur claire", () => {
  all.forEach(([, , , , r, g, b], i) => {
    assert.ok(b > r && b > g, "vertex " + i);
    assert.ok(Math.max(r, g, b) <= 0.7 && Math.min(r, g, b) >= 0, "couleur " + [r, g, b]);
  });
});

test("les filaments épousent le corps : ni sphère trop fine ni trop large", () => {
  const ys = all.map((v) => v[1]), zs = all.map((v) => v[2]);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 0.8 && Math.max(...zs) - Math.min(...zs) > 1.5);
  assert.ok(Math.max(...ys) - Math.min(...ys) < LENGTH / 2);
});

test("un groupe de sept baleines aux places et tailles différentes, sans point rouge", () => {
  assert.equal(POD.length, 7);
  assert.equal(new Set(POD.map((w) => w.at.join())).size, 7);
  assert.ok(new Set(POD.map((w) => w.scale)).size >= 5);
  assert.ok(POD.every((w) => !w.leader));
});

test("le fond s'assombrit avec le temps, de 0 à 1 en DARKEN secondes, sans jamais dépasser", () => {
  assert.equal(darkness(0), 0);
  let last = 0;
  for (let t = 1; t <= DARKEN; t += 1) { const d = darkness(t); assert.ok(d > last, "croissant à " + t); last = d; }
  assert.equal(darkness(DARKEN), 1);
  assert.equal(darkness(DARKEN * 10), 1);
  assert.equal(darkness(-5), 0);
});

test("chase : se rapproche de la cible sans la dépasser, vitesse plafonnée", () => {
  assert.deepEqual(chase([1, 2], [9, 9], 0, 1, 3), [1, 2]);
  const [x, y] = chase([0, 0], [100, 0], 1, 1, 3);
  assert.ok(x > 0 && x <= 3 + 1e-9 && y === 0, "vitesse plafonnée : " + x);
  let p = [0, 0];
  for (let i = 0; i < 2000; i++) { const q = chase(p, [4, -3], 0.05, 0.8, 3); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) <= 3 * 0.05 + 1e-9); assert.ok(q[0] <= 4 + 1e-9 && q[1] >= -3 - 1e-9, "dépassement"); p = q; }
  assert.ok(Math.hypot(p[0] - 4, p[1] + 3) < 0.01);
});
