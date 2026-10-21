// Thème clair ou sombre, et courriel protégé contre les robots d'aspiration et l'OCR.
// L'adresse n'est jamais écrite dans la page : elle est décodée seulement au moment d'un clic.
(function () {
  "use strict";

  var root = document.documentElement;
  var KEY = "theme";

  function readTheme() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function saveTheme(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* stockage indisponible : le choix vaut pour la visite */ }
  }

  // Appliqué avant l'affichage (script chargé dans <head>) pour éviter un flash de l'autre thème
  var saved = readTheme();
  if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);

  var systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  function isDark() {
    var forced = root.getAttribute("data-theme");
    return forced ? forced === "dark" : systemDark.matches;
  }

  // Adresse encodée (XOR puis base64) : illisible dans le code source pour un robot
  function decode(encoded) {
    var key = "gs", raw = atob(encoded), out = "";
    for (var i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return out;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.querySelector(".theme-toggle");
    if (toggle) {
      var sync = function () { toggle.setAttribute("aria-pressed", String(isDark())); };
      toggle.hidden = false;
      sync();
      toggle.addEventListener("click", function () {
        var next = isDark() ? "light" : "dark";
        root.setAttribute("data-theme", next);
        saveTheme(next);
        sync();
      });
      systemDark.addEventListener("change", sync);
    }

    document.querySelectorAll("[data-mail]").forEach(function (link) {
      var fallback = link.getAttribute("href");
      link.addEventListener("click", function () {
        link.setAttribute("href", "mailto:" + decode(link.getAttribute("data-mail")));
        // L'adresse ne reste pas dans la page après le clic
        setTimeout(function () { link.setAttribute("href", fallback); }, 0);
      });
    });

    document.querySelectorAll("[data-copy]").forEach(function (button) {
      var status = document.getElementById(button.getAttribute("data-status"));
      button.hidden = false;
      button.addEventListener("click", function () {
        var done = function (ok) {
          if (status) status.textContent = button.getAttribute(ok ? "data-ok" : "data-fail");
        };
        if (!navigator.clipboard) return done(false);
        navigator.clipboard.writeText(decode(button.getAttribute("data-copy"))).then(
          function () { done(true); }, function () { done(false); });
      });
    });
  });
})();
