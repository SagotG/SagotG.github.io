// Logique pure du terminal, sans DOM : testée par tools/test_commands.mjs.
(function (global) {
  "use strict";

  // Map et non objet : « constructor » ou « __proto__ » ne doivent rien trouver
  var COMMANDS = new Map([
    ["accueil", "home"], ["home", "home"], ["aide", "help"], ["help", "help"], ["ls", "help"],
    ["courriel", "email"], ["email", "email"], ["simple", "simple"], ["theme", "theme"], ["clear", "clear"],
  ]);

  global.parseCommand = function (input, ids) {
    var word = input.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (!word) return { type: "empty" };
    var id = /^[1-9]$/.test(word) ? ids[word - 1] : ids.includes(word) ? word : null;
    if (id) return { type: "section", id: id };
    return { type: COMMANDS.get(word) || "unknown" };
  };

  global.initialMode = function (saved, hash) {
    if (saved === "terminal" || saved === "simple") return saved;
    // Lien direct vers un contenu : pas d'écran de démarrage (le lien d'évitement n'en est pas un)
    return hash.length > 1 && hash !== "#contenu" && hash !== "#content" ? "terminal" : "boot";
  };
})(globalThis);
