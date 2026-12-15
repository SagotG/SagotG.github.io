import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-themes")), B = BASE;
let fail = 0; const ok = (n, got, want) => { if (got !== want) { fail++; console.log("FAIL", n, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const size = (w, h) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const enter = async (mode) => { await p.go(B + path); await p.ev(`sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','${mode}')`); await p.go("about:blank"); await p.go(B + path); await p.sleep(900); };
  const bg = () => p.ev("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toLowerCase()");
  const state = () => p.ev("[document.documentElement.getAttribute('data-theme'), document.documentElement.getAttribute('data-palette'), document.querySelector('meta[name=theme-color]').content.toLowerCase()].join('|')");
  const open = () => p.ev("document.querySelector('.settings-button').click()");
  const pick = (id) => p.ev(`document.querySelector('[data-pick="${id}"]').click()`);
  const pressed = () => p.ev("[...document.querySelectorAll('[data-pick][aria-pressed=true]')].map(b => b.dataset.pick).join()");
  const shot = async (n) => { const r = await p.send("Page.captureScreenshot"); writeFileSync(at(n), Buffer.from(r.result.data, "base64")); };
  for (const [w, mode] of [[1400, "terminal"], [320, "simple"]]) {
    await size(w, 800); await enter(mode); await open(); await p.sleep(200);
    const n = t(mode + " " + w);
    ok(n + " fourteen swatches shown", await p.ev("[...document.querySelectorAll('[data-pick]')].filter(b => b.getClientRects().length).length"), 14);
    ok(n + " targets, named, colours only", await p.ev("[...document.querySelectorAll('[data-pick]')].every(b => { const r = b.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 && r.left >= 0 && r.right <= document.documentElement.clientWidth && b.textContent.trim() && b.querySelector('.visually-hidden') && b.querySelectorAll('svg rect').length >= 7; })"), true);
    ok(n + " no overflow", await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
    ok(n + " default pressed", await pressed(), "dark");
    await pick("dark-dracula"); await p.sleep(150);
    ok(n + " dracula", (await bg()) + "|" + await state() + "|" + await pressed(), "#282a36||dark-dracula|#282a36|dark-dracula");
    ok(n + " panel stays open", await p.ev("!document.getElementById('settings').hidden"), true);
    if (!path) await shot(`theme-${w}-dracula.png`);
    await pick("light-gruvbox"); await p.sleep(150);
    ok(n + " gruvbox", (await bg()) + "|" + await state(), "#fbf1c7|light|light-gruvbox|#fbf1c7");
    ok(n + " light button follows", await p.ev("document.querySelector('.theme-toggle').getAttribute('aria-pressed')"), "true");
    if (!path) await shot(`theme-${w}-gruvbox.png`);
    await p.go(B + path); await p.sleep(700);
    ok(n + " kept after reload", (await bg()) + "|" + await state(), "#fbf1c7|light|light-gruvbox|#fbf1c7");
    await p.go(B + (path ? "en/site-map/" : "plan-du-site/")); await p.sleep(500);
    ok(n + " applied on annex page", await bg(), "#fbf1c7");
    await p.go(B + path); await p.sleep(700); await open();
    await p.ev("document.querySelector('.theme-toggle').click()"); await p.sleep(150);
    ok(n + " toggle back to default dark", (await bg()) + "|" + await state() + "|" + await pressed(), "#181818|||#181818|dark");
    await pick("light"); await p.sleep(100);
    ok(n + " default light", await bg(), "#ffffff");
    await pick("light-ayu");
    await p.send("Emulation.setEmulatedMedia", { media: "print" });
    ok(n + " print stays black on white", (await bg()), "#ffffff");
    await p.send("Emulation.setEmulatedMedia", { media: "" });
  }
  await p.ev("sessionStorage.setItem('theme', 'light-<x>')"); await p.go(B + path); await p.sleep(500);
  ok(t("unknown value falls back"), await state(), "||#181818");
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
