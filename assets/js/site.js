// Palette Pip-Boy ou Night City, et courriel protégé contre les robots d'aspiration et l'OCR.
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

  // Appliqué avant l'affichage (script chargé dans <head>) pour éviter un flash de l'autre palette.
  // Pip-Boy par défaut : toute autre valeur enregistrée est ignorée.
  if (readTheme() === "night") root.setAttribute("data-theme", "night");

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
      var sync = function () { toggle.setAttribute("aria-pressed", String(root.getAttribute("data-theme") === "night")); };
      toggle.hidden = false;
      sync();
      toggle.addEventListener("click", function () {
        var night = root.getAttribute("data-theme") !== "night";
        if (night) root.setAttribute("data-theme", "night");
        else root.removeAttribute("data-theme");
        saveTheme(night ? "night" : "pipboy");
        sync();
      });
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
