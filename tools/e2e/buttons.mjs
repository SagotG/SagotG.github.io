import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const c = await launch(tmp("chrome"));
let fail = 0; const ok = (n, got, want) => { if (got !== want) { fail++; console.log("FAIL", n, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const hue = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map((v) => v / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  return (max === r ? 60 * ((g - b) / d) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4) + 360) % 360; };
const BUTTONS = [["[data-set-mode=simple]", "green", 100, 160], [".settings-button", "amber", 28, 50], [".power-button", "vermilion", 3, 18]];

for (const [path, off] of [["", "éteindre"], ["en/", "shut down"]]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
  await p.go(BASE + path);
  const themes = await p.ev("[...document.querySelectorAll('[data-pick]')].map(b => b.dataset.pick)");
  ok(t("fourteen themes"), themes.length, 14);
  for (const theme of themes) {
    await p.ev(`sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','terminal'); sessionStorage.setItem('theme','${theme}')`);
    await p.go("about:blank"); await p.go(BASE + path);
    const header = await p.ev("getComputedStyle(document.querySelector('.site-header')).backgroundColor");
    for (const [selector, name, from, to] of BUTTONS) {
      const s = await p.ev(`(() => { const b = document.querySelector('${selector}'), c = getComputedStyle(b), r = b.getBoundingClientRect(); return { bg: c.backgroundColor, ink: c.color, line: c.borderTopColor, w: r.width, h: r.height }; })()`);
      const n = t(`${theme} ${name}`);
      ok(n + " hue", hue(s.bg) >= from && hue(s.bg) <= to, true);
      ok(n + " icon on fill >= 4.5", ratio(s.ink, s.bg) >= 4.5, true);
      ok(n + " edge on bar >= 3", ratio(s.line, header) >= 3 || ratio(s.bg, header) >= 3, true);
      ok(n + " compact, still a 24px target", s.w >= 24 && s.w <= 26, true);
      ok(n + " icon centred", await p.ev(`(() => { const b = document.querySelector('${selector}'), i = b.querySelector('svg').getBoundingClientRect(), r = b.getBoundingClientRect(); return Math.abs(i.left + i.width / 2 - (r.left + r.width / 2)) <= .5 && Math.abs(i.top + i.height / 2 - (r.top + r.height / 2)) <= .5; })()`), true);
      ok(n + " round", await p.ev(`(() => { const b = document.querySelector('${selector}'), r = b.getBoundingClientRect(); return r.width === r.height && getComputedStyle(b).borderTopLeftRadius === '50%'; })()`), true);
    }
    if (!path && (theme === "dark" || theme === "light")) {
      const r = await p.send("Page.captureScreenshot", { clip: { x: 700, y: 0, width: 300, height: 44, scale: 3 } });
      writeFileSync(tmp(`buttons-${theme}.png`), Buffer.from(r.result.data, "base64"));
    }
  }
  ok(t("power is an icon with a name"), await p.ev("(() => { const b = document.querySelector('.power-button'); return !!b.querySelector('svg') + '|' + [...b.childNodes].filter(x => x.nodeType === 3).map(x => x.textContent.trim()).join('') + '|' + b.querySelector('.visually-hidden').textContent.toLowerCase() + '|' + !!b.title; })()"), `true||${off}|true`);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
