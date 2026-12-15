import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-setup")), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const p = await c.page();
await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 650, deviceScaleFactor: 1, mobile: false });
await p.send("Emulation.setFocusEmulationEnabled", { enabled: true });
const fresh = async (path = "") => { await p.go(B + path); await p.ev("sessionStorage.clear()"); await p.go("about:blank"); await p.go(B + path); await p.sleep(400); };
const vis = (s) => p.ev(`!!document.querySelector('${s}')?.getClientRects().length`);
const choices = () => p.ev("[...document.querySelectorAll('.boot .setup-choice')].filter(b => b.getClientRects().length).map(b => b.innerText.trim()).join(' / ')");
const press = async (k, code, text) => { await p.key(k, code, text); await p.sleep(300); };
const state = () => p.ev("location.pathname + '|' + document.documentElement.dataset.mode");
for (const path of ["", "en/"]) {
  await fresh(path);
  const t = (n) => (path || "fr/") + " " + n;
  for (const s of [".hero .actions", ".boot-lines"]) ok(t("boot without " + s), await vis(s), false);
  for (const s of [".banner", ".hero h1", ".hero .headline", ".hero .facts"]) ok(t("boot keeps " + s), await vis(s), true);
  ok(t("headline"), await p.ev("document.querySelector('.hero .headline').innerText.trim()"), path ? "Full Stack TypeScript Developer" : "Développeur Full Stack TypeScript");
  ok(t("step 1: languages in capitals"), await choices(), "1) FRANÇAIS / 2) ENGLISH");
  await p.ev("document.querySelector('.boot [data-set-mode=terminal]').click()"); await p.sleep(300);
  ok(t("full text back in terminal"), await vis(".hero .headline"), true);
}
// clavier : le choix a le focus, chiffres et flèches
await fresh("");
if (!0) { const r = await p.send("Page.captureScreenshot"); writeFileSync(at("setup1.png"), Buffer.from(r.result.data, "base64")); }
await press("1", 49, "1");
ok("number ignored without focus", await choices(), "1) FRANÇAIS / 2) ENGLISH");
await p.ev("document.querySelector('.setup-choice')?.focus()");
await press("ArrowDown", 40);
ok("arrow moves", await p.ev("document.activeElement.innerText"), "2) ENGLISH");
await press("1", 49, "1");
ok("same language: step 2", await choices(), "1) TERMINAL / 2) ACCESSIBLE / 0) LANGUE");
ok("next step appears at once", await p.ev("document.querySelector('.setup-step[data-step=mode]').getAnimations().length"), 0);
ok("focus on first version", await p.ev("document.activeElement.innerText"), "1) TERMINAL");
await p.sleep(500); { const r = await p.send("Page.captureScreenshot"); writeFileSync(at("setup2.png"), Buffer.from(r.result.data, "base64")); }
await press("0", 48, "0"); ok("back to languages", await choices(), "1) FRANÇAIS / 2) ENGLISH");
await press("2", 50, "2"); await p.sleep(600);
ok("other language: page changes, still choosing", await state(), "/en/|boot");
ok("arrives at step 2", await choices(), "1) TERMINAL / 2) ACCESSIBLE / 0) LANGUAGE");
await p.ev("document.querySelector('.setup-choice[data-set-mode]')?.focus()");
await press("2", 50, "2");
ok("accessible version", await state(), "/en/|simple");
await fresh("");
await p.ev("document.querySelector('.setup-choice[data-lang=fr]')?.click()"); await p.sleep(200);
await p.ev("document.querySelector('.setup-choice[data-set-mode=terminal]')?.click()"); await p.sleep(400);
ok("terminal version", await state(), "/|terminal");
await p.sleep(600);
const dashState = "[!!document.querySelector('.dash').getClientRects().length, [...document.querySelectorAll('main > section')].filter(s => s.getClientRects().length).length, document.querySelector('.dash-all').getAttribute('aria-pressed')].join()";
ok("choosing terminal runs tree all", await p.ev(dashState), "true,7,true");
await press("q", 81, "q");
await p.ev("document.querySelector('.mode-button[data-set-mode=simple]').click()"); await p.sleep(300);
await p.ev("document.querySelector('.mode-button[data-set-mode=terminal]').click()"); await p.sleep(400);
ok("header switch does not rerun it", await p.ev(dashState), "false,0,false");
await p.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false }); await fresh("");
ok("320 no overflow", await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
ok("no console errors", p.errors.join(" | "), "");
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
