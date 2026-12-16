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

const PALETTES = [...css.matchAll(/\n(:root\[data-palette="([\w-]+)"\]) \{/g)].map((m) => ({ selector: m[1], id: m[2] }));
const THEMES = [":root", ':root[data-theme="light"]', ...PALETTES.map((p) => p.selector)];
const isDark = (theme) => theme !== ':root[data-theme="light"]' && !theme.includes('"light-');
const shade = (hex, f) => "#" + [1, 3, 5].map((i) => Math.round(f(parseInt(hex.slice(i, i + 2), 16))).toString(16).padStart(2, "0")).join("");

test("contrastes de tous les thèmes, y compris sous les lignes de balayage (thèmes sombres)", () => {
  const alpha = Number(/--scan:\s*([\d.]+)/.exec(css)?.[1]);
  assert.ok(alpha > 0, "--scan absent");
  for (const theme of THEMES) {
    const p = palette(theme);
    const dim = (hex) => (isDark(theme) ? shade(hex, (c) => c * (1 - alpha)) : hex);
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
  const alpha = Number(/--roll:\s*([\d.]+)/.exec(css)?.[1]);
  assert.ok(alpha > 0 && alpha <= 0.08, "--roll absent ou trop fort");
  const lit = (hex) => "#" + [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * alpha).toString(16).padStart(2, "0"); }).join("");
  for (const theme of THEMES.filter(isDark)) {
    const p = palette(theme);
    for (const fg of ["text", "accent", "muted", "error"]) assert.ok(ratio(lit(p[fg]), lit(p.bg)) >= 7, `${theme} --${fg} sous la bande`);
  }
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

test("six palettes sombres et six claires, complètes, chacune avec son bouton dans les deux langues", () => {
  assert.equal(PALETTES.filter((p) => p.id.startsWith("dark-")).length, 6);
  assert.equal(PALETTES.filter((p) => p.id.startsWith("light-")).length, 6);
  const ids = ["dark", "light", ...PALETTES.map((p) => p.id)].sort();
  for (const { selector } of PALETTES) assert.equal(Object.keys(palette(selector)).length, 8, selector);
  for (const page of ["index.html", "en/index.html"]) {
    const html = readFileSync(new URL("../" + page, import.meta.url), "utf8");
    assert.deepEqual([...html.matchAll(/data-pick="([\w-]+)"/g)].map((m) => m[1]).sort(), ids, page);
  }
});

test("la déclaration décrit l'horloge et l'emplacement réel du bouton « Scintillement »", () => {
  const read = (page) => readFileSync(new URL("../" + page, import.meta.url), "utf8");
  for (const [page, clock, settings] of [["accessibilite/index.html", /horloge/, /réglages/], ["en/accessibility/index.html", /clock/, /settings/]]) {
    const html = read(page);
    assert.match(html, clock, page); assert.match(html, settings, page);
    assert.doesNotMatch(html, /onglet courant|current tab|de l’en-tête\. Tout|button in the header/, page);
  }
});

test("toutes les pages chargent la feuille minifiée, plus petite que la source", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const root = new URL("../", import.meta.url);
  const pages = ["index.html", "en/index.html", "404.html", "accessibilite/index.html", "en/accessibility/index.html", "plan-du-site/index.html", "en/site-map/index.html"];
  for (const page of pages) {
    const html = readFileSync(new URL(page, root), "utf8");
    assert.match(html, /href="[^"]*assets\/css\/style\.min\.css"/, page);
    assert.doesNotMatch(html, /assets\/css\/style\.css"/, page);
  }
  assert.ok(statSync(new URL("assets/css/style.min.css", root)).size < statSync(new URL("assets/css/style.css", root)).size * 0.85);
});

// --- Mobile ---
// Règles de premier niveau ou dans @media screen : un :hover y est interdit hors (hover: hover)
function hoverOutsideMedia() {
  const bad = []; let depth = 0; const stack = [];
  for (const line of css.split("\n")) {
    const opens = (line.match(/{/g) || []).length, closes = (line.match(/}/g) || []).length;
    const head = line.slice(0, line.indexOf("{") < 0 ? 0 : line.indexOf("{"));
    if (/:hover/.test(head) && !stack.some((m) => /hover:\s*hover/.test(m))) bad.push(line.trim().slice(0, 50));
    if (opens > closes && /^\s*@media/.test(line)) stack.push(line);
    else if (opens > closes) stack.push("");
    for (let i = 0; i < closes - opens; i++) stack.pop();
  }
  return bad;
}

test("le survol ne s'applique qu'aux appareils qui en ont un (pas de survol collé au toucher)", () => {
  assert.deepEqual(hoverOutsideMedia(), []);
});

test("le champ de saisie fait au moins 16 px au toucher (sinon Safari iOS zoome)", () => {
  assert.match(css, /@media \(pointer: coarse\)[^{]*\{[^@]*\.prompt \.field\s*\{[^}]*font-size:\s*max\(16px/);
});

test("cibles tactiles de 44 px pour les puces de commandes et les ancres", () => {
  const coarse = css.split("@media (pointer: coarse)").slice(1).join("\n");
  assert.match(coarse, /\.command\s*\{[^}]*min-height:\s*44px/);
  assert.match(coarse, /\.anchor\s*\{[^}]*padding:[^;}]*rem/);
});

test("petit écran en hauteur : le pied de page ne reste pas collé, l'invite se colle en bas", () => {
  const m = /@media \(max-width: 40rem\) and \(max-height: 36rem\) \{([^@]*?)\n\}/.exec(css);
  assert.ok(m, "bloc absent");
  assert.match(m[1], /\.site-footer\s*\{[^}]*position:\s*static/);
  assert.match(m[1], /\.terminal\s*\{[^}]*bottom:\s*0/);
});

test("les icônes de marque sont pleines : le contour des icônes d'interface les boucherait", () => {
  assert.match(css, /\n\.button \.icon, \.social-link \.icon \{[^}]*fill: currentColor;[^}]*stroke: none;/);
});

test("les liens sociaux de l'en-tête ne s'affichent qu'en mode terminal", () => {
  assert.match(css, /\n\.header-tools \.social-link \{ display: none; \}/);
  assert.match(css, /\[data-mode="terminal"\] \.header-tools \.social-link \{[^}]*display: inline-grid/);
});
