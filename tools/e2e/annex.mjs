import { launch, BASE, out as tmp } from "./cdp.mjs";
const at = tmp; const c = await launch(at("chrome-annex")), p = await c.page();
await p.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
const out = [];
for (let i = 0; i < 6; i++) {
  await p.go(BASE + "accessibilite/"); await p.sleep(700);
  out.push(await p.ev("Math.round(innerHeight - document.querySelector('.site-footer').getBoundingClientRect().bottom)"));
}
const fail = out.some((gap) => gap !== 0) || p.errors.length;
console.log(fail ? "FAIL écart sous le pied de page (px) : " + out.join(" ") + " | " + p.errors.join(" | ") : "ALL OK");
c.proc.kill(); process.exit(fail ? 1 : 0);
