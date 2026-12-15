import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-man")), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
for (const [path, L] of [["", { help: "aide", p: "profil", theme: "clair", titles: "NOM|SYNOPSIS|CATÉGORIES|COMMANDES" }], ["en/", { help: "help", p: "summary", theme: "light", titles: "NAME|SYNOPSIS|CATEGORIES|COMMANDS" }]]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  await p.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: "const mm = window.matchMedia.bind(window); window.matchMedia = q => q === '(pointer: fine)' ? { matches: true } : mm(q);" });
  const size = (w, h) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const press = async (k, code, text) => { await p.key(k, code, text); await p.sleep(250); };
  const open = () => p.ev("!!document.querySelector('dialog.man')?.open");
  const focus = () => p.ev("document.activeElement.getAttribute('data-man') || ''");
  const enter = async () => { await p.go(B + path); await p.ev("sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path); await p.sleep(1800); };
  const help = async () => { await p.type(L.help); await p.sleep(400); };
  await size(1100, 800); await enter(); await help();
  ok(t("opens as a modal"), await open(), true);
  ok(t("man sections"), await p.ev("[...document.querySelectorAll('dialog.man h3')].map(h => h.textContent).join('|')"), L.titles);
  ok(t("every command listed"), await p.ev("(() => { const words = document.querySelector('.log').getAttribute('data-words').split(' '), ids = [...document.querySelectorAll('main > section')].map(s => s.id); const listed = [...document.querySelectorAll('dialog.man .man-command')].map(b => b.getAttribute('data-man')); return ids.concat(words).filter(w => !listed.includes(w)).join(); })()"), "");
  ok(t("each has a description"), await p.ev("[...document.querySelectorAll('dialog.man .man-desc')].every(d => d.textContent.trim().length > 3)"), true);
  ok(t("commands highlighted"), await p.ev("(() => { const b = document.querySelector('.man-command'), d = document.querySelector('.man-desc'); const s = b && getComputedStyle(b); return !!s && Number(s.fontWeight) >= 700 && s.color !== getComputedStyle(d).color; })()"), true);
  ok(t("first command focused"), await focus(), L.p);
  if (!path) { const r = await p.send("Page.captureScreenshot"); writeFileSync(at("man.png"), Buffer.from(r.result.data, "base64")); }
  await press("ArrowDown", 40); const second = await focus(); ok(t("down"), second !== L.p && second !== "", true);
  await press("ArrowUp", 38); ok(t("up"), await focus(), L.p);
  await press("q", 81, "q"); ok(t("q quits"), await open(), false);
  ok(t("back to the prompt"), await p.ev("document.activeElement.id"), "cmd");
  await help(); await press("Escape", 27); ok(t("Escape quits"), await open(), false);
  await help(); await p.ev("document.querySelector('.man-command[data-man=theme]').focus()");
  await press("ArrowRight", 39); ok(t("right goes to the option"), await focus(), "theme " + L.theme);
  await press("ArrowLeft", 37); ok(t("left back to the command"), await focus(), "theme");
  await press("ArrowRight", 39); await press("Enter", 13, "\r"); await p.sleep(300);
  ok(t("option runs"), await p.ev("document.documentElement.dataset.theme + '|' + !!document.querySelector('dialog.man')"), "light|false");
  await help(); await p.ev(`document.querySelector('.man-command[data-man="${L.p}"]').click()`); await p.sleep(600);
  ok(t("command runs"), await p.ev("document.querySelector('main > section.current')?.id + '|' + document.activeElement.id"), L.p + "|cmd");
  await help(); await p.ev("document.querySelector('.man-option[data-man=\"tree -a\"]').click()"); await p.sleep(600);
  ok(t("tree -a: dashboard keeps the focus"), await p.ev("document.querySelector('main').classList.contains('dash-everything') && document.activeElement.classList.contains('dash-row')"), true);
  await size(320, 640); await enter(); await help(); await p.sleep(200);
  ok(t("320 no overflow"), await p.ev("(() => { const d = document.querySelector('dialog.man'); return d.scrollWidth - d.clientWidth <= 0 && d.getBoundingClientRect().right <= innerWidth; })()"), true);
  ok(t("320 targets 24px"), await p.ev("[...document.querySelectorAll('dialog.man button')].every(b => b.getBoundingClientRect().height >= 24 && b.getBoundingClientRect().width >= 24)"), true);
  ok(t("quit button for touch"), await p.ev("!!document.querySelector('dialog.man .man-quit')"), true);
  if (!path) { const r = await p.send("Page.captureScreenshot"); writeFileSync(at("man-320.png"), Buffer.from(r.result.data, "base64")); }
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
