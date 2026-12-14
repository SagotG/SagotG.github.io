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

test("les logos tiennent dans leur case et n'utilisent que des glyphes de la police", () => {
  for (const [key, { name, art }] of Object.entries(LOGOS)) {
    assert.ok(name, key);
    const lines = art.split("\n");
    assert.ok(lines.length <= 8, key + " : trop haut");
    for (const l of lines) {
      assert.ok([...l].length <= 16, key + " : trop large");
      assert.match(l, /^[\x20-\x7E─-▟]*$/, key + " : glyphe hors police");
    }
  }
});
