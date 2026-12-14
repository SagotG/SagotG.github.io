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
    ["courriel", "email"], ["email", "email"], ["simple", "simple"], ["thème", "theme"], ["clear", "clear"], ["   ", "empty"]]) {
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
