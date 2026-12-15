import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/commands.js";

const ids = ["profil", "competences", "experience", "formation", "langues", "interets", "contact"];
const run = (s) => parseCommand(s, ids);

test("sections par nom ou numéro, sans tenir compte de la casse et des accents", () => {
  assert.deepEqual(run("  Compétences "), { type: "section", id: "competences" });
  assert.deepEqual(run("INTÉRÊTS"), { type: "section", id: "interets" });
  assert.deepEqual(run("1"), { type: "section", id: "profil" });
  assert.deepEqual(run("7"), { type: "section", id: "contact" });
});

test("commandes FR et EN", () => {
  for (const [input, type] of [["accueil", "home"], ["home", "home"], ["aide", "help"], ["help", "help"], ["ls", "help"],
    ["courriel", "email"], ["email", "email"], ["simple", "simple"], ["clear", "clear"], ["   ", "empty"]]) {
    assert.equal(run(input).type, type, input);
  }
});

test("saisies inconnues", () => {
  for (const input of ["0", "8", "01", "sudo", "<img>", "constructor", "__proto__"]) {
    assert.equal(run(input).type, "unknown", input);
  }
});

test("mode initial", () => {
  assert.equal(initialMode("simple", ""), "simple");
  assert.equal(initialMode("terminal", "#contact"), "terminal");
  assert.equal(initialMode(null, ""), "boot");
  assert.equal(initialMode("n'importe", ""), "boot");
  assert.equal(initialMode(null, "#experience"), "terminal");
  assert.equal(initialMode(null, "#contenu"), "boot");
  assert.equal(initialMode(null, "#content"), "boot");
});

test("cd et cat comme dans un shell", () => {
  assert.deepEqual(run("cd experience"), { type: "section", id: "experience" });
  assert.deepEqual(run("cat  Compétences"), { type: "section", id: "competences" });
  for (const input of ["cd", "cd ~", "cd ..", "fastfetch", "reset"]) assert.equal(run(input).type, "home", input);
  for (const input of ["cd sudo", "cat", "cd aide"]) assert.equal(run(input).type, "unknown", input);
});

test("suggestion à la fish : premier mot qui commence par la saisie", () => {
  const words = ["contact", ...ids, "aide"];
  assert.equal(suggest("exp", words), "experience");
  assert.equal(suggest("Exp", words), "Experience");
  assert.equal(suggest("co", words), "contact");
  assert.equal(suggest("cd form", words), "cd formation");
  for (const input of ["", "zzz", "experience", "cd ", "cd"]) assert.equal(suggest(input, words), null, input);
});

test("thème et langue", () => {
  const ids = ["profil", "langues"];
  for (const [input, want] of [["theme", { type: "theme", value: null }], ["Thème clair", { type: "theme", value: "light" }],
    ["theme dark", { type: "theme", value: "dark" }], ["lang", { type: "lang", value: null }], ["lang en", { type: "lang", value: "en" }],
    ["langue français", { type: "lang", value: "fr" }], ["theme rose", { type: "unknown" }], ["lang de", { type: "unknown" }],
    ["cd theme", { type: "unknown" }], ["langues", { type: "section", id: "langues" }]]) {
    assert.deepEqual(parseCommand(input, ids), want, input);
  }
});

test("linkedin est une commande", () => assert.deepEqual(parseCommand("LinkedIn", []), { type: "linkedin" }));

test("tree et son option « tout »", () => {
  for (const [input, all] of [["tree", false], ["Tree -a", true], ["tree all", true], ["tree tout", true]]) {
    assert.deepEqual(parseCommand(input, []), { type: "tree", all }, input);
  }
  assert.deepEqual(parseCommand("tree xyz", []), { type: "unknown" });
});

test("shutdown", () => {
  for (const input of ["shutdown", "Shutdown", "poweroff"]) assert.deepEqual(parseCommand(input, []), { type: "shutdown" }, input);
});

test("man ouvre le manuel", () => {
  for (const input of ["man", "aide", "help"]) assert.deepEqual(parseCommand(input, []), { type: "help" }, input);
});
