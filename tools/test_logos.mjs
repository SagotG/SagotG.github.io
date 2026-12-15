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

test("chaque couleur a ses classes dans la feuille de style (pas de style en ligne, CSP)", () => {
  const css = read("assets/css/style.css");
  for (const hex of new Set(Object.values(LOGOS).flatMap((l) => Object.values(l.colors)))) {
    for (const [prefix, property] of [["c", "color"], ["b", "background-color"]]) {
      assert.ok(css.includes(`.${prefix}-${hex.slice(1)} { ${property}: ${hex}; }`), prefix + " " + hex);
    }
  }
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

test("les postes à la Société Générale citent Nginx, Docker et Kubernetes, logos compris", () => {
  for (const page of ["index.html", "en/index.html"]) {
    const jobs = [...read(page).matchAll(/<article class="job" id="(sg-[^"]+)"[^>]*data-logos="([^"]+)"[\s\S]*?<\/article>/g)];
    assert.equal(jobs.length, 2, page);
    for (const [html, id, logos] of jobs) {
      for (const tech of ["Nginx", "Docker", "Kubernetes"]) {
        assert.ok(html.includes(tech), `${page} ${id} : ${tech}`);
        assert.ok(logos.split(" ").includes(tech.toLowerCase()), `${page} ${id} : logo ${tech}`);
      }
    }
  }
});

test("Git sur chaque poste, Copilot sur celui de Tech Lead, Claude chez Abbeal", () => {
  for (const page of ["index.html", "en/index.html"]) {
    const jobs = [...read(page).matchAll(/<article class="job" id="([^"]+)"[\s\S]*?<\/article>/g)];
    assert.equal(jobs.length, 5, page);
    for (const [html, id] of jobs) {
      assert.match(html, /\bGit\b/, `${page} ${id} : Git`);
      assert.ok(/data-logos="[^"]*\bgit\b/.test(html), `${page} ${id} : logo Git`);
      assert.equal(html.includes("GitHub Copilot"), id === "sg-tech-lead", `${page} ${id} : Copilot`);
      assert.equal(/\bClaude\b/.test(html), id === "abbeal", `${page} ${id} : Claude`);
    }
  }
});

test("Abbeal porte le logo Anthropic, et le texte le nomme", () => {
  for (const page of ["index.html", "en/index.html"]) {
    const [html, logos] = read(page).match(/<article class="job" id="abbeal" data-logos="([^"]+)"[\s\S]*?<\/article>/);
    assert.ok(logos.split(" ").includes("anthropic"), page);
    assert.ok(html.includes("Claude (Anthropic)"), page);
  }
});

test("chaque poste porte le logo de son entreprise, dans les deux langues", () => {
  const want = { abbeal: "abbeal", "sg-tech-lead": "societe-generale", "sg-full-stack": "societe-generale", placeloop: "placeloop", crealytics: "crealytics" };
  for (const page of ["index.html", "en/index.html"]) {
    const got = Object.fromEntries([...read(page).matchAll(/<article class="job" id="([^"]+)"[^>]*data-company="([^"]+)"/g)].map((m) => [m[1], m[2]]));
    assert.deepEqual(got, want, page);
  }
  for (const key of Object.values(want)) assert.ok(LOGOS[key], "logo absent : " + key);
});
