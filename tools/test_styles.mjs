import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/css/style.css", import.meta.url), "utf8");

function palette(selector) {
  const block = css.split("\n" + selector + " {")[1]?.split("}")[0];
  assert.ok(block, "bloc absent : " + selector);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
}
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const selector of [":root", ':root[data-theme="night"]']) {
  test("contrastes " + selector, () => {
    const p = palette(selector);
    for (const fg of ["text", "accent", "muted", "error"]) {
      for (const bg of ["bg", "surface"]) assert.ok(ratio(p[fg], p[bg]) >= 7, `--${fg} sur --${bg}`);
    }
    assert.ok(ratio(p.border, p.bg) >= 3, "--border sur --bg");
  });
}

test("aucune animation en boucle", () => assert.doesNotMatch(css, /\binfinite\b/));

test("contraste des bordures annoncé dans la déclaration", () => {
  const announced = /au moins ([\d,]+):1\.", "Button and input borders/.exec(readFileSync(new URL("build_pages.py", import.meta.url), "utf8"))[1];
  for (const selector of [":root", ':root[data-theme="night"]']) {
    const p = palette(selector);
    for (const bg of ["bg", "surface"]) assert.ok(ratio(p.border, p[bg]) >= Number(announced.replace(",", ".")), `${selector} --border sur --${bg}`);
  }
});

test("aucune conformité annoncée tant que le lecteur d'écran n'a pas été essayé", () => {
  const read = (page) => readFileSync(new URL("../" + page, import.meta.url), "utf8");
  if (!read("accessibilite/index.html").includes("Aucun essai avec un lecteur d’écran")) return;
  for (const page of ["index.html", "en/index.html", "accessibilite/index.html", "en/accessibility/index.html",
    "plan-du-site/index.html", "en/site-map/index.html", "404.html"]) {
    assert.doesNotMatch(read(page), /totalement conforme|fully compliant/, page);
  }
});
