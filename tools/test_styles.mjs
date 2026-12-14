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

const THEMES = [":root", ':root[data-theme="light"]'];
const shade = (hex, f) => "#" + [1, 3, 5].map((i) => Math.round(f(parseInt(hex.slice(i, i + 2), 16))).toString(16).padStart(2, "0")).join("");

test("contrastes des deux thèmes, y compris sous les lignes de balayage (thème sombre)", () => {
  const alpha = Number(/--scan:\s*([\d.]+)/.exec(css)?.[1]);
  assert.ok(alpha > 0, "--scan absent");
  for (const theme of THEMES) {
    const p = palette(theme);
    const dim = (hex) => (theme === ":root" ? shade(hex, (c) => c * (1 - alpha)) : hex);
    for (const bg of ["bg", "surface"]) {
      for (const fg of ["text", "accent", "muted", "error"]) {
        assert.ok(ratio(p[fg], p[bg]) >= 7, `${theme} --${fg} sur --${bg}`);
        assert.ok(ratio(dim(p[fg]), dim(p[bg])) >= 7, `${theme} --${fg} sur --${bg}, sous une ligne de balayage`);
      }
      assert.ok(ratio(p.border, p[bg]) >= 3, `${theme} --border sur --${bg}`);
    }
  }
});

test("une animation en boucle n'existe que si son bouton d'arrêt est actif", () => {
  const loops = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{[^{}]*\binfinite\b[^{}]*\}/g)];
  assert.ok(loops.length, "aucun défaut de rafraîchissement");
  for (const [, selector] of loops) {
    for (const part of selector.split(",")) assert.match(part, /\[data-refresh="on"\]/, part.trim());
  }
});

test("contrastes sous la bande de rafraîchissement", () => {
  const p = palette(":root");
  const alpha = Number(/--roll:\s*([\d.]+)/.exec(css)?.[1]);
  assert.ok(alpha > 0 && alpha <= 0.08, "--roll absent ou trop fort");
  const lit = (hex) => "#" + [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * alpha).toString(16).padStart(2, "0"); }).join("");
  for (const fg of ["text", "accent", "muted", "error"]) assert.ok(ratio(lit(p[fg]), lit(p.bg)) >= 7, `--${fg} sous la bande`);
});

test("contraste des bordures annoncé dans la déclaration", () => {
  const announced = /au moins ([\d,]+):1\.", "Borders and focus/.exec(readFileSync(new URL("build_pages.py", import.meta.url), "utf8"))[1];
  for (const selector of THEMES) {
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
