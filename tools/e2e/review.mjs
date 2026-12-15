import { launch, BASE, out as tmp } from "./cdp.mjs";
const at = tmp; const c = await launch(at("chrome-review")), p = await c.page(), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
await p.send("Emulation.setFocusEmulationEnabled", { enabled: true });
await p.send("Page.addScriptToEvaluateOnNewDocument", { source: "const mm = window.matchMedia.bind(window); window.matchMedia = q => q === '(pointer: fine)' ? { matches: true } : mm(q);" });
const size = (w, h) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const enter = async (hash = "", mode = "terminal", theme = "dark") => { await p.go(B); await p.ev(`sessionStorage.clear(); sessionStorage.setItem('booted','1'); sessionStorage.setItem('theme','${theme}'); ${mode ? `sessionStorage.setItem('mode','${mode}')` : ""}`); await p.go("about:blank"); await p.go(B + hash); await p.sleep(1700); };
const run = async (x) => { await p.type(x); await p.sleep(500); };
const press = async (k, code, mod = 0, text) => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, key: k, code: k, windowsVirtualKeyCode: code, modifiers: mod, text: type === "keyDown" && !mod ? text : undefined }); await p.sleep(200); };
const vis = (s) => p.ev(`!!document.querySelector('${s}')?.getClientRects().length`);
await size(1280, 720);

await enter(); await run("shutdown"); await press("1", 49, 0, "1"); await p.sleep(200);
await p.ev("document.querySelector('.startup-skip').click()"); await p.sleep(300);
ok("R1 one off screen after Skip", await p.ev("document.querySelectorAll('.startup-power').length"), 1);

await enter("#experience", ""); ok("R2 deep link keeps terminal mode", await p.ev("sessionStorage.getItem('mode')"), "terminal");

await enter(); await p.ev("[...document.querySelectorAll('.command')].find(b => b.textContent === 'tree').click()"); await p.sleep(400);
ok("R3 tree chip keeps focus in the dashboard", await p.ev("document.activeElement.classList.contains('dash-row')"), true);

await enter(); await run("tree"); await p.ev("document.getElementById('cmd').focus()"); await press("l", 76, 2);
ok("R4 Ctrl+L leaves the dashboard", await vis(".dash"), false);

await enter(); await run("tree"); await run("theme");
ok("R5 theme confirmation visible in the dashboard", await p.ev("!!document.querySelector('.log p:not(.visually-hidden)')?.getClientRects().length && !!document.querySelector('.dash').getClientRects().length"), true);

await enter(); await run("shutdown"); await press("1", 49, 1);
ok("R7 Alt+1 does not confirm", await p.ev("!!document.querySelector('dialog.confirm')?.open && !document.querySelector('.startup')"), true);

// A1 : aucun lien atteint au Tab n'est caché sous l'invite collée
for (const [w, h, sec] of [[1280, 720, "experience"], [320, 640, "contact"]]) {
  await size(w, h); await enter(); await run(sec); await p.ev("document.querySelector('main > section.current h2').focus()");
  let hidden = [];
  for (let i = 0; i < 12; i++) { await press("Tab", 9);
    const r = await p.ev("(() => { const e = document.activeElement; if (!e.closest('main > section')) return ''; const a = e.getBoundingClientRect(), t = document.querySelector('.terminal').getBoundingClientRect(); return a.top >= t.top - 1 && a.bottom <= t.bottom + 1 ? e.textContent.trim().slice(0, 40) : ''; })()");
    if (r) hidden.push(r); }
  ok(`A1 ${w}: focus not under the prompt`, hidden.join(" | "), "");
}
await size(1280, 720);
await enter(); await run("experience"); await p.ev("window.scrollTo(0,0)"); await p.sleep(200);
ok("A2 echo below the GS logo", await p.ev("document.querySelector('.echo').getBoundingClientRect().top + parseFloat(getComputedStyle(document.querySelector('.echo')).paddingTop) >= document.querySelector('.banner').getBoundingClientRect().bottom"), true);

await enter(); await p.ev("document.body.style.setProperty('letter-spacing', '0.12em'); document.querySelectorAll('input, .ghost, .cursor').forEach(e => e.style.setProperty('letter-spacing', '0.12em', 'important'))");
await p.ev("document.getElementById('cmd').focus()"); await p.send("Input.insertText", { text: "experience" }); await press("ArrowLeft", 37); await press("ArrowLeft", 37); await press("ArrowLeft", 37);
ok("A3 cursor follows letter spacing", await p.ev("(() => { const i = document.getElementById('cmd'), k = document.querySelector('.cursor').getBoundingClientRect(); const m = document.createElement('span'); m.style.cssText = 'position:absolute;white-space:pre;font:' + getComputedStyle(i).font + ';letter-spacing:' + getComputedStyle(i).letterSpacing; m.textContent = i.value.slice(0, i.selectionEnd); document.body.appendChild(m); const x = i.getBoundingClientRect().left + m.getBoundingClientRect().width; m.remove(); return Math.abs(k.left - x) < 3; })()"), true);
await size(320, 640); await enter(); await run("tree -a");
ok("A3 names not truncated at 320", await p.ev("[...document.querySelectorAll('.dash-name')].every(n => n.scrollWidth <= n.clientWidth + 1 && n.getBoundingClientRect().right <= n.closest('.dash-row').getBoundingClientRect().right + 1)"), true);
ok("A7 dashboard rows 24px", await p.ev("[...document.querySelectorAll('.dash-row')].every(r => r.getBoundingClientRect().height >= 24)"), true);
ok("A7 footer links 24px", await p.ev("[...document.querySelectorAll('.footer-links a')].every(r => r.getBoundingClientRect().height >= 24)"), true);
ok("320 no overflow", await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);

await size(1280, 720);
await enter("", "terminal", "light"); await run("tree");
const hover = async (sel) => { const r = JSON.parse(await p.ev(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return JSON.stringify([r.left + 5, r.top + r.height / 2]); })()`)); await p.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r[0], y: r[1] }); await p.sleep(150); };
await hover(".dash-row:nth-of-type(3)");
ok("A4 hovered row text", await p.ev("getComputedStyle(document.querySelector('.dash-row:hover .dash-perms')).color"), "rgb(55, 53, 47)");
await p.ev("document.querySelector('.menu-button').focus(); document.querySelector('.menu-button').click()"); await p.sleep(200);
await hover(".site-nav a[href=\"#contact\"]");
ok("A4 hovered tab number", await p.ev("getComputedStyle(document.querySelector('.site-nav a:hover'), '::before').color"), "rgb(55, 53, 47)");
ok("A4 current row keeps its contrast", await p.ev("getComputedStyle(document.querySelector('.dash-row[aria-current] .dash-perms')).color"), "rgb(255, 255, 255)");

await enter(); await run("shutdown"); await press("1", 49, 0, "1"); await p.sleep(200);
ok("A9 shutdown has a heading and main", await p.ev("!!document.querySelector('.startup[role=main] h1')"), true);
await press("Escape", 27); await p.sleep(200);
ok("A9 off: heading", await p.ev("document.querySelector('.startup[role=main] h1')?.textContent"), "Système éteint");
ok("A9 off: title", await p.ev("document.title.startsWith('Système éteint')"), true);
ok("no console errors", p.errors.join(" | "), "");
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
