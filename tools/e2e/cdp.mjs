// Pilote minimal de Chrome sans interface (protocole DevTools, aucune dépendance).
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const BASE = process.env.BASE || "http://127.0.0.1:8000/";
const OUT = process.env.OUT || mkdtempSync(join(tmpdir(), "e2e-"));
export const out = (name) => join(OUT, name);

// webgl : rendu logiciel, plus lent, réservé aux contrôles qui lisent un canvas WebGL
export async function launch(dir, { webgl = false } = {}) {
  const proc = spawn(process.env.CHROME || "google-chrome-stable",
    ["--headless=new", "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4", ...(webgl ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--disable-gpu"]), "--remote-debugging-port=0", "--user-data-dir=" + dir, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] });
  process.on("exit", () => proc.kill()); // sinon Chrome survit à un contrôle qui plante
  const port = await new Promise((ok, no) => {
    proc.on("error", no);
    proc.stderr.on("data", (d) => { const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(d); if (m) ok(m[1]); });
  });
  return { proc, async page({ startup = false } = {}) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok) => (ws.onopen = ok));
    let id = 0;
    const wait = new Map(), errors = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id) wait.get(m.id)(m);
      else if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(m.params.entry.text);
      else if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
    };
    const send = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
    for (const domain of ["Page", "Runtime", "Log"]) await send(domain + ".enable");
    if (!startup) await send("Page.addScriptToEvaluateOnNewDocument", { source: "try { sessionStorage.setItem('booted', '1') } catch (e) {}" });
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const ev = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true, userGesture: true })).result.result.value;
    const key = async (k, code, text) => {
      for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: k, code: k, windowsVirtualKeyCode: code, text: type === "keyDown" ? text : undefined });
      await sleep(150);
    };
    return { send, ev, key, sleep, errors,
      async go(url) {
        await send("Page.navigate", { url });
        await sleep(100);
        for (let i = 0; i < 200 && (await ev("document.readyState")) !== "complete"; i++) await sleep(50);
        await sleep(400);
      },
      async type(text) {
        await ev("document.getElementById('cmd').focus()");
        await send("Input.insertText", { text });
        await key("Enter", 13, "\r");
      } };
  } };
}
