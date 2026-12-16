import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const c = await launch(tmp("chrome-game"), { webgl: true }), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const shot = async (p, n) => { const r = await p.send("Page.captureScreenshot"); writeFileSync(tmp(n), Buffer.from(r.result.data, "base64")); };
for (const [path, words] of [["", { play: "Jouer", quit: "Quitter le jeu", hp: "Vie", over: "Partie terminée" }], ["en/", { play: "Play", quit: "Quit the game", hp: "Health", over: "Game over" }]]) {
  const p = await c.page({ startup: true }), t = (n) => (path || "fr/") + " " + n;
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
  await p.go(B + path); await p.ev("sessionStorage.clear(); sessionStorage.setItem('off','1')"); await p.go("about:blank"); await p.go(B + path); await p.sleep(1500);
  const hold = (type, key, code) => p.send("Input.dispatchKeyEvent", { type, key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code, text: type === "keyDown" && key === " " ? " " : undefined });
  // compte les pixels verts (laser) et rouges vifs (chasseurs, tirs)
  const colours = `(() => { const c = document.querySelector('.whales'); const g = document.createElement('canvas'); g.width = 550; g.height = 350; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 550, 350); const d = x.getImageData(0, 0, 550, 350).data; let green = 0, red = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 1] > 200 && d[i] < 200 && d[i + 2] < 215) green++; if (d[i] > 180 && d[i + 2] < 140 && d[i + 1] < 180) red++; } return { green, red }; })()`;
  const tools = "[...document.querySelectorAll('.startup-tools .button')].filter((b) => b.getClientRects().length).map((b) => b.textContent).join('|')";
  ok(t("play button offered"), await p.ev("document.querySelector('.whales-play')?.textContent"), words.play);
  await p.ev("document.querySelector('.whales-play').click()"); await p.sleep(600);
  ok(t("score shown"), await p.ev(`document.querySelector('.game-score')?.textContent.startsWith('${words.hp} 100')`), true);
  ok(t("tools: only freeze and quit"), await p.ev("[...document.querySelectorAll('.startup-tools .button')].filter((b) => b.getClientRects().length).length"), 2);
  ok(t("health bar full"), await p.ev("(() => { const b = document.querySelector('.game-life'); return !!b && b.getClientRects().length > 0 && !!b.getAttribute('aria-label') && b.value === 100; })()"), true);
  await p.sleep(8000);
  ok(t("enemy wave arrived"), (await p.ev(colours)).red > 30, true);
  await shot(p, (path ? "en-" : "") + "game.png");
  await hold("keyDown", "ArrowUp", 38); await hold("keyDown", " ", 32); await p.sleep(900);
  ok(t("green laser fired"), (await p.ev(colours)).green > 10, true);
  await shot(p, (path ? "en-" : "") + "game-fire.png");
  await hold("keyUp", " ", 32); await hold("keyUp", "ArrowUp", 38);
  ok(t("space does not leave the game"), await p.ev("!!document.querySelector('.game-hud')"), true);
  await p.sleep(60000);
  ok(t("an idle whale ends up defeated"), await p.ev(`document.querySelector('.game-news')?.textContent.startsWith('${words.over}')`), true);
  ok(t("health bar empty"), await p.ev("document.querySelector('.game-life').value"), 0);
  await p.key("Enter", 13, "\r"); await p.sleep(600);
  ok(t("Enter restarts"), await p.ev("document.querySelector('.game-news').textContent + '|' + /100/.test(document.querySelector('.game-score').textContent)"), "|true");
  await p.key("Escape", 27); await p.sleep(300);
  ok(t("Escape quits"), await p.ev("!document.querySelector('.game-hud') && document.activeElement.classList.contains('whales-play')"), true);
  ok(t("all tools back"), (await p.ev(tools)).split("|").length, 4);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
