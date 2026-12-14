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

  // Mode de l'accueil (démarrage, terminal, simple), gardé pour la session seulement
  var isHome = root.getAttribute("data-page") === "home";
  function readMode() {
    try { return sessionStorage.getItem("mode"); } catch (e) { return null; }
  }
  if (isHome) root.setAttribute("data-mode", initialMode(readMode(), location.hash));

  // Adresse encodée (XOR puis base64) : illisible dans le code source pour un robot
  function decode(encoded) {
    var key = "gs", raw = atob(encoded), out = "";
    for (var i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return out;
  }

  function setupTerminal() {
    var sections = Array.from(document.querySelectorAll("main > section"));
    var ids = sections.map(function (s) { return s.id; });
    var terminal = document.querySelector(".terminal");
    var log = terminal.querySelector(".log");
    var input = document.getElementById("cmd");
    var baseTitle = document.title;
    var history = [], cursor = 0, fromCommand = false;

    function inTerminal() { return root.getAttribute("data-mode") === "terminal"; }
    function focusOn(el) {
      el.tabIndex = -1; // posé ici et non dans le HTML, que tools/build_pages.py relit
      el.focus({ preventScroll: true });
    }
    function say(text) {
      var line = document.createElement("p");
      line.textContent = text;
      log.appendChild(line);
      // Journal court : pas de zone défilante à rendre accessible
      while (log.childElementCount > 6) log.firstElementChild.remove();
    }
    function message(name, value) { return log.getAttribute("data-" + name).replace("{0}", function () { return value; }); }

    // La catégorie affichée est le fragment d'URL ; un fragment inconnu (lien d'évitement) ne change rien
    function showFromHash(moveFocus) {
      var named = location.hash.length > 1;
      var target = named ? document.getElementById(location.hash.slice(1)) : null;
      var section = target && target.closest("main > section");
      if (named && !section) return;
      sections.forEach(function (s) { s.classList.toggle("current", s === section); });
      document.title = baseTitle;
      if (!inTerminal()) return;
      if (section) {
        document.title = section.querySelector("h2").textContent + " | " + baseTitle;
        // Section entière : on cadre sur l'invite, pour qu'elle reste visible au-dessus
        (target === section ? terminal : target).scrollIntoView();
      }
      if (moveFocus) focusOn(section ? section.querySelector("h2") : document.querySelector("h1"));
    }

    function go(hash) {
      if (location.hash === hash || (!hash && !location.hash)) return showFromHash(false);
      fromCommand = true;
      location.hash = hash;
    }

    function setMode(mode) {
      root.setAttribute("data-mode", mode);
      try { sessionStorage.setItem("mode", mode); } catch (e) { /* stockage indisponible : le choix vaut pour la page */ }
      showFromHash(false);
      // Pas de focus automatique sur la saisie au tactile : il ouvrirait le clavier
      if (mode === "terminal" && window.matchMedia("(pointer: fine)").matches) return input.focus();
      // En mode simple avec une section choisie, le titre principal est hors écran : focus sur le titre de section
      var target = mode === "simple" && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      var heading = target && target.querySelector("h2, h3");
      if (heading) heading.scrollIntoView({ block: "nearest" });
      focusOn(heading || document.querySelector("h1"));
    }

    function run(text) {
      var command = parseCommand(text, ids);
      if (command.type === "empty") return;
      history.push(text);
      cursor = history.length;
      if (command.type === "clear") return log.replaceChildren();
      say("> " + text);
      if (command.type === "section") {
        go("#" + command.id);
        say(message("shown", document.getElementById(command.id).querySelector("h2").textContent));
      } else if (command.type === "home") {
        go("");
        say(message("home"));
      } else if (command.type === "help") say(message("help"));
      else if (command.type === "email") location.href = "mailto:" + decode(document.querySelector("[data-mail]").getAttribute("data-mail"));
      else if (command.type === "simple") setMode("simple");
      else if (command.type === "theme") document.querySelector(".theme-toggle").click();
      else say(message("unknown", text));
    }

    terminal.querySelector(".prompt").addEventListener("submit", function (event) {
      event.preventDefault();
      var text = input.value;
      input.value = "";
      run(text);
    });
    input.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      cursor = Math.max(0, Math.min(history.length, cursor + (event.key === "ArrowUp" ? -1 : 1)));
      input.value = history[cursor] || "";
    });
    document.querySelectorAll("[data-set-mode]").forEach(function (button) {
      button.addEventListener("click", function () { setMode(button.getAttribute("data-set-mode")); });
    });
    window.addEventListener("hashchange", function () {
      showFromHash(!fromCommand);
      // La navigation vers un fragment retire le focus de la saisie : on le rend après une commande
      if (fromCommand && inTerminal()) input.focus({ preventScroll: true });
      fromCommand = false;
    });
    showFromHash(false);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (isHome) setupTerminal();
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
