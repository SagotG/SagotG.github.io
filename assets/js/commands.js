// Logique pure du terminal, sans DOM : testée par tools/test_commands.mjs.
(function (global) {
  "use strict";

  // Map et non objet : « constructor » ou « __proto__ » ne doivent rien trouver
  var COMMANDS = new Map([
    ["accueil", "home"], ["home", "home"], ["aide", "help"], ["help", "help"], ["ls", "help"], ["man", "help"],
    ["courriel", "email"], ["email", "email"], ["linkedin", "linkedin"], ["simple", "simple"], ["clear", "clear"],
    ["fastfetch", "home"], ["shutdown", "shutdown"], ["poweroff", "shutdown"], ["reset", "home"],
  ]);

  // Commandes à argument facultatif : sans argument, on bascule
  var OPTIONS = {
    theme: new Map([["clair", "light"], ["light", "light"], ["sombre", "dark"], ["dark", "dark"]]),
    lang: new Map([["fr", "fr"], ["francais", "fr"], ["french", "fr"], ["en", "en"], ["anglais", "en"], ["english", "en"]]),
  };

  global.parseCommand = function (input, ids) {
    var word = input.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (!word) return { type: "empty" };
    // Comme dans un shell : « cd section », « cat section », « cd » seul pour revenir à l'accueil
    var shell = /^(cd|cat)(?:\s+(.*))?$/.exec(word);
    if (shell) {
      if (shell[1] === "cd" && (!shell[2] || shell[2] === "~" || shell[2] === "..")) return { type: "home" };
      word = shell[2] || "";
    }
    var tree = !shell && /^tree(\s+(?:-a|all|tout))?$/.exec(word);
    if (tree) return { type: "tree", all: !!tree[1] };
    var option = !shell && /^(theme|lang|langue)(?:\s+(.*))?$/.exec(word);
    if (option) {
      var type = option[1] === "theme" ? "theme" : "lang";
      var value = option[2] ? OPTIONS[type].get(option[2]) : null;
      return value === undefined ? { type: "unknown" } : { type: type, value: value };
    }
    var id = /^[1-9]$/.test(word) ? ids[word - 1] : ids.includes(word) ? word : null;
    if (id) return { type: "section", id: id };
    return { type: (!shell && COMMANDS.get(word)) || "unknown" };
  };

  // Suggestion en gris à la fish : le premier mot, par ordre de priorité, qui prolonge la saisie
  global.suggest = function (input, words) {
    var parts = /^((?:(?:cd|cat)\s+)?)(.*)$/i.exec(input);
    var typed = parts[2].toLowerCase();
    if (!typed || /^(cd|cat)$/.test(typed)) return null;
    var found = words.find(function (w) { return w.length > typed.length && w.toLowerCase().startsWith(typed); });
    return found ? input + found.slice(typed.length) : null;
  };

  global.initialMode = function (saved, hash) {
    if (saved === "terminal" || saved === "simple") return saved;
    // Lien direct vers un contenu : pas d'écran de démarrage (le lien d'évitement n'en est pas un)
    return hash.length > 1 && hash !== "#contenu" && hash !== "#content" ? "terminal" : "boot";
  };
})(globalThis);
