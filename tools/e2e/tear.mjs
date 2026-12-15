import { launch, BASE, out as tmp } from "./cdp.mjs";
const at = tmp; const c = await launch(at("chrome-tear")), p = await c.page(), B = BASE;
await p.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 700, deviceScaleFactor: 1, mobile: false });
let fail = 0;
for (const path of ["accessibilite/", "plan-du-site/", "#experience"]) {
  await p.go(B); await p.ev("sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path); await p.sleep(800);
  await p.ev("document.documentElement.setAttribute('data-glitch', '')"); await p.sleep(50);
  for (const ms of [0, 60, 100, 200, 330, 400]) {
    const over = await p.ev(`(() => { document.querySelector('main').getAnimations().forEach(a => { a.pause(); a.currentTime = ${ms}; }); return document.documentElement.scrollWidth - document.documentElement.clientWidth; })()`);
    if (over > 0) { fail++; console.log("FAIL", path, "à", ms, "ms : débordement de", over, "px"); }
  }
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
