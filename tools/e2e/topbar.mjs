import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-topbar")), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
for (const [path, L] of [["", { sec: "competences" }], ["en/", { sec: "skills" }]]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  await p.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const size = (w, h) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const vis = (s) => p.ev(`!!document.querySelector('${s}')?.getClientRects().length`);
  const press = async (k, code) => { await p.key(k, code); await p.sleep(250); };
  const shot = async (n) => { await p.ev("document.querySelector('main').getAnimations().forEach(a => a.cancel())"); const r = await p.send("Page.captureScreenshot"); writeFileSync(at(n), Buffer.from(r.result.data, "base64")); };
  const enter = async (mode) => { await p.go(B + path); await p.ev(`sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','${mode}')`); await p.go("about:blank"); await p.go(B + path); await p.sleep(1800); };
  const closed = () => p.ev("document.getElementById('menu').hidden + '|' + document.querySelector('.menu-button').getAttribute('aria-expanded')");
  const open = () => p.ev("document.querySelector('.menu-button').focus(); document.querySelector('.menu-button').click()");
  const bar = "(() => { const h = document.querySelector('.site-header').getBoundingClientRect(); return Math.round(h.top) + '|' + (h.height <= 48); })()";
  for (const mode of ["terminal", "simple"]) {
    for (const w of [1400, 320]) {
      await size(w, 800); await enter(mode);
      const n = t(mode + " " + w);
      ok(n + " one thin bar", await p.ev(bar), "0|true");
      ok(n + " burger on the left", await p.ev("(() => { const b = document.querySelector('.menu-button').getBoundingClientRect(); return b.width > 0 && b.left < 40; })()"), true);
      ok(n + " every bar button on screen", await p.ev("[...document.querySelectorAll('.site-header button')].filter(b => b.getClientRects().length).every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth; })"), true);
      ok(n + " closed", await closed(), "true|false");
      ok(n + " no overflow", await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
      await open(); await p.sleep(250);
      ok(n + " eight entries", await p.ev("[...document.querySelectorAll('#menu a')].filter(a => a.getClientRects().length).length"), 8);
      ok(n + " stacked, on screen", await p.ev("(() => { const l = [...document.querySelectorAll('#menu a')].map(a => a.getBoundingClientRect()); return l.every((r, i) => r.right <= innerWidth && r.height >= 24 && (!i || r.top >= l[i-1].bottom - 1)); })()"), true);
      if (!path) await shot(`top-${mode}-${w}.png`);
      await press("Escape", 27);
      ok(n + " Escape closes, focus back", await closed() + "|" + await p.ev("document.activeElement.classList.contains('menu-button')"), "true|false|true");
      await open(); await p.ev(`document.querySelector('#menu a[href="#${L.sec}"]').click()`); await p.sleep(900);
      ok(n + " link closes and goes", await closed() + "|" + await p.ev("location.hash"), `true|false|#${L.sec}`);
      ok(n + " title not under the bar", await p.ev(`document.querySelector('#${L.sec} h2').getBoundingClientRect().top >= document.querySelector('.site-header').getBoundingClientRect().bottom - 1`), true);
      ok(n + " clock HH:MM:SS", await p.ev("/^([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d$/.test(document.querySelector('.top-clock time')?.textContent)"), true);
      ok(n + " clock visible, centred on wide screens", await p.ev("(() => { const r = document.querySelector('.top-clock').getBoundingClientRect(); return r.width > 0 && r.height >= 24 && (innerWidth < 800 || Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) < 3); })()"), true);
      const time = () => p.ev("document.querySelector('.top-clock time').textContent");
      const t0 = await time(); await p.sleep(1200); ok(n + " ticks", (await time()) !== t0, true);
      await p.ev("document.querySelector('.top-clock').click()"); const t1 = await time(); await p.sleep(1200);
      ok(n + " click freezes", (await time()) + "|" + await p.ev("document.querySelector('.top-clock').getAttribute('aria-pressed')"), t1 + "|true");
      await p.ev("document.querySelector('.top-clock').click()"); await p.sleep(100); ok(n + " click resumes", (await time()) !== t1, true);
    }
  }
  await size(1400, 800); await enter("simple");
  ok(t("space between sections"), await p.ev("(() => { const [a, b] = document.querySelectorAll('main > section'); const s = getComputedStyle(b); return parseFloat(s.marginTop) >= 16 && parseFloat(s.paddingTop) >= 32; })()"), true);
  if (!path) { await p.ev("window.scrollTo(0, document.querySelector('main > section').offsetTop - 60)"); await p.sleep(300); await shot("top-sections.png"); }
  await enter("boot"); ok(t("boot: no menu"), await vis(".menu-button"), false);
  await p.send("Emulation.setScriptExecutionDisabled", { value: true }); await p.go(B + path); await p.sleep(400);
  await p.send("Emulation.setScriptExecutionDisabled", { value: false });
  ok(t("no JS: links visible, no button"), await p.ev("[...document.querySelectorAll('.site-nav a')].every(a => a.getClientRects().length) + '|' + !!document.querySelector('.menu-button').getClientRects().length"), "true|false");
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
