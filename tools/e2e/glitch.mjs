import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-glitch")), p = await c.page(), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 650, deviceScaleFactor: 1, mobile: false });
await p.go(B); await p.ev("sessionStorage.clear(); sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B); await p.sleep(2800);
// Le glitch est une rafale brève déclenchée par site.js toutes les 6 s, pas une animation continue
await p.ev("window.bursts = 0; new MutationObserver(() => { if (document.documentElement.hasAttribute('data-glitch')) window.bursts++; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-glitch'] })");
ok("no animation on main between bursts", await p.ev("!document.documentElement.hasAttribute('data-glitch') && document.querySelector('main').getAnimations().filter(a => a.effect.getComputedTiming().endTime === Infinity).length"), 0);
await p.sleep(6500);
ok("a burst starts on its own within 6.5 s", (await p.ev("window.bursts")) >= 1, true);
await p.sleep(700);
ok("the burst ends by itself", await p.ev("document.documentElement.hasAttribute('data-glitch') || document.querySelector('main').getAnimations().length"), 0);
await p.ev("document.documentElement.setAttribute('data-glitch', '')"); await p.sleep(30);
// décalage maximal et séparation des couleurs au cours de la rafale
const scan = `(() => { const m = document.querySelector('main'), a = m.getAnimations()[0]; if (!a) return JSON.stringify([0, false, 0]);
  const d = a.effect.getComputedTiming().duration; let max = 0, split = false; a.pause();
  for (let i = 0; i < 200; i++) { a.currentTime = d * i / 200; const s = getComputedStyle(m), x = s.transform === 'none' ? 0 : Math.abs(new DOMMatrix(s.transform).m41); max = Math.max(max, x); if (x && s.textShadow.includes('255')) split = true; }
  a.play(); return JSON.stringify([max, split, d]); })()`;
let [max, split, burst] = JSON.parse(await p.ev(scan));
ok("content visibly shifts", max >= 6 && max <= 12, true);
ok("colours split during the shift", split, true);
ok("the burst stays brief (under 0.6 s)", burst > 0 && burst <= 600, true);
ok("glow", await p.ev("getComputedStyle(document.body).textShadow !== 'none'"), true);
ok("vignette", await p.ev("getComputedStyle(document.body, '::before').backgroundImage.includes('radial')"), true);
await p.ev("document.documentElement.setAttribute('data-glitch', '')"); await p.sleep(30);
await p.ev(`document.querySelector('main').getAnimations().forEach(a => { a.pause(); a.currentTime = a.effect.getComputedTiming().duration * .1; })`);
let r = await p.send("Page.captureScreenshot"); writeFileSync(at("glitch.png"), Buffer.from(r.result.data, "base64"));
ok("no sideways scroll at the peak", await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
await p.ev("document.querySelector('.refresh-toggle').click()"); await p.sleep(100);
await p.ev("window.bursts = 0"); await p.sleep(6800);
ok("button stops the glitch for good", (await p.ev("window.bursts")) + ":" + (await p.ev("document.querySelector('main').getAnimations().length")), "0:0");
await p.ev("document.querySelector('.refresh-toggle').click(); document.querySelector('.theme-toggle').click()"); await p.sleep(100);
ok("light: no glow", await p.ev("getComputedStyle(document.body).textShadow"), "none");
ok("light: no vignette", await p.ev("getComputedStyle(document.body, '::before').content"), "none");
await p.ev("document.querySelector('.theme-toggle').click(); document.querySelector('[data-set-mode=simple]').click()"); await p.sleep(100);
ok("simple: no glow", await p.ev("getComputedStyle(document.body).textShadow"), "none");
ok("no console errors", p.errors.join(" | "), "");
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
