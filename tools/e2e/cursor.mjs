import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const B = BASE, c = await launch(at("chrome-cursor"));
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const cur = "document.querySelector('.prompt .cursor')";
const blink = `(${cur}?.getAnimations() ?? []).some(a => a.effect.getComputedTiming().endTime === Infinity)`;
// colonne du curseur, en caractères
const col = `(() => { const k = ${cur}; if (!k) return null; const i = document.getElementById('cmd'); return Math.round((k.getBoundingClientRect().left - i.getBoundingClientRect().left) / k.getBoundingClientRect().width); })()`;
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const key = async (k, code) => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, key: k, code: k, windowsVirtualKeyCode: code }); await p.sleep(100); };
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
  await p.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: "const mm = window.matchMedia.bind(window); window.matchMedia = q => q === '(pointer: fine)' ? { matches: true } : mm(q);" });
  await p.go(B + path); await p.ev("sessionStorage.clear(); sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path);
  const times = JSON.parse(await p.ev("JSON.stringify(['.hero .facts', '.terminal'].map(s => { const a = document.querySelector(s).getAnimations()[0]; if (!a) return [0, 0]; const t = a.effect.getComputedTiming(); return [t.delay, t.endTime]; }))"));
  ok(t("prompt after the description"), times[1][0] >= times[0][1], true);
  ok(t("prompt within 3s"), times[1][1] <= 3000, true);
  await p.sleep(2600);
  ok(t("input focused on arrival"), await p.ev("document.activeElement.id"), "cmd");
  ok(t("cursor visible"), await p.ev(`!!${cur}?.getClientRects().length`), true);
  ok(t("native caret hidden"), await p.ev("getComputedStyle(document.getElementById('cmd')).caretColor"), "rgba(0, 0, 0, 0)");
  ok(t("blinks"), await p.ev(blink), true);
  ok(t("col empty"), await p.ev(col), 0);
  await p.send("Input.insertText", { text: "lang" }); await p.sleep(150);
  ok(t("col after typing"), await p.ev(col), 4);
  ok(t("suggestion char under cursor"), await p.ev(`${cur}?.textContent`), path ? "u" : "u");
  await key("ArrowLeft", 37);
  ok(t("col after left"), await p.ev(col), 3);
  ok(t("char under cursor"), await p.ev(`${cur}?.textContent`), "g");
  if (!path) { await p.ev(`${cur}.getAnimations().forEach(a => { a.pause(); a.currentTime = 0; })`); const r = await p.send("Page.captureScreenshot", { clip: { x: 0, y: 360, width: 400, height: 60, scale: 3 } }); writeFileSync(at("cursor.png"), Buffer.from(r.result.data, "base64")); }
  await p.ev(`${cur}.getAnimations().forEach(a => a.play())`);
  await p.ev("document.getElementById('cmd').value = 'x'.repeat(200)"); await key("End", 35);
  ok(t("long line: cursor stays in the field"), await p.ev(`(() => { const k = ${cur}?.getBoundingClientRect(), f = document.querySelector('.field').getBoundingClientRect(); return !!k && k.right <= f.right + 1 && k.left >= f.left; })()`), true);
  await p.ev("document.getElementById('cmd').blur()"); await p.sleep(150);
  ok(t("no blink without focus"), await p.ev(blink), false);
  await p.ev("document.getElementById('cmd').focus(); document.querySelector('.refresh-toggle').click(); document.getElementById('cmd').focus()"); await p.sleep(150);
  ok(t("stopped by the button"), await p.ev(blink), false);
  ok(t("still shown when stopped"), await p.ev(`!!${cur}?.getClientRects().length && getComputedStyle(${cur}).opacity`), "1");
  await p.ev("document.querySelector('.refresh-toggle').click(); document.getElementById('cmd').focus()");
  await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await p.sleep(150);
  ok(t("reduced motion: steady"), await p.ev(blink), false);
  await p.send("Emulation.setEmulatedMedia", { features: [] });
  await p.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false }); await p.sleep(200);
  ok(t("320 no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
