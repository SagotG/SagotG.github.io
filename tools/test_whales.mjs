import test from "node:test";
import assert from "node:assert/strict";
import { model, DOT, LENGTH, POD } from "../assets/js/whales.js";

const { data, stride, count } = model();
const vertex = (i) => Array.from(data.subarray(i * stride, (i + 1) * stride));

test("un maillage de triangles bien formé, peu détaillé (low poly)", () => {
  assert.equal(stride, 7);
  assert.equal(count % 3, 0);
  assert.ok(count / 3 >= 120 && count / 3 <= 400, "triangles : " + count / 3);
  assert.ok(data.every(Number.isFinite));
});

test("une baleine longue de LENGTH, nez vers +x, queue vers -x, symétrique", () => {
  const xs = Array.from({ length: count }, (_, i) => vertex(i)[0]);
  assert.ok(Math.max(...xs) <= LENGTH / 2 + 1e-6 && Math.min(...xs) >= -LENGTH / 2 - 1.2);
  assert.ok(Math.max(...xs) > LENGTH / 2 - 0.05, "le nez touche l'avant");
  const mean = Array.from({ length: count }, (_, i) => vertex(i)[2]).reduce((a, b) => a + b, 0) / count;
  assert.ok(Math.abs(mean) < 1e-6, "symétrie gauche-droite");
});

test("t va de 0 au nez à 1 à la queue, les nageoires de queue dépassent 1", () => {
  const ts = Array.from({ length: count }, (_, i) => vertex(i)[3]);
  assert.ok(Math.min(...ts) >= 0 && Math.min(...ts) < 0.01);
  assert.ok(Math.max(...ts) > 1 && Math.max(...ts) < 1.2);
});

test("bleu foncé : le bleu domine, aucune couleur claire", () => {
  for (let i = 0; i < count; i++) {
    const [, , , , r, g, b] = vertex(i);
    assert.ok(b > r && b > g, "vertex " + i);
    assert.ok(Math.max(r, g, b) <= 0.65, "trop clair : " + [r, g, b]);
    assert.ok(Math.min(r, g, b) >= 0);
  }
});

test("le point rouge est sur le dos, près de la tête", () => {
  const [x, y, z] = DOT;
  assert.ok(x > 0 && x < LENGTH / 2 && y > 0 && z === 0);
});

test("un groupe de sept baleines, un meneur, tailles et places différentes", () => {
  assert.equal(POD.length, 7);
  assert.equal(POD.filter((w) => w.leader).length, 1);
  assert.equal(new Set(POD.map((w) => w.at.join())).size, 7);
});
