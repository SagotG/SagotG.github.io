import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../assets/js/logos.js";

const read = (page) => readFileSync(new URL("../" + page, import.meta.url), "utf8");
const used = (page) => Object.fromEntries([...read(page).matchAll(/<article class="job" id="([^"]+)"[^>]*data-logos="([^"]+)"/g)].map((m) => [m[1], m[2].split(" ")]));

test("les deux langues affichent les mêmes logos, tous dessinés", () => {
  const fr = used("index.html");
  assert.deepEqual(used("en/index.html"), fr);
  assert.ok(Object.keys(fr).length >= 4);
  for (const key of Object.values(fr).flat()) assert.ok(LOGOS[key], "logo absent : " + key);
});

test("les logos sont pleins, en couleur, et tiennent dans leur case", () => {
  for (const [key, { name, colors, art, fg, bg }] of Object.entries(LOGOS)) {
    assert.ok(name, key);
    assert.ok(art.length <= 12, key + " : trop haut");
    assert.deepEqual([fg.length, bg.length], [art.length, art.length], key);
    art.forEach((line, i) => {
      assert.ok([...line].length <= 24, key + " : trop large");
      assert.deepEqual([fg[i].length, bg[i].length], [[...line].length, [...line].length], key + " : couleurs décalées");
      assert.match(line, /^[ ▀-▟]*$/, key + " : blocs seulement");
      for (const c of fg[i] + bg[i]) assert.ok(c === " " || /^#[0-9A-F]{6}$/.test(colors[c]), key + " : couleur inconnue " + c);
    });
    assert.ok(art.join("").replaceAll(" ", "").length >= 40, key + " : pas assez plein");
  }
});
