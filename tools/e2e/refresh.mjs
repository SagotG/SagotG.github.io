import { launch, BASE, out as tmp } from "./cdp.mjs";
import { rmSync } from "node:fs";
const dir = new URL("./chrome-refresh", import.meta.url).pathname; rmSync(dir, { recursive: true, force: true });
const B = BASE, c = await launch(dir);
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const loops = "document.getAnimations().filter(a => a.effect.getComputedTiming().endTime === Infinity).length";
const btn = "document.querySelector('.refresh-toggle')";
const vis = `!!${btn}?.getClientRects().length`;
for (const path of ["", "accessibilite/", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  await p.go(B + path); await p.ev("sessionStorage.clear()"); await p.go("about:blank"); await p.go(B + path);
  ok(t("running by default"), (await p.ev(loops)) > 0, true);
  ok(t("button in header"), await p.ev(`!!document.querySelector('.header-tools .refresh-toggle') && !document.querySelector('.site-footer button')`), true);
  await p.ev("document.querySelector('.settings-panel[hidden]') && document.querySelector('.settings-button').click()"); ok(t("stop button visible"), await p.ev(vis), true);
  ok(t("pressed"), await p.ev(btn + "?.getAttribute('aria-pressed')"), "true");
  await p.ev(btn + "?.click()"); await p.sleep(100);
  ok(t("stopped"), await p.ev(loops), 0);
  ok(t("not pressed"), await p.ev(btn + "?.getAttribute('aria-pressed')"), "false");
  await p.go("about:blank"); await p.go(B + path);
  ok(t("stays stopped on reload"), await p.ev(loops), 0);
  await p.ev(btn + "?.click()");
  await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await p.sleep(100);
  ok(t("reduced motion: nothing moves"), await p.ev(loops), 0);
  ok(t("reduced motion: no button"), await p.ev(vis), false);
  await p.send("Emulation.setEmulatedMedia", { features: [] });
  if (path === "") {
    await p.ev("document.querySelector('.boot [data-set-mode=simple]').click()"); await p.sleep(100);
    ok(t("simple: nothing moves"), await p.ev(loops), 0);
    ok(t("simple: no button"), await p.ev(vis), false);
  }
  await p.send("Emulation.setScriptExecutionDisabled", { value: true }); await p.go("about:blank"); await p.go(B + path);
  ok(t("no JS: nothing moves"), await p.ev(loops), 0);
  ok(t("no JS: no button"), await p.ev(vis), false);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
