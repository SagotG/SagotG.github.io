import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-company")), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const size = (w, h) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const enter = async (mode) => { await p.go(B + path); await p.ev(`sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','${mode}')`); await p.go("about:blank"); await p.go(B + path + "#experience"); await p.sleep(1500); };
  const shown = "[...document.querySelectorAll('main > section.current .company')].filter(e => e.getClientRects().length).length";
  for (const w of [1400, 320]) {
    await size(w, 900); await enter("terminal");
    ok(t(w + " five company logos"), await p.ev(shown), 5);
    ok(t(w + " top left, above the title"), await p.ev("[...document.querySelectorAll('main > section.current article')].every(a => { const l = a.querySelector('.company')?.getBoundingClientRect(), h = a.querySelector('h3').getBoundingClientRect(); return !!l && l.bottom <= h.top + 1 && Math.abs(l.left - h.left) < 2; })"), true);
    ok(t(w + " hidden from assistive tech"), await p.ev("[...document.querySelectorAll('.company')].every(e => e.getAttribute('aria-hidden') === 'true')"), true);
    ok(t(w + " no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
    if (w === 1400) ok(t("tech logos still start at the top"), await p.ev("(() => { const a = document.getElementById('sg-tech-lead'); return Math.abs(a.querySelector('.logos').getBoundingClientRect().top - a.querySelector('.company').getBoundingClientRect().top) < 3; })()"), true);
    if (!path && w === 1400) for (const id of ["abbeal", "placeloop"]) { await p.ev(`document.querySelector('main').getAnimations().forEach(a => a.cancel()); document.getElementById('${id}').scrollIntoView()`); await p.sleep(300); const r = await p.send("Page.captureScreenshot"); writeFileSync(at("company-" + id + ".png"), Buffer.from(r.result.data, "base64")); }
  }
  await enter("simple"); ok(t("simple mode: none"), await p.ev("[...document.querySelectorAll('.company')].filter(e => e.getClientRects().length).length"), 0);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
