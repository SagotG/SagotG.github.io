import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const B = BASE, c = await launch(at("chrome-logos"));
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const shownLogos = "[...document.querySelectorAll('main > section.current .logos')].filter(l => l.getClientRects().length).length";
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const size = (w) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: false });
  await size(1600); await p.go(B + path); await p.ev("sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path + "#experience"); await p.sleep(900);
  ok(t("logos on wide screen"), await p.ev(shownLogos), 5);
  ok(t("on the right half, text on the left"), await p.ev(`[...document.querySelectorAll('.current article[data-logos]')].every(a => { const w = a.getBoundingClientRect(), mid = w.left + w.width / 2;
    return a.querySelector('.logos').getBoundingClientRect().left >= mid - 1 && [...a.children].filter(x => !x.matches('.logos')).every(x => x.getBoundingClientRect().right <= mid + 1); })`), true);
  ok(t("jobs do not overlap"), await p.ev("[...document.querySelectorAll('.current article')].every((a, i, all) => !i || a.getBoundingClientRect().top >= all[i-1].getBoundingClientRect().bottom - 1) && [...document.querySelectorAll('.current article[data-logos]')].every(a => a.querySelector('.logos').getBoundingClientRect().bottom <= a.getBoundingClientRect().bottom + 1)"), true);
  ok(t("hidden from AT"), await p.ev("[...document.querySelectorAll('.logos')].every(l => l.getAttribute('aria-hidden') === 'true')"), true);
  if (!path) { const r = await p.send("Page.captureScreenshot"); writeFileSync(at("logos.png"), Buffer.from(r.result.data, "base64")); }
  await p.type("experience"); await p.sleep(400); await p.type("profil"); await p.sleep(600);
  ok(t("history copy exists"), await p.ev("document.querySelectorAll('.history .logos span').length > 0"), true);
  ok(t("no style attribute to block"), await p.ev("document.querySelectorAll('.logos [style]').length"), 0);
  ok(t("colour kept in history"), await p.ev("getComputedStyle([...document.querySelectorAll('.history .logo pre span')].find(s => s.textContent.includes('█'))).color"), "rgb(240, 80, 50)");
  await p.type("experience"); await p.sleep(600);
  await size(1100); await p.sleep(200);
  ok(t("hidden below 1200px"), await p.ev(shownLogos), 0);
  ok(t("no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  await size(1600); await p.ev("document.querySelector('[data-set-mode=simple]').click()"); await p.sleep(200);
  ok(t("simple mode: none"), await p.ev("[...document.querySelectorAll('.logos')].filter(l => l.getClientRects().length).length"), 0);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
