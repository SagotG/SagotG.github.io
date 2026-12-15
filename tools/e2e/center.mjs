import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-center")), p = await c.page(), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
await p.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
// centre horizontal, et centre vertical de l'espace libre entre ce qui précède l'invite et la barre d'état
const geo = `(() => { const t = document.querySelector('.prompt').getBoundingClientRect(), f = document.querySelector('.site-footer').getBoundingClientRect(),
  h = document.querySelector('main:not(.cleared) .hero') ?? document.querySelector('.site-header');
  const top = h.getBoundingClientRect().bottom, gapTop = t.top - top, gapBottom = f.top - t.bottom;
  return JSON.stringify({ h: Math.abs((t.left + t.right) / 2 - document.documentElement.clientWidth / 2) < 3, v: Math.abs(gapTop - gapBottom) < 40, wide: t.width >= document.documentElement.clientWidth - 90 }); })()`;
const shot = async (n) => { await p.ev("document.getAnimations().filter(a => a.effect.getComputedTiming().endTime !== Infinity).forEach(a => a.finish())"); const r = await p.send("Page.captureScreenshot"); writeFileSync(at(n), Buffer.from(r.result.data, "base64")); };
const run = async (x) => { await p.type(x); await p.sleep(700); };
for (const path of ["", "en/"]) {
  const t = (n) => (path || "fr/") + " " + n, check = async (n, want) => { const g = JSON.parse(await p.ev(geo)); ok(t(n + ": middle"), g.v, want); ok(t(n + ": full width"), g.wide, true); };
  await p.go(B + path); await p.ev("sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path); await p.sleep(2000);
  await check("arrival", true); if (!path) await shot("center1.png");
  await p.ev("document.getElementById('cmd').focus()"); await p.send("Input.insertText", { text: "la" }); await p.sleep(200);
  ok(t("does not jump while typing"), JSON.parse(await p.ev(geo)).h, true);
  await p.ev("document.getElementById('cmd').value=''; document.getElementById('cmd').dispatchEvent(new Event('input'))");
  await run(path ? "help" : "aide"); await check("after help output", false); await p.ev("document.querySelector('dialog.man')?.close()"); await p.sleep(200);
  await run("clear"); await check("after clear", true); if (!path) await shot("center2.png");
  await run(path ? "skills" : "competences"); await check("after a section", false);
  await run("reset"); await check("after reset", true);
  await p.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false }); await p.sleep(200);
  ok(t("320 no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
