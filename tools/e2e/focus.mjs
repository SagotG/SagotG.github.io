import { launch, BASE, out as tmp } from "./cdp.mjs";
const at = tmp; const c = await launch(at("chrome-focus")), p = await c.page(), B = BASE;
await p.send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 600, deviceScaleFactor: 1, mobile: false });
let fail = 0;
for (const hash of ["#placeloop", ""]) {
  await p.go(B); await p.ev("sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + hash);
  await p.ev("document.querySelector('.mode-button[data-set-mode=simple]').click()"); await p.sleep(100);
  const got = await p.ev("(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.tagName + (r.bottom > 0 && r.top < innerHeight ? ' visible' : ' offscreen'); })()");
  const want = hash ? "H3 visible" : "H1 visible";
  if (got !== want) { fail++; console.log("FAIL", hash || "home", got, "want", want); }
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
