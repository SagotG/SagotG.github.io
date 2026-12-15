// Terminal de l'accueil et courriel protégé contre les robots d'aspiration et l'OCR.
// L'adresse n'est jamais écrite dans la page : elle est décodée seulement au moment d'un clic.
// Chaque morceau d'interface est un composant (voir hooks.js) : son état d'un côté, la page de l'autre.
(function () {
  "use strict";

  var H = window.Hooks;
  var mount = H.mount, useState = H.useState, useRef = H.useRef, useEffect = H.useEffect, useEvent = H.useEvent;
  var createStore = H.createStore, useStore = H.useStore, session = H.session;

  var root = document.documentElement;
  var isHome = root.getAttribute("data-page") === "home";

  // ---- État partagé. Posé dès l'en-tête, avant le premier affichage ----

  // Mode de l'accueil (démarrage, terminal, simple), gardé pour la session
  var modeStore = createStore(isHome ? initialMode(session.get("mode"), location.hash) : null);
  // Thème clair ou sombre (par défaut)
  var themeStore = createStore(session.get("theme") === "light" ? "light" : "dark");

  if (isHome) mount(function Mode() {
    var mode = useStore(modeStore);
    useEffect(function () {
      root.setAttribute("data-mode", mode);
      // Arrivée par un lien direct : sans cela le démarrage revient au rechargement
      if (mode !== "boot") session.set("mode", mode);
    }, [mode]);
  });

  mount(function Theme() {
    var theme = useStore(themeStore);
    useEffect(function () {
      if (theme === "light") root.setAttribute("data-theme", "light");
      else root.removeAttribute("data-theme");
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "light" ? "#FFFFFF" : "#181818");
      session.set("theme", theme);
    }, [theme]);
  });
  function toggleTheme() { themeStore.set(function (theme) { return theme === "light" ? "dark" : "light"; }); }

  function reducedMotion() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function finePointer() { return window.matchMedia("(pointer: fine)").matches; }

  // Faux démarrage d'un système, à la première arrivée de la session seulement. Posé dès l'en-tête
  // pour que la page ne s'affiche pas avant lui
  if (modeStore.get() === "boot" && !reducedMotion()) {
    if (!session.get("booted")) root.setAttribute("data-startup", "");
    session.set("booted", "1");
  }
  // Système éteint (commande shutdown) : il le reste au rechargement, jusqu'au bouton « Démarrer »
  var off = isHome && session.get("off") === "1";
  if (off) root.setAttribute("data-startup", "");
  // « Précédent » peut rendre une page gardée en mémoire, allumée, après un arrêt fait ailleurs
  if (isHome) window.addEventListener("pageshow", function (event) {
    if (event.persisted && session.get("off") === "1") location.reload();
  });

  // ---- Petits outils ----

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
  function pushButton(className, text) {
    var el = element("button", className, text);
    el.type = "button";
    return el;
  }
  function focusOn(el) {
    el.tabIndex = -1; // posé ici et non dans le HTML, que tools/build_pages.py relit
    el.focus({ preventScroll: true });
  }

  // ---- Hooks de l'interface ----

  // Touches sans modificateur, dans un composant seulement (WCAG 2.1.4). « false » : touche laissée au navigateur
  function useKeys(target, handler) {
    useEvent(target, "keydown", function (event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (handler(event) !== false) event.preventDefault();
    });
  }

  // Élément créé par un composant, retiré quand il se démonte
  function useNode(build) {
    var ref = useRef(null);
    if (!ref.current) ref.current = build();
    useEffect(function () {
      document.body.appendChild(ref.current);
      return function () { ref.current.remove(); };
    }, []);
    return ref.current;
  }

  // Minuteries posées au montage, annulées au démontage
  function useTimeouts(plan) {
    useEffect(function () {
      var timers = plan().map(function (step) { return setTimeout(step[1], step[0]); });
      return function () { timers.forEach(clearTimeout); };
    }, []);
  }

  // Écran ou dialogue passager : le composant reçoit de quoi se démonter
  function open(component) {
    var app = mount(function () { component(function () { app.unmount(); }); });
  }

  // Hauteur d'un élément reportée dans des variables CSS (CSSOM, permis par la CSP)
  function useSize(target, measure) {
    useEffect(function () {
      if (!target || !window.ResizeObserver) return;
      var observer = new ResizeObserver(function () {
        var sizes = measure(target);
        Object.keys(sizes).forEach(function (name) { root.style.setProperty(name, sizes[name] + "px"); });
      });
      observer.observe(target);
      return function () { observer.disconnect(); };
    }, [target]);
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

  // ---- Écrans d'arrêt et de démarrage ----

  // Écran éteint : un seul bouton au milieu, qui rejoue un démarrage neuf
  function showOff() {
    var title = say2("Système éteint", "System off");
    var box = screenBox(title);
    var start = pushButton("button primary startup-power", say2("Démarrer", "Start"));
    document.title = title + " – Guillaume Sagot";
    start.addEventListener("click", function () {
      ["off", "booted", "mode", "setup"].forEach(session.remove);
      location.replace(location.pathname);
    });
    box.appendChild(start);
    root.setAttribute("data-startup", "");
    document.body.appendChild(box);
    start.focus({ preventScroll: true });
  }

  // Passer un écran : une touche (ni Tab ni un raccourci) ou un clic (WCAG 2.2.2)
  function useSkip(box, finish) {
    useEvent(box, "keydown", function (event) {
      if (event.key === "Tab" || event.key === "Shift" || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      finish();
    });
    useEvent(box, "click", function () { finish(); });
  }

  // Écran commun : un journal et un bouton « Passer »
  function journal(title) {
    var box = screenBox(title);
    var log = element("pre", "startup-log", "");
    var skip = pushButton("button startup-skip", say2("Passer", "Skip"));
    log.lang = "en";
    log.setAttribute("aria-hidden", "true");
    box.append(skip, log);
    return { box: box, log: log, skip: skip };
  }

  // Arrêt (10 s), passable
  function runShutdown() {
    session.set("off", "1"); // sinon un rechargement rallumerait
    if (reducedMotion()) return showOff();
    open(function Shutdown(close) {
      var view = useRef(null);
      var box = useNode(function () {
        view.current = journal(say2("Arrêt du système", "Shutting down"));
        return view.current.box;
      });
      // après la touche ou le clic qui a confirmé, pour qu'ils ne passent pas l'arrêt aussitôt
      var armed = useState(false);
      function finish() {
        close();
        showOff();
      }
      useEffect(function () {
        root.setAttribute("data-startup", "");
        view.current.skip.focus({ preventScroll: true });
      }, []);
      useTimeouts(function () {
        var lines = shutdownLines(), write = writer(view.current.log);
        return lines.map(function (entry, i) { return [i * 9400 / lines.length, function () { write(entry); }]; })
          .concat([[10000, finish], [0, function () { armed[1](true); }]]);
      });
      useSkip(armed[0] ? box : null, finish);
    });
  }

  // Confirmation avant de partir : un vrai dialogue (focus retenu, Échap), « Non » par défaut
  function confirmShutdown() {
    open(function Confirm(close) {
      var choices = useRef(null);
      var dialog = useNode(function () {
        var box = element("dialog", "confirm", "");
        var title = element("h2", "confirm-title", "> " + say2("Éteindre le système ?", "Shut down the system?"));
        var yes = pushButton("setup-choice", "1) " + say2("Oui, éteindre", "Yes, shut down"));
        var no = pushButton("setup-choice", "2) " + say2("Non, rester", "No, stay"));
        title.id = "confirm-title";
        box.setAttribute("aria-labelledby", "confirm-title");
        yes.setAttribute("data-answer", "yes");
        no.setAttribute("data-answer", "no");
        box.append(title, element("p", "", say2("Les services vont être arrêtés.", "All services will be stopped.")), yes, no);
        choices.current = { yes: yes, no: no };
        return box;
      });
      var yes = choices.current.yes, no = choices.current.no;
      useEffect(function () {
        dialog.showModal();
        no.focus();
      }, []);
      useEvent(yes, "click", function () { dialog.close(); close(); runShutdown(); });
      useEvent(no, "click", function () { dialog.close(); });
      useEvent(dialog, "close", close);
      useKeys(dialog, function (event) {
        if (event.key === "1") yes.click();
        else if (event.key === "2") no.click();
        else if (/^Arrow/.test(event.key)) (document.activeElement === no ? yes : no).focus();
        else return false;
      });
    });
  }

  // Journal de démarrage (4 s) puis écran GS (2,5 s). Plus de 5 s au total : un bouton,
  // une touche ou un clic le passent (WCAG 2.2.2)
  function runStartup() {
    open(function Startup(close) {
      var view = useRef(null);
      var box = useNode(function () {
        var screen = view.current = journal(say2("Démarrage", "Starting up"));
        screen.splash = element("div", "startup-splash", "");
        screen.splash.setAttribute("aria-hidden", "true");
        screen.splash.append(element("pre", "", document.querySelector(".banner").textContent), element("div", "startup-bar", "█".repeat(20)));
        screen.box.appendChild(screen.splash);
        return screen.box;
      });
      var splash = useState(false);
      function finish() {
        close();
        root.removeAttribute("data-startup");
        window.scrollTo(0, 0);
        var next = document.querySelector(".setup-step:not([hidden]) button");
        if (next) next.focus({ preventScroll: true });
      }
      useEffect(function () {
        view.current.log.hidden = splash[0];
        view.current.splash.hidden = !splash[0];
      }, [splash[0]]);
      useEffect(function () { view.current.skip.focus({ preventScroll: true }); }, []);
      useTimeouts(function () {
        var write = writer(view.current.log);
        // cadence irrégulière, comme un vrai démarrage
        return BOOT_LINES.map(function (entry, i) { return [i * 125 + (i % 4) * 40, function () { write(entry); }]; })
          .concat([[4000, function () { splash[1](true); }], [6500, finish]]);
      });
      useSkip(box, finish);
    });
  }

  // ---- Composants de l'en-tête et du pied de page ----

  function ThemeToggle(button) {
    var theme = useStore(themeStore);
    useEffect(function () { button.hidden = false; }, []);
    useEffect(function () { button.setAttribute("aria-pressed", String(theme === "light")); }, [theme]);
    useEvent(button, "click", toggleTheme);
  }

  // Défaut de rafraîchissement : actif par défaut, arrêt gardé pour la session
  function RefreshToggle(button) {
    var on = useState(function () { return session.get("refresh") !== "off"; });
    useEffect(function () {
      root.setAttribute("data-refresh", on[0] ? "on" : "off");
      button.setAttribute("aria-pressed", String(on[0]));
      button.hidden = false;
    }, [on[0]]);
    useEvent(button, "click", function () {
      session.set("refresh", on[0] ? "off" : "on");
      on[1](!on[0]);
    });
  }

  // Volet de l'en-tête (menu des sections, réglages) : un bouton qui déplie. Sans JavaScript,
  // son contenu reste à plat
  function Disclosure(button, panel, closeOn) {
    var box = button.parentNode;
    var shown = useState(false), isOpen = shown[0], setOpen = shown[1];
    useEffect(function () {
      box.classList.add("ready");
      button.hidden = false;
    }, []);
    useEffect(function () {
      panel.hidden = !isOpen;
      button.setAttribute("aria-expanded", String(isOpen));
    }, [isOpen]);
    useEvent(button, "click", function () { setOpen(!isOpen); });
    useEvent(box, "keydown", function (event) {
      if (event.key !== "Escape" || !isOpen) return;
      event.preventDefault();
      setOpen(false);
      button.focus();
    });
    useEvent(box, "focusout", function (event) {
      if (event.relatedTarget && !box.contains(event.relatedTarget)) setOpen(false);
    });
    useEvent(document, "click", function (event) {
      if (!box.contains(event.target)) setOpen(false);
    });
    // Une commande ou une section choisie referme le volet, sans laisser le focus dans le vide
    useEvent(panel, "click", function (event) {
      if (!event.target.closest(closeOn)) return;
      if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
      setOpen(false);
    });
  }

  // Horloge au centre de la barre. Elle change toute seule : un clic la fige (WCAG 2.2.2)
  function Clock(button) {
    function now() { return new Date().toTimeString().slice(0, 8); }
    var time = useState(now), frozen = useState(false);
    useEffect(function () {
      button.hidden = false;
      var timer = setInterval(function () { time[1](now()); }, 250);
      return function () { clearInterval(timer); };
    }, []);
    useEffect(function () {
      button.setAttribute("aria-pressed", String(frozen[0]));
      if (!frozen[0]) button.querySelector("time").textContent = time[0];
    }, [time[0], frozen[0]]);
    useEvent(button, "click", function () {
      time[1](now());
      frozen[1](!frozen[0]);
    });
  }

  // Tailles dont la mise en page a besoin : rien ne doit défiler sous la barre ou l'invite (WCAG 2.4.11)
  function Sizes() {
    useSize(document.querySelector(".site-header"), function (el) { return { "--topbar": el.offsetHeight }; });
    useSize(document.querySelector(".terminal"), function (el) { return { "--prompt": el.offsetHeight }; });
    useSize(document.querySelector(".site-footer"), function (footer) {
      var legal = footer.querySelector("p"), height = legal ? legal.offsetHeight : 0;
      // Sur écran étroit, la mention légale reste sous le bord : seule la partie visible compte
      var hidden = legal ? parseFloat(window.getComputedStyle(footer).getPropertyValue("--fold")) * height : 0;
      return { "--legal": height, "--footer": footer.offsetHeight - (hidden || 0) };
    });
  }

  function MailLink(link) {
    var fallback = useRef(link.getAttribute("href"));
    useEvent(link, "click", function () {
      link.setAttribute("href", "mailto:" + decode(link.getAttribute("data-mail")));
      // L'adresse ne reste pas dans la page après le clic
      setTimeout(function () { link.setAttribute("href", fallback.current); }, 0);
    });
  }

  function CopyButton(button) {
    var result = useState(null); // un objet neuf à chaque copie, pour que le message soit annoncé de nouveau
    useEffect(function () { button.hidden = false; }, []);
    useEffect(function () {
      var status = document.getElementById(button.getAttribute("data-status"));
      if (status && result[0]) status.textContent = button.getAttribute(result[0].ok ? "data-ok" : "data-fail");
    }, [result[0]]);
    useEvent(button, "click", function () {
      var done = function (ok) { result[1]({ ok: ok }); };
      if (!navigator.clipboard) return done(false);
      navigator.clipboard.writeText(decode(button.getAttribute("data-copy"))).then(
        function () { done(true); }, function () { done(false); });
    });
  }

  // ---- Terminal de l'accueil ----

  function setupTerminal() {
    var main = document.querySelector("main");
    var sections = Array.from(document.querySelectorAll("main > section"));
    var ids = sections.map(function (s) { return s.id; });
    var past = document.querySelector(".history");
    var log = document.querySelector(".log");
    var terminal = document.querySelector(".terminal");
    var prompt = terminal.querySelector(".prompt");
    var path = prompt.querySelector(".path");
    var input = document.getElementById("cmd");
    var words = log.getAttribute("data-words").split(" ");
    var baseTitle = document.title;

    var currentStore = createStore(null); // section affichée par le terminal
    var dashStore = createStore(null); // tableau de bord ouvert : { row, all }
    var echo = null, typed = null, fromCommand = false;
    var history = [], cursor = 0, draft = "";

    function inTerminal() { return modeStore.get() === "terminal"; }
    function message(name, value) { return log.getAttribute("data-" + name).replace("{0}", function () { return value; }); }
    // quiet : annoncé aux lecteurs d'écran seulement, la sortie à l'écran parle d'elle-même
    function say(text, quiet) {
      log.appendChild(element("p", quiet ? "visually-hidden" : "", text));
      while (log.childElementCount > 12) log.firstElementChild.remove();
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

    // Tableau de bord « tree », à la btop : la liste façon « ls -la » à gauche, les sections réelles à droite
    var rows = [];
    function size(node) {
      // les dessins ne comptent pas dans la « taille » affichée par le tableau de bord
      var n = node.textContent.replace(/\s+/g, " ").length;
      node.querySelectorAll(".logos, .company").forEach(function (art) { n -= art.textContent.replace(/\s+/g, " ").length; });
      return n < 1000 ? String(n) : (n / 1000).toFixed(1) + "K";
    }
    function dashRow(node, section, branch, dir) {
      var button = pushButton("dash-row", "");
      [["perms", dir ? "drwxr-xr-x" : "-rw-r--r--"], ["owner", "sagot"], ["size", size(node)], ["branch", branch]].forEach(function (cell) {
        var span = element("span", "dash-" + cell[0], cell[1]);
        span.setAttribute("aria-hidden", "true");
        button.appendChild(span);
      });
      button.append(element("span", "dash-name", node.id + (dir ? "/" : "")),
        element("span", "visually-hidden", " : " + node.querySelector("h2, h3").textContent));
      return { button: button, node: node, section: section };
    }
    function select(row) { dashStore.set({ row: row, all: dashStore.get().all }); }
    function toggleAll() { dashStore.set({ row: dashStore.get().row, all: !dashStore.get().all }); }
    function quitDash() {
      dashStore.set(null);
      window.scrollTo(0, 0);
      input.focus({ preventScroll: true });
    }

    function Dashboard() {
      var view = useRef(null);
      if (!view.current) {
        var dash = element("div", "dash", ""), list = element("div", "dash-list", "");
        var all = pushButton("dash-button dash-all", log.getAttribute("data-all"));
        var quit = pushButton("dash-button", log.getAttribute("data-quit"));
        var bar = element("div", "dash-bar", "");
        list.appendChild(element("p", "dash-total", "total " + sections.length));
        sections.forEach(function (s, i) {
          var last = i === sections.length - 1;
          rows.push(dashRow(s, s, last ? "└── " : "├── ", true));
          var jobs = s.querySelectorAll("article[id]");
          jobs.forEach(function (job, j) {
            rows.push(dashRow(job, s, (last ? "    " : "│   ") + (j === jobs.length - 1 ? "└── " : "├── "), false));
          });
        });
        rows.forEach(function (row) { list.appendChild(row.button); });
        bar.append(all, quit);
        dash.append(element("p", "dash-title", "tree"), list, bar, element("p", "dash-keys", log.getAttribute("data-keys")));
        main.insertBefore(dash, sections[0]);
        view.current = { dash: dash, all: all, quit: quit };
      }
      var node = view.current;
      rows.forEach(function (row) {
        useEvent(row.button, "click", function () { select(row); });
      });
      useEvent(node.all, "click", toggleAll);
      useEvent(node.quit, "click", quitDash);
      // Lettres et flèches : seulement quand le focus est dans le tableau
      useKeys(node.dash, function (event) {
        var move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (move) {
          var next = rows[(rows.indexOf(dashStore.get().row) + move + rows.length) % rows.length];
          select(next);
          next.button.focus({ preventScroll: true });
          next.button.scrollIntoView({ block: "nearest" });
        } else if (event.key === "t") toggleAll();
        else if (event.key === "q" || event.key === "Escape") quitDash();
        else return false;
      });
    }

    // Ce que la page montre : la section courante, ou le tableau de bord
    function View() {
      var current = useStore(currentStore), dash = useStore(dashStore);
      var box = main.querySelector(".dash");
      useEffect(function () {
        var shown = dash ? dash.row.section : current;
        sections.forEach(function (s) { s.classList.toggle("current", s === shown); });
      }, [current, dash]);
      useEffect(function () {
        var here = current ? "#" + current.id : "#";
        document.querySelectorAll(".site-nav a").forEach(function (a) {
          if (a.getAttribute("href") === here) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      }, [current]);
      useEffect(function () {
        var everything = !!dash && dash.all;
        box.hidden = !dash;
        main.classList.toggle("in-dash", !!dash);
        main.classList.toggle("dash-everything", everything);
        box.querySelector(".dash-all").setAttribute("aria-pressed", String(everything));
        rows.forEach(function (row) {
          if (dash && row === dash.row) row.button.setAttribute("aria-current", "true");
          else row.button.removeAttribute("aria-current");
        });
        if (dash && (dash.row.node !== dash.row.section || everything)) dash.row.node.scrollIntoView({ block: "nearest" });
      }, [dash]);
    }

    function openDash(all) {
      flush();
      // l'adresse ne désigne plus une section : un onglet de l'en-tête sortira du tableau de bord
      window.history.replaceState(null, "", location.pathname + location.search);
      main.classList.remove("cleared");
      path.textContent = "~";
      dashStore.set({ row: rows[0], all: all });
      window.scrollTo(0, 0);
      rows[0].button.focus({ preventScroll: true });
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
      var current = currentStore.get();
      if (current) {
        past.append(echo, frozen(current));
        echo = null;
        currentStore.set(null);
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
      dashStore.set(null);
      var named = location.hash.length > 1;
      var target = named ? document.getElementById(location.hash.slice(1)) : null;
      var section = target && target.closest("main > section");
      if (named && !section) return;
      var command = typed;
      typed = null;
      if (section && (section !== currentStore.get() || command)) {
        flush();
        currentStore.set(section);
        echo = element("p", "wrap echo", "❯ " + (command || section.id));
        echo.setAttribute("aria-hidden", "true");
        main.insertBefore(echo, section);
        main.classList.remove("cleared");
      } else if (!section && currentStore.get()) flush();
      var current = currentStore.get();
      path.textContent = current ? "~/" + current.id : "~";
      document.title = baseTitle;
      if (!inTerminal()) return;
      if (current) {
        document.title = current.querySelector("h2").textContent + " | " + baseTitle;
        (target === current ? echo : target).scrollIntoView();
      }
      if (moveFocus) focusOn(current ? current.querySelector("h2") : document.querySelector("h1"));
    }

    function go(hash, text) {
      typed = text;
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
      modeStore.set(mode);
      showFromHash(false);
      // Pas de focus automatique sur la saisie au tactile : il ouvrirait le clavier
      if (mode === "terminal" && finePointer()) return input.focus();
      // En mode simple avec une section choisie, le titre principal est hors écran : focus sur le titre de section
      var target = mode === "simple" && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      var heading = target && target.querySelector("h2, h3");
      if (heading) heading.scrollIntoView({ block: "nearest" });
      focusOn(heading || document.querySelector("h1"));
    }

    // L'invite : la saisie, sa couleur, la suggestion en gris et le curseur bloc
    function Prompt() {
      var text = useState(""), line = text[0];
      var ghost = prompt.querySelector(".ghost");
      // Curseur bloc : celui du navigateur ne clignote qu'au focus et n'est pas un bloc partout.
      // Police à chasse fixe : sa place se compte en caractères
      var block = useRef(null);
      if (!block.current) {
        block.current = element("span", "cursor", "");
        block.current.setAttribute("aria-hidden", "true");
      }
      function suggestion() {
        var atEnd = input.selectionStart === input.value.length;
        return atEnd ? suggest(input.value, history.slice().reverse().concat(words, ids)) : null;
      }
      function placeCursor() {
        requestAnimationFrame(function () {
          var at = input.selectionEnd, under = input.value || "";
          var full = at === under.length && suggestion();
          block.current.textContent = (full || under).charAt(at) || " ";
          block.current.style.setProperty("--col", at);
          // l'espacement des lettres peut être imposé par l'utilisateur (WCAG 1.4.12)
          block.current.style.setProperty("--spacing", (parseFloat(window.getComputedStyle(input).letterSpacing) || 0) + "px");
          block.current.style.setProperty("--scroll", input.scrollLeft + "px");
        });
      }
      useEffect(function () {
        input.parentNode.appendChild(block.current);
        input.classList.add("has-cursor");
      }, []);
      // Couleur de la commande et suggestion, à chaque changement de la saisie
      useEffect(function () {
        if (input.value !== line) input.value = line;
        var full = suggestion();
        input.classList.toggle("invalid", parseCommand(line, ids).type === "unknown");
        ghost.textContent = "";
        var commands = prompt.querySelector(".commands");
        if (commands) commands.hidden = line !== "";
        if (full) ghost.append(element("span", "typed", line), full.slice(line.length));
        placeCursor();
      }, [line]);
      ["input", "keydown", "keyup", "pointerup", "focus", "scroll", "select"].forEach(function (type) {
        useEvent(input, type, placeCursor);
      });
      useEvent(document, "selectionchange", placeCursor);
      useEvent(window, "resize", placeCursor);

      useEvent(prompt, "submit", function (event) {
        event.preventDefault();
        var command = input.value;
        text[1]("");
        run(command);
      });
      useEvent(input, "input", function () {
        cursor = history.length;
        text[1](input.value);
      });
      // Comme fish : → ou Fin accepte la suggestion, ↑ ↓ cherchent dans l'historique ce qui commence par la saisie.
      // Tab n'est jamais intercepté (pas de piège au clavier).
      useEvent(input, "keydown", function (event) {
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
            cursor = history.length;
            prompt.classList.remove("failed");
            text[1]("");
          }
          return;
        }
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowRight" || event.key === "End") {
          var full = suggestion();
          if (!full) return;
          event.preventDefault();
          return text[1](full);
        }
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        if (cursor === history.length) draft = input.value;
        var step = event.key === "ArrowUp" ? -1 : 1, next = cursor + step;
        while (next >= 0 && next < history.length && !history[next].startsWith(draft)) next += step;
        if (next < 0) return;
        cursor = Math.min(next, history.length);
        text[1](cursor === history.length ? draft : history[cursor]);
      });
      useEffect(placeCursor, []);
      return { clear: function () { text[1](""); } };
    }

    // Une commande lancée par un bouton (liste, en-tête, manuel) plutôt que tapée
    function launch(command) {
      entry.clear();
      run(command);
      // Le tableau de bord et le manuel gardent le focus qu'ils viennent de prendre
      if (dashStore.get() || document.querySelector("dialog[open]")) return;
      // Au tactile, ne pas ouvrir le clavier : le focus reste sur la page
      if (finePointer()) input.focus({ preventScroll: true });
      else fromCommand = false;
    }

    // « aide » : un manuel à la « man », dans un écran modal. Flèches pour choisir une commande ou
    // une option, Entrée pour la lancer, q ou Échap pour quitter
    function Manual(close) {
      var view = useRef(null);
      var dialog = useNode(buildManual);
      function buildManual() {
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
        var box = element("dialog", "man", "");
        var title = element("h2", "man-title", say2("SAGOT(1) — Manuel", "SAGOT(1) — Manual"));
        var lines = [], calls = [];
        title.id = "man-title";
        box.setAttribute("aria-labelledby", "man-title");
        box.appendChild(title);
        function section(heading) { box.appendChild(element("h3", "", heading)); }
        function list(names, describe) {
          var ul = element("ul", "man-list", "");
          names.forEach(function (name) {
            var call = element("span", "man-call", "");
            var buttons = [pushButton("man-command", name)].concat((options[name] || []).map(function (o) { return pushButton("man-option", o); }));
            buttons.forEach(function (b, i) {
              var command = i ? name + " " + b.textContent : name;
              b.setAttribute("data-man", command);
              b.setAttribute("aria-describedby", "man-" + name);
              if (i) b.setAttribute("aria-label", command);
              calls.push([b, command]);
              call.appendChild(b);
            });
            var description = element("span", "man-desc", describe(name));
            description.id = "man-" + name;
            var li = element("li", "", "");
            li.append(call, description);
            ul.appendChild(li);
            lines.push(buttons);
          });
          box.appendChild(ul);
        }
        section(say2("NOM", "NAME"));
        box.appendChild(element("p", "", say2("sagot — le portfolio de Guillaume Sagot, au terminal", "sagot — Guillaume Sagot’s portfolio, in a terminal")));
        section("SYNOPSIS");
        box.appendChild(element("p", "", say2(
          "commande [option] — aussi : 1 à 7, cd, cat. Ctrl+L : effacer ; Ctrl+C : abandonner la ligne ; flèche droite : accepter la suggestion ; flèches haut et bas : historique.",
          "command [option] — also: 1 to 7, cd, cat. Ctrl+L: clear; Ctrl+C: drop the line; right arrow: accept the suggestion; up and down arrows: history.")));
        section(say2("CATÉGORIES", "CATEGORIES"));
        list(ids, function (id) { return document.getElementById(id).querySelector("h2").textContent.replace("#", "").trim(); });
        section(say2("COMMANDES", "COMMANDS"));
        list(words, function (word) { return about[alias[word] || word]; });
        var quit = pushButton("dash-button man-quit", say2("q : quitter", "q: quit"));
        var status = element("div", "man-status", "");
        status.append(quit, element("span", "", say2("↑↓ choisir · ←→ option · Entrée lancer", "↑↓ choose · ←→ option · Enter run")));
        box.appendChild(status);
        view.current = { lines: lines, calls: calls, quit: quit };
        return box;
      }
      var lines = view.current.lines;
      useEffect(function () {
        dialog.showModal();
        lines[0][0].focus();
      }, []);
      view.current.calls.forEach(function (call) {
        useEvent(call[0], "click", function () { dialog.close(); close(); launch(call[1]); });
      });
      useEvent(view.current.quit, "click", function () { dialog.close(); });
      useEvent(dialog, "close", close);
      // Lettres et flèches : dans le manuel seulement
      useKeys(dialog, function (event) {
        var row = lines.findIndex(function (r) { return r.indexOf(document.activeElement) !== -1; });
        var down = { ArrowDown: 1, ArrowUp: -1 }[event.key], side = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (event.key === "q") dialog.close();
        else if (down) lines[(row + down + lines.length) % lines.length][0].focus();
        else if (side && row !== -1) {
          var next = lines[row][lines[row].indexOf(document.activeElement) + side];
          if (next) next.focus();
        } else return false;
      });
    }

    // Écran propre : il ne reste que l'invite. L'historique des commandes (↑) est conservé
    function clear() {
      dashStore.set(null);
      wipe();
      main.classList.add("cleared");
      prompt.classList.remove("failed");
      log.querySelectorAll("p").forEach(function (p) { p.remove(); });
      say(log.getAttribute("data-cleared"), true);
      window.scrollTo(0, 0);
    }

    // Même section dans l'autre langue : les identifiants diffèrent, on les fait correspondre par rang
    function switchLanguage(value) {
      if (value === root.lang.slice(0, 2)) return say(log.getAttribute("data-same-lang"));
      var current = currentStore.get(), at = current ? ids.indexOf(current.id) : -1;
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
      if (command.type !== "theme") dashStore.set(null);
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
        if (command.value) themeStore.set(command.value);
        else toggleTheme();
        return say(log.getAttribute("data-" + themeStore.get()));
      }
      if (command.type === "lang") return switchLanguage(command.value);
      if (command.type === "help") return open(Manual);
      if (command.type === "shutdown") return confirmShutdown();
      else if (command.type === "linkedin") location.href = document.querySelector('a[href*="linkedin.com"]').getAttribute("href");
      else if (command.type === "email") location.href = "mailto:" + decode(document.querySelector("[data-mail]").getAttribute("data-mail"));
      else say(message("unknown", text));
      log.lastElementChild.scrollIntoView({ block: "nearest" });
    }

    // Écran de choix : la langue, puis la version. Chiffres et flèches seulement quand un choix a le
    // focus : pas de raccourci d'une touche sur toute la page
    function SetupWizard() {
      var steps = Array.from(document.querySelectorAll(".setup-step"));
      // chosen : après un choix, l'étape suivante apparaît tout de suite, sans l'animation d'arrivée
      var state = useState(function () { return { step: session.get("setup") === "mode" ? "mode" : "lang", chosen: false }; });
      useEffect(function () {
        steps.forEach(function (s) {
          s.hidden = s.getAttribute("data-step") !== state[0].step;
          if (state[0].chosen) s.classList.add("now");
        });
      }, [state[0]]);
      function show(step) {
        state[1]({ step: step, chosen: true });
        session.set("setup", step);
        document.querySelector('.setup-step[data-step="' + step + '"] button').focus({ preventScroll: true });
      }
      steps.forEach(function (step) {
        var buttons = Array.from(step.querySelectorAll("button"));
        useKeys(step, function (event) {
          var move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
          var chosen = buttons.find(function (b) { return b.textContent.indexOf(event.key + ")") === 0; });
          if (move) buttons[(buttons.indexOf(document.activeElement) + move + buttons.length) % buttons.length].focus();
          else if (chosen) chosen.click();
          else return false;
        });
      });
      document.querySelectorAll(".setup-choice[data-lang]").forEach(function (button) {
        useEvent(button, "click", function () {
          if (button.getAttribute("data-lang") === root.lang.slice(0, 2)) return show("mode");
          session.set("setup", "mode");
          location.href = document.querySelector(".lang-switch a").getAttribute("href");
        });
      });
      useEvent(document.querySelector("[data-back]"), "click", function () { show("lang"); });
    }

    // Boutons et liens qui pilotent le terminal
    function Controls() {
      // Saisie vide : la liste des commandes, chacune exécutable d'un clic
      var group = useRef(null);
      if (!group.current) {
        group.current = element("div", "commands", "");
        group.current.setAttribute("role", "group");
        group.current.setAttribute("aria-label", log.getAttribute("data-commands"));
        ids.concat(words).forEach(function (name) {
          var button = pushButton("command", name);
          button.setAttribute("data-run", name);
          group.current.appendChild(button);
        });
        prompt.appendChild(group.current);
      }
      // « Effacer », « Recommencer »… : la même chose que taper la commande
      document.querySelectorAll("[data-run]").forEach(function (button) {
        useEvent(button, "click", function () { launch(button.getAttribute("data-run")); });
      });
      // Comme dans un terminal, un clic dans le vide de l'écran redonne la main à la saisie
      useEvent(document, "click", function (event) {
        var link = event.target.closest("a");
        // Recliquer la catégorie courante (après « clear ») l'affiche à nouveau : hashchange ne part pas
        if (link && inTerminal() && link.getAttribute("href") === (location.hash || "#") && !link.hasAttribute("data-mail")) {
          if (link.getAttribute("href") === "#") home();
          else if (!currentStore.get()) showFromHash(true);
          return;
        }
        if (inTerminal() && finePointer() && !event.target.closest("a, button, input, label") && !String(window.getSelection())) {
          input.focus({ preventScroll: true });
        }
      });
      document.querySelectorAll("[data-set-mode]").forEach(function (button) {
        useEvent(button, "click", function () {
          var mode = button.getAttribute("data-set-mode");
          setMode(mode);
          // Le choix « Terminal » de l'assistant ouvre le tableau de bord complet
          if (mode === "terminal" && button.classList.contains("setup-choice")) run("tree all");
        });
      });
      useEvent(window, "hashchange", function () {
        showFromHash(!fromCommand);
        // La navigation vers un fragment retire le focus de la saisie : on le rend après une commande
        if (fromCommand && inTerminal()) input.focus({ preventScroll: true });
        fromCommand = false;
      });
    }

    var entry = mount(Prompt).value;
    // À l'arrivée dans le terminal, la saisie est prête comme dans un shell (pas sur un lien profond, ni au tactile)
    if (inTerminal() && !location.hash && finePointer()) input.focus({ preventScroll: true });
    mount(Controls);
    mount(SetupWizard);
    mount(Dashboard);
    mount(View);
    showFromHash(false);
  }

  // Un composant par élément trouvé dans la page
  function attach(selector, component) {
    document.querySelectorAll(selector).forEach(function (el) {
      mount(function () { component(el); });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    attach(".power-button", function PowerButton(button) {
      useEffect(function () { button.hidden = false; }, []);
      useEvent(button, "click", confirmShutdown);
    });
    if (off) showOff();
    else if (root.hasAttribute("data-startup")) runStartup();
    if (isHome) setupTerminal();
    attach(".theme-toggle", ThemeToggle);
    attach(".refresh-toggle", RefreshToggle);
    attach(".menu-button", function (button) { Disclosure(button, document.getElementById("menu"), "a"); });
    attach(".settings-button", function (button) { Disclosure(button, document.getElementById("settings"), "[data-run]"); });
    attach(".top-clock", Clock);
    mount(Sizes);
    attach("[data-mail]", MailLink);
    attach("[data-copy]", CopyButton);
  });
})();
