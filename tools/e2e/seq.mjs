import { launch, BASE, out as tmp } from "./cdp.mjs";
const at = tmp; const B = BASE, c = await launch(at("chrome-seq"));
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const order = [".banner", ".hero h1", ".hero .headline", ".hero .facts", ".hero .actions", ".boot .setup-step"];
const times = `JSON.stringify(${JSON.stringify(order)}.map(s => { const el = document.querySelector(s); const a = el.getAnimations()[0];
  if (!el.getClientRects().length) return null; if (!a) return [0, 0]; const t = a.effect.getComputedTiming(); return [t.delay, t.endTime]; }))`;
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const load = async (w) => { await p.send("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.go(B + path); await p.ev("sessionStorage.clear()"); await p.go("about:blank"); await p.go(B + path); return JSON.parse(await p.ev(times)); };
  let r;
  for (const w of [1200, 500]) {
    r = await load(w);
    const seen = r.map((x, i) => [order[i], x]).filter(([, x]) => x);
    seen.forEach(([name, x], i) => { if (i) ok(t(w + " " + name + " starts after " + seen[i - 1][0]), x[0] >= seen[i - 1][1][1] || name === ".boot .setup-step" && x[0] === seen[i - 1][1][0], true); });
    ok(t(w + " ends within 3s"), Math.max(...seen.map(([, x]) => x[1])) <= 3000, true);
  }
  await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  r = await load(1200);
  ok(t("reduced motion: nothing delayed"), r.every((x) => !x || x[1] === 0), true);
  await p.send("Emulation.setEmulatedMedia", { features: [] });
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
