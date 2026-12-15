// Terminal de l'accueil et courriel protégé contre les robots d'aspiration et l'OCR.
// L'adresse n'est jamais écrite dans la page : elle est décodée seulement au moment d'un clic.
(function () {
  "use strict";

  var root = document.documentElement;

  // Mode de l'accueil (démarrage, terminal, simple), gardé pour la session seulement
  var isHome = root.getAttribute("data-page") === "home";
  function readMode() {
    try { return sessionStorage.getItem("mode"); } catch (e) { return null; }
  }
  if (isHome) {
    var mode = initialMode(readMode(), location.hash);
    root.setAttribute("data-mode", mode);
    // Arrivée par un lien direct : sans cela le démarrage revient au rechargement
    if (mode === "terminal") {
      try { sessionStorage.setItem("mode", mode); } catch (e) { /* le choix vaut pour la page */ }
    }
  }

  // Faux démarrage d'un système, à la première arrivée de la session seulement. Posé dès l'en-tête
  // pour que la page ne s'affiche pas avant lui
  if (root.getAttribute("data-mode") === "boot" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var booted = false;
    try { booted = !!sessionStorage.getItem("booted"); sessionStorage.setItem("booted", "1"); } catch (e) { /* rejoué à chaque fois */ }
    if (!booted) root.setAttribute("data-startup", "");
  }
  // Système éteint (commande shutdown) : il le reste au rechargement, jusqu'au bouton « Démarrer »
  var off = false;
  if (isHome) {
    try { off = sessionStorage.getItem("off") === "1"; } catch (e) { /* pas de mémoire : allumé */ }
    if (off) root.setAttribute("data-startup", "");
    // « Précédent » peut rendre une page gardée en mémoire, allumée, après un arrêt fait ailleurs
    window.addEventListener("pageshow", function (event) {
      try {
        if (event.persisted && sessionStorage.getItem("off") === "1") location.reload();
      } catch (e) { /* pas de mémoire : rien à rétablir */ }
    });
  }

  // Thème clair ou sombre (par défaut), gardé pour la session
  function setTheme(theme) {
    if (theme === "light") root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#FFFFFF" : "#181818");
    var toggle = document.querySelector(".theme-toggle");
    if (toggle) toggle.setAttribute("aria-pressed", String(theme === "light"));
    try { sessionStorage.setItem("theme", theme); } catch (e) { /* le choix vaut pour la page */ }
  }
  function readTheme() {
    try { return sessionStorage.getItem("theme") === "light" ? "light" : "dark"; } catch (e) { return "dark"; }
  }
  setTheme(readTheme());

  // Adresse encodée (XOR puis base64) : illisible dans le code source pour un robot
  function decode(encoded) {
    var key = "gs", raw = atob(encoded), out = "";
    for (var i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return out;
  }

  function element(tag, className, text) {
    var el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  function setupTerminal() {
    var main = document.querySelector("main");
    var sections = Array.from(document.querySelectorAll("main > section"));
    var ids = sections.map(function (s) { return s.id; });
    var past = document.querySelector(".history");
    var log = document.querySelector(".log");
    var terminal = document.querySelector(".terminal");
    var prompt = terminal.querySelector(".prompt");
    var path = prompt.querySelector(".path");
    var ghost = prompt.querySelector(".ghost");
    var input = document.getElementById("cmd");
    var words = log.getAttribute("data-words").split(" ");
    var baseTitle = document.title;
    var current = null, echo = null, line = null;
    var history = [], cursor = 0, draft = "", fromCommand = false;

    // Tableau de bord « tree », à la btop : la liste façon « ls -la » à gauche, les sections réelles à droite
    var dash = element("div", "dash", "");
    var list = element("div", "dash-list", "");
    var allButton = element("button", "dash-button dash-all", log.getAttribute("data-all"));
    var quitButton = element("button", "dash-button", log.getAttribute("data-quit"));
    var keys = element("p", "dash-keys", log.getAttribute("data-keys"));
    var bar = element("div", "dash-bar", "");
    var rows = [], selected = null;
    function size(node) {
      // les dessins ne comptent pas dans la « taille » affichée par le tableau de bord
      var n = node.textContent.replace(/\s+/g, " ").length;
      node.querySelectorAll(".logos, .company").forEach(function (art) { n -= art.textContent.replace(/\s+/g, " ").length; });
      return n < 1000 ? String(n) : (n / 1000).toFixed(1) + "K";
    }
    function addRow(node, section, branch, dir) {
      var button = element("button", "dash-row", "");
      button.type = "button";
      [["perms", dir ? "drwxr-xr-x" : "-rw-r--r--"], ["owner", "sagot"], ["size", size(node)], ["branch", branch]].forEach(function (cell) {
        var span = element("span", "dash-" + cell[0], cell[1]);
        span.setAttribute("aria-hidden", "true");
        button.appendChild(span);
      });
      button.append(element("span", "dash-name", node.id + (dir ? "/" : "")),
        element("span", "visually-hidden", " : " + node.querySelector("h2, h3").textContent));
      var row = { button: button, node: node, section: section };
      button.addEventListener("click", function () { select(row); });
      rows.push(row);
      list.appendChild(button);
    }
    function buildDash() {
      list.appendChild(element("p", "dash-total", "total " + sections.length));
      sections.forEach(function (s, i) {
        var last = i === sections.length - 1;
        addRow(s, s, last ? "└── " : "├── ", true);
        var jobs = s.querySelectorAll("article[id]");
        jobs.forEach(function (job, j) {
          addRow(job, s, (last ? "    " : "│   ") + (j === jobs.length - 1 ? "└── " : "├── "), false);
        });
      });
      allButton.type = quitButton.type = "button";
      allButton.setAttribute("aria-pressed", "false");
      allButton.addEventListener("click", function () { showAll(!main.classList.contains("dash-everything")); });
      quitButton.addEventListener("click", quitDash);
      bar.append(allButton, quitButton);
      dash.append(element("p", "dash-title", "tree"), list, bar, keys);
      dash.hidden = true;
      main.insertBefore(dash, sections[0]);
    }
    function select(row) {
      selected = row;
      sections.forEach(function (s) { s.classList.toggle("current", s === row.section); });
      rows.forEach(function (r) {
        if (r === row) r.button.setAttribute("aria-current", "true");
        else r.button.removeAttribute("aria-current");
      });
      if (row.node !== row.section || main.classList.contains("dash-everything")) row.node.scrollIntoView({ block: "nearest" });
    }
    function showAll(on) {
      main.classList.toggle("dash-everything", on);
      allButton.setAttribute("aria-pressed", String(on));
      if (selected) select(selected);
    }
    function openDash(all) {
      flush();
      // l'adresse ne désigne plus une section : un onglet de l'en-tête sortira du tableau de bord
      window.history.replaceState(null, "", location.pathname + location.search);
      main.classList.remove("cleared");
      main.classList.add("in-dash");
      dash.hidden = false;
      showAll(all);
      select(rows[0]);
      path.textContent = "~";
      markNav();
      window.scrollTo(0, 0);
      rows[0].button.focus({ preventScroll: true });
    }
    function closeDash() {
      if (!main.classList.contains("in-dash")) return;
      showAll(false);
      main.classList.remove("in-dash");
      dash.hidden = true;
      selected = null;
      sections.forEach(function (s) { s.classList.remove("current"); });
    }
    function quitDash() {
      closeDash();
      window.scrollTo(0, 0);
      input.focus({ preventScroll: true });
    }
    // Lettres et flèches : seulement quand le focus est dans le tableau (WCAG 2.1.4)
    dash.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      var move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (move) {
        var next = rows[(rows.indexOf(selected) + move + rows.length) % rows.length];
        select(next);
        next.button.focus({ preventScroll: true });
        next.button.scrollIntoView({ block: "nearest" });
      } else if (event.key === "t") showAll(!main.classList.contains("dash-everything"));
      else if (event.key === "q" || event.key === "Escape") quitDash();
      else return;
      event.preventDefault();
    });

    // Une commande lancée par un bouton (liste, en-tête, manuel) plutôt que tapée
    function launch(text) {
      input.value = "";
      refresh();
      run(text);
      // Le tableau de bord et le manuel gardent le focus qu'ils viennent de prendre
      if (main.classList.contains("in-dash") || document.querySelector("dialog[open]")) return;
      // Au tactile, ne pas ouvrir le clavier : le focus reste sur la page
      if (finePointer()) input.focus({ preventScroll: true });
      else fromCommand = false;
    }

    // « aide » : un manuel à la « man », dans un écran modal. Flèches pour choisir une commande ou
    // une option, Entrée pour la lancer, q ou Échap pour quitter
    function openMan() {
      var about = {
        home: say2("revenir à l’accueil", "go back home"),
        help: say2("ouvrir ce manuel (ou « man »)", "open this manual (or “man”)"),
        tree: say2("tableau de bord des catégories ; -a affiche tout", "category dashboard; -a shows everything"),
        email: say2("écrire un courriel", "write an email"),
        linkedin: say2("ouvrir le profil LinkedIn", "open the LinkedIn profile"),
        simple: say2("passer à la version accessible", "switch to the accessible version"),
        clear: say2("effacer l’écran", "clear the screen"),
        reset: say2("revenir à un écran propre", "start over with a clean screen"),
        theme: say2("changer de thème", "change the theme"),
        lang: say2("changer de langue", "change the language"),
        shutdown: say2("éteindre le système", "shut down the system")
      };
      var alias = { accueil: "home", aide: "help", courriel: "email" };
      var options = { tree: ["-a"], theme: say2("clair sombre", "light dark").split(" "), lang: ["fr", "en"] };
      var dialog = element("dialog", "man", "");
      var title = element("h2", "man-title", say2("SAGOT(1) — Manuel", "SAGOT(1) — Manual"));
      var rows = [];
      title.id = "man-title";
      dialog.setAttribute("aria-labelledby", "man-title");
      dialog.appendChild(title);
      function section(heading) { dialog.appendChild(element("h3", "", heading)); }
      function button(text, className) {
        var b = element("button", className, text);
        b.type = "button";
        return b;
      }
      function list(names, describe) {
        var ul = element("ul", "man-list", "");
        names.forEach(function (name) {
          var call = element("span", "man-call", "");
          var buttons = [button(name, "man-command")].concat((options[name] || []).map(function (o) { return button(o, "man-option"); }));
          buttons.forEach(function (b, i) {
            var text = i ? name + " " + b.textContent : name;
            b.setAttribute("data-man", text);
            b.setAttribute("aria-describedby", "man-" + name);
            if (i) b.setAttribute("aria-label", text);
            b.addEventListener("click", function () { dialog.close(); dialog.remove(); launch(text); });
            call.appendChild(b);
          });
          var description = element("span", "man-desc", describe(name));
          description.id = "man-" + name;
          var li = element("li", "", "");
          li.append(call, description);
          ul.appendChild(li);
          rows.push(buttons);
        });
        dialog.appendChild(ul);
      }
      section(say2("NOM", "NAME"));
      dialog.appendChild(element("p", "", say2("sagot — le portfolio de Guillaume Sagot, au terminal", "sagot — Guillaume Sagot’s portfolio, in a terminal")));
      section("SYNOPSIS");
      dialog.appendChild(element("p", "", say2(
        "commande [option] — aussi : 1 à 7, cd, cat. Ctrl+L : effacer ; Ctrl+C : abandonner la ligne ; flèche droite : accepter la suggestion ; flèches haut et bas : historique.",
        "command [option] — also: 1 to 7, cd, cat. Ctrl+L: clear; Ctrl+C: drop the line; right arrow: accept the suggestion; up and down arrows: history.")));
      section(say2("CATÉGORIES", "CATEGORIES"));
      list(ids, function (id) { return document.getElementById(id).querySelector("h2").textContent.replace("#", "").trim(); });
      section(say2("COMMANDES", "COMMANDS"));
      list(words, function (word) { return about[alias[word] || word]; });
      var quit = button(say2("q : quitter", "q: quit"), "dash-button man-quit");
      var status = element("div", "man-status", "");
      status.append(quit, element("span", "", say2("↑↓ choisir · ←→ option · Entrée lancer", "↑↓ choose · ←→ option · Enter run")));
      dialog.appendChild(status);
      document.body.appendChild(dialog);
      quit.addEventListener("click", function () { dialog.close(); });
      dialog.addEventListener("close", function () { dialog.remove(); });
      // Lettres et flèches : dans le manuel seulement (WCAG 2.1.4)
      dialog.addEventListener("keydown", function (event) {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        var row = rows.findIndex(function (r) { return r.indexOf(document.activeElement) !== -1; });
        var down = { ArrowDown: 1, ArrowUp: -1 }[event.key], side = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (event.key === "q") dialog.close();
        else if (down) rows[(row + down + rows.length) % rows.length][0].focus();
        else if (side && row !== -1) {
          var next = rows[row][rows[row].indexOf(document.activeElement) + side];
          if (next) next.focus();
        } else return;
        event.preventDefault();
      });
      dialog.showModal();
      rows[0][0].focus();
    }

    // Un span par suite de cases de même couleur ; des classes, car une copie d'attribut style tomberait sous la CSP
    function drawing(logo) {
      var pre = element("pre", "", "");
      logo.art.forEach(function (line, row) {
        var cells = Array.from(line), start = 0;
        for (var i = 1; i <= cells.length; i++) {
          if (i < cells.length && logo.fg[row][i] === logo.fg[row][start] && logo.bg[row][i] === logo.bg[row][start]) continue;
          var run = element("span", "", cells.slice(start, i).join(""));
          var ink = logo.colors[logo.fg[row][start]], paper = logo.colors[logo.bg[row][start]];
          run.className = (ink ? "c-" + ink.slice(1) : "") + (paper ? " b-" + paper.slice(1) : "");
          pre.appendChild(run);
          start = i;
        }
        pre.append("\n");
      });
      return pre;
    }

    // Logo ASCII de l'entreprise, en haut à gauche du poste
    document.querySelectorAll("article[data-company]").forEach(function (job) {
      var box = element("div", "company", "");
      box.setAttribute("aria-hidden", "true");
      box.appendChild(drawing(LOGOS[job.getAttribute("data-company")]));
      job.prepend(box);
    });

    // Logos ASCII des technologies citées par chaque poste (affichés sur grand écran, voir le CSS)
    document.querySelectorAll("article[data-logos]").forEach(function (job) {
      var box = element("div", "logos", "");
      box.setAttribute("aria-hidden", "true");
      job.getAttribute("data-logos").split(" ").forEach(function (key) {
        var figure = element("div", "logo", "");
        figure.append(drawing(LOGOS[key]), element("span", "", LOGOS[key].name));
        box.appendChild(figure);
      });
      job.prepend(box);
    });

    // Écran de choix : la langue, puis la version. Chiffres et flèches seulement quand un choix a le
    // focus : pas de raccourci d'une touche sur toute la page (WCAG 2.1.4)
    function setupWizard() {
      var steps = Array.from(document.querySelectorAll(".setup-step"));
      function show(step, focus) {
        steps.forEach(function (s) {
          s.hidden = s.getAttribute("data-step") !== step;
          // après un choix, l'étape suivante apparaît tout de suite : sans l'animation d'arrivée
          if (focus) s.classList.add("now");
        });
        try { sessionStorage.setItem("setup", step); } catch (e) { /* l'autre langue reprendra à la première étape */ }
        if (focus) document.querySelector('.setup-step[data-step="' + step + '"] button').focus({ preventScroll: true });
      }
      try { if (sessionStorage.getItem("setup") === "mode") show("mode", false); } catch (e) { /* première étape */ }
      steps.forEach(function (step) {
        var buttons = Array.from(step.querySelectorAll("button"));
        step.addEventListener("keydown", function (event) {
          if (event.ctrlKey || event.altKey || event.metaKey) return;
          var move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
          var chosen = buttons.find(function (b) { return b.textContent.indexOf(event.key + ")") === 0; });
          if (move) buttons[(buttons.indexOf(document.activeElement) + move + buttons.length) % buttons.length].focus();
          else if (chosen) chosen.click();
          else return;
          event.preventDefault();
        });
      });
      document.querySelectorAll(".setup-choice[data-lang]").forEach(function (button) {
        button.addEventListener("click", function () {
          if (button.getAttribute("data-lang") === root.lang.slice(0, 2)) return show("mode", true);
          try { sessionStorage.setItem("setup", "mode"); } catch (e) { /* idem */ }
          location.href = document.querySelector(".lang-switch a").getAttribute("href");
        });
      });
      document.querySelector("[data-back]").addEventListener("click", function () { show("lang", true); });
    }

    function inTerminal() { return root.getAttribute("data-mode") === "terminal"; }
    function finePointer() { return window.matchMedia("(pointer: fine)").matches; }
    function focusOn(el) {
      el.tabIndex = -1; // posé ici et non dans le HTML, que tools/build_pages.py relit
      el.focus({ preventScroll: true });
    }
    function message(name, value) { return log.getAttribute("data-" + name).replace("{0}", function () { return value; }); }
    // quiet : annoncé aux lecteurs d'écran seulement, la sortie à l'écran parle d'elle-même
    function say(text, quiet) {
      log.appendChild(element("p", quiet ? "visually-hidden" : "", text));
      while (log.childElementCount > 12) log.firstElementChild.remove();
    }
    function markNav() {
      var here = current ? "#" + current.id : "#";
      document.querySelectorAll(".site-nav a").forEach(function (a) {
        if (a.getAttribute("href") === here) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }

    // Copie figée d'une sortie passée : sans identifiants ni attributs actifs
    function frozen(section) {
      var copy = section.cloneNode(true);
      copy.classList.remove("current");
      [copy].concat(Array.from(copy.querySelectorAll("*"))).forEach(function (el) {
        ["id", "aria-labelledby", "data-mail", "data-copy", "tabindex"].forEach(function (name) { el.removeAttribute(name); });
      });
      return copy;
    }
    // Ce qui est à l'écran monte dans l'historique (inerte : ni focus ni lecteur d'écran)
    function flush() {
      if (current) {
        current.classList.remove("current");
        past.append(echo, frozen(current));
        current = echo = null;
      }
      // Les annonces masquées restent : le changement de vue arrive après elles (hashchange est asynchrone)
      log.querySelectorAll("p:not(.visually-hidden)").forEach(function (p) { past.appendChild(p); });
      while (past.querySelectorAll(":scope > section").length > 4 || past.childElementCount > 40) past.firstElementChild.remove();
    }
    function wipe() {
      flush();
      past.replaceChildren();
    }

    // La catégorie affichée est le fragment d'URL ; un fragment inconnu (lien d'évitement) ne change rien
    function showFromHash(moveFocus) {
      closeDash();
      var named = location.hash.length > 1;
      var target = named ? document.getElementById(location.hash.slice(1)) : null;
      var section = target && target.closest("main > section");
      if (named && !section) return;
      var typed = line;
      line = null;
      if (section && (section !== current || typed)) {
        flush();
        current = section;
        current.classList.add("current");
        echo = element("p", "wrap echo", "❯ " + (typed || section.id));
        echo.setAttribute("aria-hidden", "true");
        main.insertBefore(echo, section);
        main.classList.remove("cleared");
      } else if (!section && current) flush();
      path.textContent = current ? "~/" + current.id : "~";
      markNav();
      document.title = baseTitle;
      if (!inTerminal()) return;
      if (current) {
        document.title = current.querySelector("h2").textContent + " | " + baseTitle;
        (target === current ? echo : target).scrollIntoView();
      }
      if (moveFocus) focusOn(current ? current.querySelector("h2") : document.querySelector("h1"));
    }

    function go(hash, text) {
      line = text;
      if (location.hash === hash || (!hash && !location.hash)) return showFromHash(false);
      fromCommand = true;
      location.hash = hash;
    }
    // « fastfetch », « cd » : écran neuf avec la présentation
    function home() {
      wipe();
      main.classList.remove("cleared");
      go("", null);
      window.scrollTo(0, 0);
    }

    function setMode(mode) {
      root.setAttribute("data-mode", mode);
      try { sessionStorage.setItem("mode", mode); } catch (e) { /* stockage indisponible : le choix vaut pour la page */ }
      showFromHash(false);
      // Pas de focus automatique sur la saisie au tactile : il ouvrirait le clavier
      if (mode === "terminal" && finePointer()) return input.focus();
      // En mode simple avec une section choisie, le titre principal est hors écran : focus sur le titre de section
      var target = mode === "simple" && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      var heading = target && target.querySelector("h2, h3");
      if (heading) heading.scrollIntoView({ block: "nearest" });
      focusOn(heading || document.querySelector("h1"));
    }

    function suggestion() {
      var atEnd = input.selectionStart === input.value.length;
      return atEnd ? suggest(input.value, history.slice().reverse().concat(words, ids)) : null;
    }
    // Couleur de la commande et suggestion, à chaque changement de la saisie
    function refresh() {
      var value = input.value, full = suggestion();
      input.classList.toggle("invalid", parseCommand(value, ids).type === "unknown");
      ghost.textContent = "";
      var commands = prompt.querySelector(".commands");
      if (commands) commands.hidden = value !== "";
      if (full) ghost.append(element("span", "typed", value), full.slice(value.length));
      placeCursor();
    }

    // Curseur bloc : celui du navigateur ne clignote qu'au focus et n'est pas un bloc partout.
    // Police à chasse fixe : sa place se compte en caractères
    var block = element("span", "cursor", "");
    block.setAttribute("aria-hidden", "true");
    input.parentNode.appendChild(block);
    input.classList.add("has-cursor");
    function placeCursor() {
      requestAnimationFrame(function () {
        var at = input.selectionEnd, under = input.value || "";
        var full = at === under.length && suggestion();
        block.textContent = (full || under).charAt(at) || "\u00a0";
        block.style.setProperty("--col", at);
        // l'espacement des lettres peut être imposé par l'utilisateur (WCAG 1.4.12)
        block.style.setProperty("--spacing", (parseFloat(window.getComputedStyle(input).letterSpacing) || 0) + "px");
        block.style.setProperty("--scroll", input.scrollLeft + "px");
      });
    }
    ["input", "keydown", "keyup", "pointerup", "focus", "scroll", "select"].forEach(function (type) {
      input.addEventListener(type, placeCursor);
    });
    document.addEventListener("selectionchange", placeCursor);
    window.addEventListener("resize", placeCursor);
    placeCursor();

    // Écran propre : il ne reste que l'invite. L'historique des commandes (↑) est conservé
    function clear() {
      closeDash();
      wipe();
      main.classList.add("cleared");
      prompt.classList.remove("failed");
      markNav();
      log.querySelectorAll("p").forEach(function (p) { p.remove(); });
      say(log.getAttribute("data-cleared"), true);
      window.scrollTo(0, 0);
    }

    // Même section dans l'autre langue : les identifiants diffèrent, on les fait correspondre par rang
    function switchLanguage(value) {
      if (value === root.lang.slice(0, 2)) return say(log.getAttribute("data-same-lang"));
      var at = current ? ids.indexOf(current.id) : -1;
      var hash = at < 0 ? "" : "#" + log.getAttribute("data-other-ids").split(" ")[at];
      location.href = document.querySelector(".lang-switch a").getAttribute("href") + hash;
    }

    function run(text) {
      var command = parseCommand(text, ids);
      if (command.type === "empty") return;
      prompt.classList.toggle("failed", command.type === "unknown");
      history.push(text);
      cursor = history.length;
      log.querySelectorAll(".visually-hidden").forEach(function (p) { p.remove(); });
      if (command.type === "tree") return openDash(command.all);
      if (command.type !== "theme") closeDash();
      if (command.type === "clear") return clear();
      if (command.type === "section") {
        go("#" + command.id, text);
        return say(message("shown", document.getElementById(command.id).querySelector("h2").textContent), true);
      }
      if (command.type === "home") {
        home();
        return say(message("home"), true);
      }
      if (command.type === "simple") return setMode("simple");
      say("❯ " + text);
      if (command.type === "theme") {
        var theme = command.value || (root.getAttribute("data-theme") === "light" ? "dark" : "light");
        setTheme(theme);
        return say(log.getAttribute("data-" + theme));
      }
      if (command.type === "lang") return switchLanguage(command.value);
      if (command.type === "help") return openMan();
      if (command.type === "shutdown") return confirmShutdown();
      else if (command.type === "linkedin") location.href = document.querySelector('a[href*="linkedin.com"]').getAttribute("href");
      else if (command.type === "email") location.href = "mailto:" + decode(document.querySelector("[data-mail]").getAttribute("data-mail"));
      else say(message("unknown", text));
      log.lastElementChild.scrollIntoView({ block: "nearest" });
    }

    prompt.addEventListener("submit", function (event) {
      event.preventDefault();
      var text = input.value;
      input.value = "";
      refresh();
      run(text);
    });
    input.addEventListener("input", function () {
      cursor = history.length;
      refresh();
    });
    // Comme fish : → ou Fin accepte la suggestion, ↑ ↓ cherchent dans l'historique ce qui commence par la saisie.
    // Tab n'est jamais intercepté (pas de piège au clavier).
    input.addEventListener("keydown", function (event) {
      // Raccourcis d'un shell, actifs dans la saisie seulement
      if (event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        var key = event.key.toLowerCase();
        if (key === "l") {
          event.preventDefault();
          clear();
        } else if (key === "c" && input.selectionStart === input.selectionEnd && !String(window.getSelection())) {
          // Sans sélection : abandonne la ligne ; avec une sélection, Ctrl+C reste la copie
          event.preventDefault();
          say("❯ " + input.value + "^C");
          input.value = "";
          cursor = history.length;
          prompt.classList.remove("failed");
          refresh();
        }
        return;
      }
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowRight" || event.key === "End") {
        var full = suggestion();
        if (!full) return;
        event.preventDefault();
        input.value = full;
        return refresh();
      }
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      if (cursor === history.length) draft = input.value;
      var step = event.key === "ArrowUp" ? -1 : 1, next = cursor + step;
      while (next >= 0 && next < history.length && !history[next].startsWith(draft)) next += step;
      if (next < 0) return;
      cursor = Math.min(next, history.length);
      input.value = cursor === history.length ? draft : history[cursor];
      refresh();
    });
    // À l'arrivée dans le terminal, la saisie est prête comme dans un shell (pas sur un lien profond, ni au tactile)
    if (inTerminal() && !location.hash && finePointer()) input.focus({ preventScroll: true });

    // Saisie vide : la liste des commandes, chacune exécutable d'un clic
    var commands = element("div", "commands", "");
    commands.setAttribute("role", "group");
    commands.setAttribute("aria-label", log.getAttribute("data-commands"));
    ids.concat(words).forEach(function (name) {
      var button = element("button", "command", name);
      button.type = "button";
      button.setAttribute("data-run", name);
      commands.appendChild(button);
    });
    prompt.appendChild(commands);

    // Boutons « Effacer » et « Recommencer » : la même chose que taper la commande
    document.querySelectorAll("[data-run]").forEach(function (button) {
      button.addEventListener("click", function () { launch(button.getAttribute("data-run")); });
    });
    // Comme dans un terminal, un clic dans le vide de l'écran redonne la main à la saisie
    document.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      // Recliquer la catégorie courante (après « clear ») l'affiche à nouveau : hashchange ne part pas
      if (link && inTerminal() && link.getAttribute("href") === (location.hash || "#") && !link.hasAttribute("data-mail")) {
        if (link.getAttribute("href") === "#") home();
        else if (!current) showFromHash(true);
        return;
      }
      if (inTerminal() && finePointer() && !event.target.closest("a, button, input, label") && !String(window.getSelection())) {
        input.focus({ preventScroll: true });
      }
    });
    setupWizard();
    buildDash();

    document.querySelectorAll("[data-set-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        var mode = button.getAttribute("data-set-mode");
        setMode(mode);
        // Le choix « Terminal » de l'assistant ouvre le tableau de bord complet
        if (mode === "terminal" && button.classList.contains("setup-choice")) run("tree all");
      });
    });
    window.addEventListener("hashchange", function () {
      showFromHash(!fromCommand);
      // La navigation vers un fragment retire le focus de la saisie : on le rend après une commande
      if (fromCommand && inTerminal()) input.focus({ preventScroll: true });
      fromCommand = false;
    });
    showFromHash(false);
  }

  // « - » : ligne sans statut ; « … » : service en cours de lancement ; sinon service lancé
  var BOOT_LINES = [
    "- :: Booting SagotOS 2.0 (linux-sagot)",
    "- [    0.000000] Command line: BOOT_IMAGE=/vmlinuz-linux root=/dev/nvme0n1p2 rw",
    "- [    0.004213] watchdog: Delayed init of the lockup detector",
    "- [    0.118442] NET: Registered PF_INET6 protocol family",
    "- :: running early hook [udev]",
    "Created slice User and Session Slice.", "Started Journal Service.", "Reached target Local File Systems.",
    "… Load Kernel Modules...", "Finished Load Kernel Modules.", "Started Device Event Manager.",
    "… Hardware Watchdog Daemon...", "Started Hardware Watchdog Daemon.",
    "- [    1.402117] watchdog0: iTCO_wdt, timeout=30s, nowayout=0",
    "Started Software Watchdog for Portfolio Services.", "Started Network Manager.", "Reached target Network is Online.",
    "… OpenSSH Daemon...", "Started OpenSSH Daemon.", "Started Docker Application Container Engine.",
    "Started PostgreSQL Database Server.", "… Angular Dev Server...", "Started Angular Dev Server.",
    "Started React Renderer.", "Started NestJS Back for Front.", "Started Spring Boot Gateway.",
    "Mounted /home/visiteur.", "Started Accessibility Daemon.", "Reached target Graphical Interface.",
  ];

  function say2(fr, en) { return root.lang.indexOf("en") === 0 ? en : fr; }

  // « - » : ligne sans statut ; « … » et « ~ » : lancement et arrêt en cours ; sinon terminé
  function writer(log) {
    return function (entry) {
      var row = element("div", "", "");
      if (entry.indexOf("- ") === 0) row.textContent = entry.slice(2);
      else if (entry.indexOf("… ") === 0) row.textContent = "         Starting " + entry.slice(2);
      else if (entry.indexOf("~ ") === 0) row.textContent = "         Stopping " + entry.slice(2);
      else row.append("[  ", element("b", "", "OK"), "  ] " + entry);
      log.appendChild(row);
    };
  }

  function screenBox(title) {
    var box = element("div", "startup", "");
    box.setAttribute("role", "main");
    box.appendChild(element("h1", "visually-hidden", title));
    return box;
  }

  // L'arrêt défait le démarrage, dans l'ordre inverse
  function shutdownLines() {
    var lines = ["- :: Shutting down SagotOS 2.0"];
    BOOT_LINES.slice().reverse().forEach(function (entry) {
      if (entry.indexOf("- ") === 0 || entry.indexOf("… ") === 0) return;
      var started = /^Started (.+)\.$/.exec(entry);
      if (started) return lines.push("~ " + started[1] + "...", "Stopped " + started[1] + ".");
      lines.push(entry.replace(/^Reached target/, "Stopped target").replace(/^Mounted/, "Unmounted")
        .replace(/^Created slice/, "Removed slice").replace(/^Finished/, "Stopped"));
    });
    return lines.concat("- [  912.004213] watchdog: watchdog0: watchdog did not stop!", "- :: Syncing filesystems",
      "Reached target Power-Off.", "- [  913.118442] reboot: Power down");
  }

  // Écran éteint : un seul bouton au milieu, qui rejoue un démarrage neuf
  function showOff() {
    var title = say2("Système éteint", "System off");
    var box = screenBox(title);
    var start = element("button", "button primary startup-power", say2("Démarrer", "Start"));
    document.title = title + " – Guillaume Sagot";
    start.type = "button";
    start.addEventListener("click", function () {
      try {
        ["off", "booted", "mode", "setup"].forEach(function (key) { sessionStorage.removeItem(key); });
      } catch (e) { /* le rechargement suffit */ }
      location.replace(location.pathname);
    });
    box.appendChild(start);
    root.setAttribute("data-startup", "");
    document.body.appendChild(box);
    start.focus({ preventScroll: true });
  }

  // Arrêt (10 s), passable par le bouton, une touche ou un clic (WCAG 2.2.2)
  function runShutdown() {
    try { sessionStorage.setItem("off", "1"); } catch (e) { /* un rechargement rallumera */ }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return showOff();
    var box = screenBox(say2("Arrêt du système", "Shutting down"));
    var log = element("pre", "startup-log", "");
    var skip = element("button", "button startup-skip", say2("Passer", "Skip"));
    var lines = shutdownLines(), write = writer(log);
    var timers = lines.map(function (entry, i) { return setTimeout(write, i * 9400 / lines.length, entry); });
    skip.type = "button";
    log.lang = "en";
    log.setAttribute("aria-hidden", "true");
    box.append(skip, log);
    root.setAttribute("data-startup", "");
    document.body.appendChild(box);
    skip.focus({ preventScroll: true });
    function finish() {
      timers.forEach(clearTimeout);
      box.remove();
      showOff();
    }
    function onKey(event) {
      if (event.key === "Tab" || event.key === "Shift" || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      finish();
    }
    timers.push(setTimeout(finish, 10000));
    // après la touche ou le clic qui a confirmé, pour qu'ils ne passent pas l'arrêt aussitôt
    timers.push(setTimeout(function () {
      box.addEventListener("keydown", onKey);
      box.addEventListener("click", finish);
    }, 0));
  }

  // Confirmation avant de partir : un vrai dialogue (focus retenu, Échap), « Non » par défaut
  function confirmShutdown() {
    var dialog = element("dialog", "confirm", "");
    var title = element("h2", "confirm-title", "> " + say2("Éteindre le système ?", "Shut down the system?"));
    var yes = element("button", "setup-choice", "1) " + say2("Oui, éteindre", "Yes, shut down"));
    var no = element("button", "setup-choice", "2) " + say2("Non, rester", "No, stay"));
    title.id = "confirm-title";
    dialog.setAttribute("aria-labelledby", "confirm-title");
    yes.type = no.type = "button";
    yes.setAttribute("data-answer", "yes");
    no.setAttribute("data-answer", "no");
    dialog.append(title, element("p", "", say2("Les services vont être arrêtés.", "All services will be stopped.")), yes, no);
    document.body.appendChild(dialog);
    yes.addEventListener("click", function () { dialog.close(); dialog.remove(); runShutdown(); });
    no.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("close", function () { dialog.remove(); });
    // Chiffres et flèches : dans le dialogue seulement (WCAG 2.1.4)
    dialog.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === "1") yes.click();
      else if (event.key === "2") no.click();
      else if (/^Arrow/.test(event.key)) (document.activeElement === no ? yes : no).focus();
      else return;
      event.preventDefault();
    });
    dialog.showModal();
    no.focus();
  }

  // Journal de démarrage (4 s) puis écran GS (2,5 s). Plus de 5 s au total : un bouton,
  // une touche ou un clic le passent (WCAG 2.2.2)
  function runStartup() {
    var box = screenBox(say2("Démarrage", "Starting up"));
    var log = element("pre", "startup-log", "");
    var splash = element("div", "startup-splash", "");
    var skip = element("button", "button startup-skip", say2("Passer", "Skip"));
    var timers = [];
    skip.type = "button";
    log.lang = "en";
    log.setAttribute("aria-hidden", "true");
    splash.setAttribute("aria-hidden", "true");
    splash.hidden = true;
    splash.append(element("pre", "", document.querySelector(".banner").textContent), element("div", "startup-bar", "█".repeat(20)));
    box.append(skip, log, splash);
    document.body.appendChild(box);
    skip.focus({ preventScroll: true });

    var write = writer(log);
    BOOT_LINES.forEach(function (entry, i) {
      // cadence irrégulière, comme un vrai démarrage
      timers.push(setTimeout(write, i * 125 + (i % 4) * 40, entry));
    });
    timers.push(setTimeout(function () { log.hidden = true; splash.hidden = false; }, 4000));
    timers.push(setTimeout(finish, 6500));

    function onKey(event) {
      if (event.key === "Tab" || event.key === "Shift" || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      finish();
    }
    function finish() {
      timers.forEach(clearTimeout);
      box.remove();
      root.removeAttribute("data-startup");
      window.scrollTo(0, 0);
      var next = document.querySelector(".setup-step:not([hidden]) button");
      if (next) next.focus({ preventScroll: true });
    }
    box.addEventListener("keydown", onKey);
    box.addEventListener("click", finish);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var power = document.querySelector(".power-button");
    if (power) {
      power.hidden = false;
      power.addEventListener("click", confirmShutdown);
    }
    if (off) showOff();
    else if (root.hasAttribute("data-startup")) runStartup();
    if (isHome) setupTerminal();
    var themeToggle = document.querySelector(".theme-toggle");
    if (themeToggle) {
      setTheme(readTheme());
      themeToggle.hidden = false;
      themeToggle.addEventListener("click", function () {
        setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
      });
    }

    // Défaut de rafraîchissement : actif par défaut, arrêt gardé pour la session
    var refresh = document.querySelector(".refresh-toggle");
    if (refresh) {
      var apply = function (on) {
        root.setAttribute("data-refresh", on ? "on" : "off");
        refresh.setAttribute("aria-pressed", String(on));
      };
      var stopped = false;
      try { stopped = sessionStorage.getItem("refresh") === "off"; } catch (e) { /* stockage indisponible */ }
      apply(!stopped);
      refresh.hidden = false;
      refresh.addEventListener("click", function () {
        var on = root.getAttribute("data-refresh") !== "on";
        apply(on);
        try { sessionStorage.setItem("refresh", on ? "on" : "off"); } catch (e) { /* le choix vaut pour la page */ }
      });
    }

    // Volets de l'en-tête (menu des sections, réglages) : un bouton qui déplie. Sans JavaScript,
    // leur contenu reste à plat
    function disclosure(button, panel, closeOn) {
      if (!button) return;
      var box = button.parentNode;
      function unfold(on) {
        panel.hidden = !on;
        button.setAttribute("aria-expanded", String(on));
      }
      box.classList.add("ready");
      button.hidden = false;
      unfold(false);
      button.addEventListener("click", function () { unfold(panel.hidden); });
      box.addEventListener("keydown", function (event) {
        if (event.key !== "Escape" || panel.hidden) return;
        event.preventDefault();
        unfold(false);
        button.focus();
      });
      box.addEventListener("focusout", function (event) {
        if (event.relatedTarget && !box.contains(event.relatedTarget)) unfold(false);
      });
      document.addEventListener("click", function (event) {
        if (!box.contains(event.target)) unfold(false);
      });
      // Une commande ou une section choisie referme le volet, sans laisser le focus dans le vide
      panel.addEventListener("click", function (event) {
        if (!event.target.closest(closeOn)) return;
        if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
        unfold(false);
      });
    }
    disclosure(document.querySelector(".menu-button"), document.getElementById("menu"), "a");
    disclosure(document.querySelector(".settings-button"), document.getElementById("settings"), "[data-run]");

    // Horloge au centre de la barre. Elle change toute seule : un clic la fige (WCAG 2.2.2)
    var clock = document.querySelector(".top-clock");
    if (clock) {
      var time = clock.querySelector("time");
      var tick = function () {
        if (clock.getAttribute("aria-pressed") !== "true") time.textContent = new Date().toTimeString().slice(0, 8);
      };
      clock.addEventListener("click", function () {
        clock.setAttribute("aria-pressed", String(clock.getAttribute("aria-pressed") !== "true"));
        tick();
      });
      clock.hidden = false;
      tick();
      setInterval(tick, 250);
    }

    // Hauteur de la barre du haut : rien ne doit défiler dessous (WCAG 2.4.11)
    var header = document.querySelector(".site-header");
    if (header && window.ResizeObserver) {
      new ResizeObserver(function () {
        root.style.setProperty("--topbar", header.offsetHeight + "px");
      }).observe(header);
    }

    // Hauteur de la barre d'état : l'invite se colle juste au-dessus (CSSOM, permis par la CSP)
    var footer = document.querySelector(".site-footer");
    if (footer && window.ResizeObserver) {
      var legal = footer.querySelector("p");
      new ResizeObserver(function () {
        // Sur écran étroit, la mention légale reste sous le bord : seule la partie visible compte
        var hidden = legal ? parseFloat(window.getComputedStyle(footer).getPropertyValue("--fold")) * legal.offsetHeight : 0;
        root.style.setProperty("--legal", (legal ? legal.offsetHeight : 0) + "px");
        root.style.setProperty("--footer", (footer.offsetHeight - (hidden || 0)) + "px");
      }).observe(footer);
    }

    // L'invite collée ne doit pas cacher l'élément qui reçoit le focus (WCAG 2.4.11)
    var terminal = document.querySelector(".terminal");
    if (terminal && window.ResizeObserver) {
      new ResizeObserver(function () {
        root.style.setProperty("--prompt", terminal.offsetHeight + "px");
      }).observe(terminal);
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
