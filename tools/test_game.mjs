import test from "node:test";
import assert from "node:assert/strict";
import { create, step, geometry, mouth, INTRO, SCALE, LENGTH } from "../assets/js/game.js";

const bounds = { w: 30, h: 19 };
const idle = {};
const run = (game, keys, seconds, random = () => 0.5) => { for (let t = 0; t < seconds; t += 1 / 30) step(game, keys, 1 / 30, bounds, random); return game; };
// partie dont l'intro est finie, sans ennemis ni vague à venir
const quiet = () => { const g = create(); g.time = INTRO; g.wave = 1; g.ships = [{ x: 500, y: 500, vx: 0, vy: 0, reload: 999, phase: 0, frozen: true }]; return g; };

test("les flèches déplacent la baleine et l'orientent dans leur direction", () => {
  for (const [keys, heading, dx, dy] of [[{ right: true }, 0, 1, 0], [{ up: true }, Math.PI / 2, 0, 1], [{ left: true }, Math.PI, -1, 0], [{ down: true }, -Math.PI / 2, 0, -1], [{ up: true, right: true }, Math.PI / 4, 1, 1]]) {
    const g = run(quiet(), keys, 1);
    assert.equal(Math.sign(Math.round(g.x)), dx); assert.equal(Math.sign(Math.round(g.y)), dy);
    assert.ok(Math.abs(Math.cos(g.heading - heading) - 1) < 0.01, "cap " + g.heading);
  }
});

test("la baleine ne sort pas de l'écran", () => {
  const g = run(quiet(), { right: true, up: true }, 10);
  assert.ok(g.x <= bounds.w && g.y <= bounds.h);
});

test("la barre d'espace tire des lasers depuis la bouche, à cadence limitée", () => {
  const g = quiet(); step(g, { fire: true }, 1 / 30, bounds);
  assert.equal(g.lasers.length, 1);
  assert.ok(Math.abs(g.lasers[0].y - mouth(g)[1]) < 1e-6 && g.lasers[0].x >= mouth(g)[0]);
  run(g, { fire: true }, 0.9);
  assert.ok(g.lasers.length > 2 && g.lasers.length <= 7, "lasers " + g.lasers.length);
});

test("un laser qui touche un chasseur le fait exploser en un glitch bref et marque un point", () => {
  const g = quiet();
  g.ships.push({ x: mouth(g)[0] + 8, y: 0, vx: 0, vy: 0, reload: 999, phase: 0, frozen: true });
  step(g, { fire: true }, 1 / 30, bounds); run(g, idle, 0.3);
  assert.equal(g.ships.length, 1);
  assert.equal(g.score, 1);
  assert.equal(g.bursts.length, 1);
  run(g, idle, 0.6);
  assert.equal(g.bursts.length, 0);
});

test("les vagues entrent de tous les côtés, hors de l'écran, après l'intro", () => {
  const g = create(); run(g, idle, INTRO - 0.2);
  assert.equal(g.ships.length, 0);
  let n = 0; const random = () => ((n++ * 0.6180339) % 1);
  run(g, idle, 0.4, random);
  assert.equal(g.wave, 1);
  assert.ok(g.ships.length >= 4);
  const sides = new Set(g.ships.map((s) => Math.abs(s.x) / bounds.w > Math.abs(s.y) / bounds.h ? (s.x > 0 ? "d" : "g") : (s.y > 0 ? "h" : "b")));
  assert.equal(sides.size, 4);
  assert.ok(g.ships.every((s) => Math.abs(s.x) > bounds.w || Math.abs(s.y) > bounds.h));
  g.ships = []; run(g, idle, 0.1, random);
  assert.equal(g.wave, 2);
});

test("les chasseurs tirent sur la baleine ; à 0 point de vie la partie s'arrête", () => {
  const g = quiet();
  g.ships.push({ x: 12, y: 0, vx: 0, vy: 0, reload: 0, phase: 0, frozen: true });
  run(g, idle, 2);
  assert.ok(g.hp < 100 && !g.over, "hp " + g.hp);
  g.hp = 8; run(g, idle, 3);
  assert.equal(g.hp, 0); assert.equal(g.over, true);
  const frozen = JSON.stringify(g); step(g, { right: true, fire: true }, 1, bounds);
  assert.equal(JSON.stringify(g), frozen);
});

test("chaque choc, rayon rouge ou vaisseau, coûte 8 % de vie", () => {
  const g = quiet();
  g.shots = [{ x: 0, y: 0, vx: 0, vy: 0 }];
  step(g, idle, 1 / 30, bounds);
  assert.equal(g.hp, 92);
  g.ships.push({ x: 1, y: 0, vx: 0, vy: 0, reload: 999, phase: 0, frozen: true });
  step(g, idle, 1 / 30, bounds);
  assert.equal(g.hp, 84);
});

const triangles = (data) => Array.from({ length: data.length / 18 }, (_, i) => Array.from({ length: 3 }, (_, k) => data.slice(i * 18 + k * 6, i * 18 + k * 6 + 6)));

test("les chasseurs sont des triangles rouges à halo brillant, pointés vers la baleine", () => {
  const g = quiet(); g.ships = [{ x: 10, y: 0, phase: 0 }];
  const tri = triangles(geometry(g, 0));
  assert.ok(tri.length >= 3 && tri.length <= 6, "triangles " + tri.length);
  assert.ok(tri.flat().every((v) => v[2] === 1 && v[3] < 0.7 && v[4] < 0.7), "rouge");
  assert.ok(tri.some((t) => t[0][5] < 0.4) && tri.some((t) => t[0][5] === 1), "halo translucide et cœur opaque");
  for (const t of tri) assert.ok(t[0][0] < 10 && t[1][0] > 10 && t[2][0] > 10, "pointe vers la baleine");
  assert.notDeepEqual(geometry(g, 0), geometry(g, 0.3), "scintillement");
});

test("géométrie : lasers verts, tirs rouges", () => {
  const colours = (data) => triangles(data).flat().map((v) => v.slice(2, 5));
  const g = quiet(); g.ships = []; g.lasers = [{ x: 0, y: 0, dx: 1, dy: 0 }];
  assert.ok(colours(geometry(g, 0)).every(([r, gr]) => gr > r));
  g.lasers = []; g.shots = [{ x: 0, y: 0, vx: 1, vy: 0 }];
  assert.ok(colours(geometry(g, 0)).every(([r, gr]) => r > gr * 3));
});

test("baleine et chasseurs réduits ; la bouche suit l'échelle affichée", () => {
  assert.ok(SCALE <= 0.7, "échelle " + SCALE);
  assert.ok(Math.abs(mouth(create())[0] - (LENGTH * SCALE) / 2) < 1e-9);
  const g = quiet(); g.ships = [{ x: 10, y: 0, phase: 0 }];
  const data = geometry(g, 0);
  const reach = Math.max(...Array.from({ length: data.length / 6 }, (_, i) => Math.hypot(data[i * 6] - 10, data[i * 6 + 1])));
  assert.ok(reach < 2.2, "envergure avec halo " + reach);
});
