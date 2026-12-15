import { launch, BASE, out as tmp } from "./cdp.mjs";
import { writeFileSync } from "node:fs";
const at = tmp; const c = await launch(at("chrome-chips")), B = BASE;
let fail = 0; const ok = (name, got, want) => { if (got !== want) { fail++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } };
const list = "document.querySelector('.commands')";
const shown = `!!${list}?.getClientRects().length`;
for (const [path, names] of [["", "profil competences experience formation langues interets contact accueil aide tree courriel linkedin simple clear reset theme lang shutdown"], ["en/", "summary skills experience education languages interests contact home help tree email linkedin simple clear reset theme lang shutdown"]]) {
  const p = await c.page(), t = (n) => (path || "fr/") + " " + n;
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
  await p.go(B + path); await p.ev("sessionStorage.clear(); sessionStorage.setItem('mode','terminal')"); await p.go("about:blank"); await p.go(B + path); await p.sleep(2600);
  ok(t("list shown when empty"), await p.ev(shown), true);
  ok(t("every command listed"), await p.ev(`[...(${list}?.querySelectorAll('button') ?? [])].map(b => b.textContent).join(' ')`), names);
  ok(t("named group"), await p.ev(`${list}?.getAttribute('role') + '|' + !!${list}?.getAttribute('aria-label')`), "group|true");
  await p.ev("document.getElementById('cmd').focus()"); await p.send("Input.insertText", { text: "a" }); await p.sleep(100);
  ok(t("hidden while typing"), await p.ev(shown), false);
  await p.ev("document.getElementById('cmd').value = ''; document.getElementById('cmd').dispatchEvent(new Event('input'))"); await p.sleep(100);
  ok(t("back when erased"), await p.ev(shown), true);
  if (!path) { await p.ev("document.getAnimations().filter(a => a.effect.getComputedTiming().endTime !== Infinity).forEach(a => a.finish())"); const r = await p.send("Page.captureScreenshot"); writeFileSync(at("chips.png"), Buffer.from(r.result.data, "base64")); }
  await p.ev(`[...${list}.querySelectorAll('button')].find(b => b.textContent === '${path ? "skills" : "competences"}')?.click()`); await p.sleep(500);
  ok(t("click runs the command"), await p.ev("document.querySelector('.path').textContent"), "~/" + (path ? "skills" : "competences"));
  const actions = "document.querySelector('.hero .actions').getClientRects().length > 0";
  ok(t("terminal: no contact buttons in the hero"), await p.ev(actions), false);
  // pas de requête externe : on remplace l'adresse du profil par une ancre témoin
  await p.ev("document.querySelector('a[href*=\\'linkedin.com\\']').setAttribute('href', '#linkedin.com-temoin')");
  await p.type("linkedin"); await p.sleep(300);
  ok(t("linkedin command opens the profile"), await p.ev("location.hash"), "#linkedin.com-temoin");
  await p.ev("document.querySelector('[data-set-mode=simple]').click()"); await p.sleep(200);
  ok(t("simple: contact buttons kept"), await p.ev(actions), true);
  await p.ev("document.querySelector('[data-set-mode=terminal]').click()"); await p.sleep(200);
  await p.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false }); await p.sleep(200);
  ok(t("320 no overflow"), await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  ok(t("prompt stays small on a phone"), await p.ev("document.querySelector('.terminal').getBoundingClientRect().height < 200"), true);
  ok(t("no console errors"), p.errors.join(" | "), "");
}
console.log(fail ? fail + " failure(s)" : "ALL OK"); c.proc.kill(); process.exit(fail ? 1 : 0);
