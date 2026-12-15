import { launch, BASE, out as tmp } from "./cdp.mjs";
import { rmSync } from "node:fs";
const dir = new URL("./chrome-clear", import.meta.url).pathname; rmSync(dir, { recursive: true, force: true });
const B = BASE, c = await launch(dir);
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const state = `JSON.stringify({
  screen: document.querySelectorAll('.history > *, .log p:not(.visually-hidden), main > section.current, main > .echo').length,
  greeting: !!document.querySelector('.headline').offsetParent,
  path: document.querySelector('.path').textContent,
  value: document.getElementById('cmd').value,
  failed: document.querySelector('.prompt').classList.contains('failed'),
  focus: document.activeElement.id })`;
const btn = (a) => `document.querySelector('[data-run="${a}"]')`;
for (const path of ["", "en/"]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  const read = async () => JSON.parse(await p.ev(state));
  const typing = async (x) => { await p.ev("document.getElementById('cmd').focus()"); await p.send("Input.insertText", { text: x }); };
  const ctrl = async (k, code) => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, key: k, code: "Key" + k.toUpperCase(), windowsVirtualKeyCode: code, modifiers: 2 }); await p.sleep(200); };
  const dirty = async () => { await p.type("experience"); await p.sleep(300); await p.type("zzz"); await p.sleep(100); };
  await p.go(B + path); await p.ev("sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path);
  for (const a of ["clear", "reset"]) {
    await p.ev("document.querySelector('.settings-panel[hidden]') && document.querySelector('.settings-button').click()"); ok(t(a + " button visible"), await p.ev(`!!${btn(a)}?.offsetParent`), true);
    ok(t(a + " in header"), await p.ev(`!!${btn(a)}?.closest('.header-tools')`), true);
  }

  await dirty(); await p.ev(btn("clear") + "?.click()"); await p.sleep(200);
  let s = await read();
  ok(t("clear: screen"), s.screen, 0); ok(t("clear: no greeting"), s.greeting, false); ok(t("clear: keeps path"), s.path, "~/experience");
  ok(t("clear: arrow reset"), s.failed, false); ok(t("clear: focus input"), s.focus, "cmd");

  await dirty(); await p.ev(btn("reset") + "?.click()"); await p.sleep(300);
  s = await read();
  ok(t("reset: screen"), s.screen, 0); ok(t("reset: greeting"), s.greeting, true); ok(t("reset: path"), s.path, "~");
  ok(t("reset: arrow"), s.failed, false); ok(t("reset: at top"), await p.ev("scrollY"), 0);

  await dirty(); await typing("half"); await ctrl("l", 76);
  s = await read();
  ok(t("Ctrl+L: screen"), s.screen, 0); ok(t("Ctrl+L: keeps typed text"), s.value, "half");

  await ctrl("c", 67);
  s = await read();
  ok(t("Ctrl+C: line dropped"), s.value, ""); ok(t("Ctrl+C: kept on screen"), await p.ev("document.querySelector('.log').textContent.includes('half^C')"), true);
  await typing("keep"); await p.ev("document.getElementById('cmd').select()"); await ctrl("c", 67);
  ok(t("Ctrl+C with selection stays a copy"), (await read()).value, "keep");

  await p.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false }); await p.sleep(150);
  ok(t("320 no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
