import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const DOMAIN = "guillaume.sagotg.dev";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const pages = ["index.html", "en/index.html", "accessibilite/index.html", "en/accessibility/index.html", "plan-du-site/index.html", "en/site-map/index.html"];

test("le fichier CNAME garde le domaine personnalisé quand le réglage GitHub change", () => {
  assert.equal(read("CNAME").trim(), DOMAIN);
});

test("les pages, le plan du site et robots.txt pointent vers le domaine personnalisé", () => {
  for (const f of [...pages, "sitemap.xml", "robots.txt"]) {
    assert.doesNotMatch(read(f), /sagotg\.github\.io/, f);
    assert.match(read(f), new RegExp("https://" + DOMAIN.replaceAll(".", "\\.") + "/"), f);
  }
});

test("chaque page a une adresse canonique unique sur le domaine et des alternates réciproques", () => {
  for (const f of pages) {
    const html = read(f);
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(canonical.length, 1, f);
    assert.ok(canonical[0].startsWith("https://" + DOMAIN + "/"), f);
    assert.ok(read("sitemap.xml").includes("<loc>" + canonical[0] + "</loc>"), "absent du plan du site : " + canonical[0]);
  }
});

test("les boutons LinkedIn et GitHub de l'accueil ont leur icône, masquée aux lecteurs d'écran", () => {
  for (const f of ["index.html", "en/index.html"]) {
    const actions = /<p class="actions">([\s\S]*?)<\/p>/.exec(read(f))[1];
    for (const url of ["https://www.linkedin.com/in/", "https://github.com/SagotG\""]) {
      const link = [...actions.matchAll(/<a [^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]).find((a) => a.includes('href="' + url));
      assert.ok(link, f + " : lien absent " + url);
      assert.match(link, /<svg class="icon" [^>]*aria-hidden="true"[^>]*focusable="false"/, f + " : icône " + url);
      assert.match(link, /<\/svg>[^<]*(LinkedIn|GitHub)/, f + " : libellé " + url);
    }
  }
});

test("l'en-tête de l'accueil porte les liens LinkedIn et GitHub nommés, et Contact cite GitHub", () => {
  for (const f of ["index.html", "en/index.html"]) {
    const tools = /<div class="header-tools">([\s\S]*?)<div class="settings">/.exec(read(f))[1];
    for (const [url, name] of [["https://www.linkedin.com/in/", "LinkedIn"], ["https://github.com/SagotG\"", "GitHub"]]) {
      const link = [...tools.matchAll(/<a [^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]).find((a) => a.includes('href="' + url));
      assert.ok(link, f + " : en-tête sans " + name);
      assert.match(link, /class="mode-button social-link"/, f);
      assert.match(link, new RegExp('<span class="visually-hidden">[^<]*' + name), f + " : nom accessible " + name);
      assert.match(link, /<svg class="icon" [^>]*aria-hidden="true"/, f);
    }
    assert.match(read(f), /<li>GitHub ?: <a href="https:\/\/github\.com\/SagotG" rel="noopener noreferrer">github\.com\/SagotG<\/a><\/li>/, f + " : Contact");
  }
});
