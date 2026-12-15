import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-forced")), p = await c.page(), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
await p.send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
// En contraste forcé les styles calculés ne disent pas ce qui est peint : on compare des pixels
const pixels = async (x, y) => (await p.send("Page.captureScreenshot", { clip: { x, y, width: 2, height: 6, scale: 1 } })).result.data;
const edges = async (s, dx = 0) => {
  const boxes = await p.ev(`[...document.querySelectorAll('${s}')].map(e => { const r = e.getBoundingClientRect(); return [r.left + ${dx}, r.top + r.height / 2 - 3 + scrollY]; })`);
  const out = []; for (const [x, y] of boxes) out.push(await pixels(x, y)); return out;
};
const distinct = async (s, on, dx) => {
  const i = await p.ev(`[...document.querySelectorAll('${s}')].findIndex(e => e.matches('${on}'))`), seen = await edges(s, dx);
  return i >= 0 && seen.filter((x) => x === seen[i]).length === 1 && new Set(seen.filter((_, k) => k !== i)).size === 1;
};
for (const scheme of ["light", "dark"]) {
  await p.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }, { name: "prefers-color-scheme", value: scheme }] });
  await p.go(B); await p.ev("sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('mode','simple')"); await p.go("about:blank"); await p.go(B + "#profil"); await p.sleep(900);
  await p.ev("document.activeElement.blur(); document.querySelector('.menu-button').click()"); await p.sleep(200);
  ok(scheme + " current section stands out", await distinct("#menu a", "[aria-current]"), true);
  await p.ev("document.querySelector('.settings-button').click()"); await p.sleep(200);
  ok(scheme + " chosen theme stands out", await distinct("[data-pick]", "[aria-pressed=true]"), true);
  await p.ev("document.querySelector('.top-clock').click()"); await p.sleep(100);
  const inside = async () => (await edges(".top-clock", 5))[0];
  const running = await inside();
  await p.ev("document.querySelector('.top-clock').click(); document.activeElement.blur()"); await p.sleep(150);
  ok(scheme + " frozen clock stands out", (await inside()) !== running, true);
  const r = await p.send("Page.captureScreenshot"); writeFileSync(at(`forced-${scheme}.png`), Buffer.from(r.result.data, "base64"));
  await p.go(B + "plan-du-site/"); await p.sleep(400);
  const header = (await edges(".site-nav a:not([aria-current])", -8))[0];
  ok(scheme + " annex nav has no boxes around every link", (await edges(".site-nav a:not([aria-current])")).every((x) => x === header), true);
}
ok("no console errors", p.errors.join(" | "), "");
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
