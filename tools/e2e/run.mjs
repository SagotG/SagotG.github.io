// Lance les contrôles en navigateur : « npm run e2e », ou « npm run e2e -- topbar themes ».
import { spawn } from "node:child_process";
import { createReadStream, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = fileURLToPath(new URL("../../", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

const server = createServer((req, res) => {
  let file = join(root, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    statSync(file);
  } catch {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const wanted = process.argv.slice(2);
const checks = readdirSync(here).filter((f) => f.endsWith(".mjs") && !["cdp.mjs", "run.mjs"].includes(f))
  .map((f) => f.slice(0, -4)).filter((name) => !wanted.length || wanted.includes(name));

let failed = 0;
for (const name of checks) {
  const OUT = mkdtempSync(join(tmpdir(), `e2e-${name}-`));
  let log = "";
  // Un groupe de processus par contrôle : Chrome s'arrête avec lui, même après un plantage.
  const child = spawn(process.execPath, [join(here, name + ".mjs")], { env: { ...process.env, BASE, OUT }, detached: true });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const code = await new Promise((ok) => {
    const timer = setTimeout(() => ok("délai dépassé"), 600_000);
    child.on("exit", (status) => { clearTimeout(timer); ok(status); });
  });
  try { process.kill(-child.pid, "SIGKILL"); } catch { /* déjà terminé */ }
  rmSync(OUT, { recursive: true, force: true, maxRetries: 5 });
  const ok = code === 0 && !log.includes("FAIL");
  if (!ok) failed++;
  console.log(`${ok ? "✔" : "✖"} ${name}${ok ? "" : ` (${code})\n${log.slice(0, 3000)}`}`);
}
server.close();
console.log(failed ? `${failed} contrôle(s) en échec sur ${checks.length}` : `${checks.length} contrôles réussis`);
process.exit(failed || !checks.length ? 1 : 0);
