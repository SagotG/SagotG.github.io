// L’adresse courriel n’est jamais en clair dans la page, elle n’est décodée qu’au clic.
(function () {
  "use strict";

  // Seul chemin vers whales.min.js : le CSP interdit de créer un <script>, mais autorise import().
  var WHALES = new URL("whales.min.js", document.currentScript.src).href;
  var GAME = new URL("game.min.js", document.currentScript.src).href;
  var H = window.Hooks;
  var mount = H.mount, useState = H.useState, useRef = H.useRef, useEffect = H.useEffect, useEvent = H.useEvent;
  var createStore = H.createStore, useStore = H.useStore, session = H.session;

  var root = document.documentElement;
  var isHome = root.getAttribute("data-page") === "home";

  // Tout ce qui précède DOMContentLoaded s’exécute avant le premier affichage, pour éviter un flash.
  var modeStore = createStore(isHome ? initialMode(session.get("mode"), location.hash) : null);
  var saved = session.get("theme");
  var themeStore = createStore(/^(dark|light)(-[a-z]+)?$/.test(saved) ? saved : "dark");

  if (isHome) mount(function Mode() {
    var mode = useStore(modeStore);
    useEffect(function () {
      root.setAttribute("data-mode", mode);
      if (mode !== "boot") session.set("mode", mode);
    }, [mode]);
  });

  function isLight(theme) { return theme.indexOf("light") === 0; }

  mount(function Theme() {
    var theme = useStore(themeStore);
    useEffect(function () {
      if (isLight(theme)) root.setAttribute("data-theme", "light");
      else root.removeAttribute("data-theme");
      if (theme.indexOf("-") < 0) root.removeAttribute("data-palette");
      else root.setAttribute("data-palette", theme);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", window.getComputedStyle(root).getPropertyValue("--bg").trim());
      session.set("theme", theme);
    }, [theme]);
  });
  function toggleTheme() { themeStore.set(function (theme) { return isLight(theme) ? "dark" : "light"; }); }

  function reducedMotion() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function finePointer() { return window.matchMedia("(pointer: fine)").matches; }

  if (modeStore.get() === "boot" && !reducedMotion()) {
    if (!session.get("booted")) root.setAttribute("data-startup", "");
    session.set("booted", "1");
  }
  var off = isHome && session.get("off") === "1";
  if (off) root.setAttribute("data-startup", "");
  if (isHome) window.addEventListener("pageshow", function (event) {
    if (event.persisted && session.get("off") === "1") location.reload();
  });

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
    // Posé ici et non dans le HTML, que tools/build_pages.py relit.
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }

  // Les raccourcis d’une touche n’agissent que dans leur composant (WCAG 2.1.4).
  function useKeys(target, handler) {
    useEvent(target, "keydown", function (event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (handler(event) !== false) event.preventDefault();
    });
  }

  function useNode(build) {
    var ref = useRef(null);
    if (!ref.current) ref.current = build();
    useEffect(function () {
      document.body.appendChild(ref.current);
      return function () { ref.current.remove(); };
    }, []);
    return ref.current;
  }

  function useTimeouts(plan) {
    useEffect(function () {
      var timers = plan().map(function (step) { return setTimeout(step[1], step[0]); });
      return function () { timers.forEach(clearTimeout); };
    }, []);
  }

  function open(component) {
    var app = mount(function () { component(function () { app.unmount(); }); });
  }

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

  function showOff() {
    var title = say2("Système éteint", "System off");
    var box = screenBox(title);
    var start = pushButton("button primary startup-power", say2("Recommencer l’expérience", "Restart the experience"));
    var canvas = element("canvas", "whales", "");
    canvas.setAttribute("aria-hidden", "true");
    var tools = element("div", "startup-tools", "");
    var label = element("span", "startup-tools-title", say2("commandes", "controls"));
    tools.setAttribute("role", "group");
    tools.setAttribute("aria-label", say2("Commandes", "Controls"));
    label.setAttribute("aria-hidden", "true");
    tools.appendChild(label);
    box.appendChild(canvas);
    box.appendChild(tools);
    showWhales(canvas, tools);
    document.title = title + " – Guillaume Sagot";
    start.addEventListener("click", function () {
      ["off", "booted", "mode", "setup"].forEach(session.remove);
      location.replace(location.pathname);
    });
    tools.appendChild(start);
    root.setAttribute("data-startup", "");
    document.body.appendChild(box);
    start.focus({ preventScroll: true });
  }

  // Tout écran animé de plus de 5 s doit pouvoir être passé (WCAG 2.2.2).
  function useSkip(box, finish) {
    useEvent(box, "keydown", function (event) {
      if (event.key === "Tab" || event.key === "Shift" || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      finish();
    });
    useEvent(box, "click", function () { finish(); });
  }

  function journal(title) {
    var box = screenBox(title);
    var log = element("pre", "startup-log", "");
    var skip = pushButton("button startup-skip", say2("Passer", "Skip"));
    log.lang = "en";
    log.setAttribute("aria-hidden", "true");
    box.append(skip, log);
    return { box: box, log: log, skip: skip };
  }

  // Sans WebGL2 ou si le module échoue, le fond uni et le bouton Recommencer restent.
  function showWhales(canvas, tools) {
    var still = reducedMotion() || session.get("refresh") === "off";
    import(WHALES).then(function (whales) {
      var scene = whales.start(canvas, { still: still });
      if (!scene || still) return;
      // Le jeu se pilote au clavier : pas de bouton sur un écran seulement tactile
      var fine = window.matchMedia("(pointer: fine)").matches;
      var pause = pushButton("button whales-pause", say2("Figer l’animation", "Freeze the animation"));
      var follow = pushButton("button whales-follow", say2("Suivre le curseur", "Follow the cursor"));
      var paused = false, following = false;
      follow.setAttribute("aria-pressed", "false");
      pause.addEventListener("click", function () {
        paused = !paused;
        scene.pause(paused);
        pause.textContent = paused ? say2("Reprendre l’animation", "Resume the animation") : say2("Figer l’animation", "Freeze the animation");
      });
      follow.addEventListener("click", function () {
        following = !following;
        scene.follow(following);
        follow.setAttribute("aria-pressed", String(following));
      });
      tools.appendChild(follow);
      tools.appendChild(pause);
      if (!fine) return;
      var play = pushButton("button whales-play", say2("Jouer", "Play"));
      tools.insertBefore(play, follow);
      play.addEventListener("click", function () {
        import(GAME).then(function (game) {
          if (following) follow.click();
          if (paused) pause.click();
          playWhales(scene, game, canvas.parentNode, tools, pause);
        }).catch(function () {});
      });
    }).catch(function () {});
  }

  // Partie en cours : flèches, Espace, Entrée pour rejouer, Échap pour quitter. Le cadre ne garde que Figer et Quitter.
  function playWhales(scene, game, box, tools, pause) {
    var KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", " ": "fire" };
    var held = {}, over = false;
    var hud = element("div", "game-hud", ""), score = element("p", "game-score", "");
    var help = element("p", "game-help", say2("Flèches : nager · Espace : tirer · Échap : quitter", "Arrows: swim · Space: shoot · Esc: quit"));
    var life = element("progress", "game-life", "");
    var quit = pushButton("button game-quit", say2("Quitter le jeu", "Quit the game"));
    var hidden = Array.prototype.filter.call(tools.querySelectorAll(".button"), function (el) { return el !== pause; });
    hud.tabIndex = -1;
    life.max = 100;
    life.setAttribute("aria-label", say2("Vie de la baleine", "Whale health"));
    hud.append(life, score, help);

    function show(state) {
      if (life.value !== state.hp) life.value = state.hp;
      var text = say2("Vie ", "Health ") + state.hp + " % · " + say2("Score ", "Score ") + state.score + " · " + say2("Vague ", "Wave ") + state.wave;
      if (score.textContent !== text) score.textContent = text;
      if (state.over === over) return;
      over = state.over;
      if (over) die(state);
    }
    // Fenêtre de mort : le focus reste sur la fenêtre, pour qu'un Espace encore tapé ne relance rien
    function die(state) {
      var modal = element("dialog", "confirm game-over", "");
      var title = element("h2", "confirm-title", say2("Vous êtes mort", "You are dead"));
      var again = pushButton("setup-choice game-again", say2("1) Recommencer", "1) Restart"));
      var leave = pushButton("setup-choice game-leave", say2("2) Quitter", "2) Quit"));
      title.id = "game-over-title";
      modal.tabIndex = -1;
      modal.setAttribute("aria-labelledby", title.id);
      modal.append(title, element("p", "", say2("Score ", "Score ") + state.score + " · " + say2("Vague ", "Wave ") + state.wave), again, leave);
      again.addEventListener("click", function () { modal.remove(); begin(); });
      leave.addEventListener("click", end);
      modal.addEventListener("cancel", function (event) { event.preventDefault(); end(); });
      modal.addEventListener("keydown", function (event) {
        if (event.key === "1") again.click();
        else if (event.key === "2") leave.click();
      });
      box.appendChild(modal);
      modal.showModal();
      modal.focus();
    }
    function begin() {
      held = {};
      over = false;
      scene.play(game, held, show);
      show(game.create());
      hud.focus();
    }
    function end() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", release);
      scene.quit();
      hud.remove();
      if (box.querySelector(".game-over")) box.querySelector(".game-over").remove();
      quit.remove();
      hidden.forEach(function (el) { el.hidden = false; });
      tools.querySelector(".whales-play").focus();
    }
    function release() { for (var name in held) held[name] = false; }
    function onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      var down = event.type === "keydown";
      // La fenêtre de mort gère ses propres touches
      if (over && down) return;
      if (down && event.key === "Escape") return end();
      // Sur un bouton, Espace et Entrée gardent leur rôle habituel
      var onButton = event.target.closest && event.target.closest("button");
      if (onButton && (event.key === " " || event.key === "Enter")) return;
      var name = KEYS[event.key];
      if (!name) return;
      event.preventDefault();
      held[name] = down;
    }

    hidden.forEach(function (el) { el.hidden = true; });
    tools.appendChild(quit);
    quit.addEventListener("click", end);
    pause.addEventListener("click", function refocus() { if (hud.isConnected) hud.focus(); else pause.removeEventListener("click", refocus); });
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", release);
    box.appendChild(hud);
    begin();
  }

  function runShutdown() {
    session.set("off", "1");
    if (reducedMotion()) return showOff();
    open(function Shutdown(close) {
      var view = useRef(null);
      var box = useNode(function () {
        view.current = journal(say2("Arrêt du système", "Shutting down"));
        return view.current.box;
      });
      // Écoute différée pour que le geste qui a confirmé ne passe pas l’arrêt aussitôt.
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
        return BOOT_LINES.map(function (entry, i) { return [i * 125 + (i % 4) * 40, function () { write(entry); }]; })
          .concat([[4000, function () { splash[1](true); }], [6500, finish]]);
      });
      useSkip(box, finish);
    });
  }

  function ThemeToggle(button) {
    var theme = useStore(themeStore);
    useEffect(function () { button.hidden = false; }, []);
    useEffect(function () { button.setAttribute("aria-pressed", String(isLight(theme))); }, [theme]);
    useEvent(button, "click", toggleTheme);
  }

  function Swatch(button) {
    var theme = useStore(themeStore), id = button.getAttribute("data-pick");
    useEffect(function () { button.setAttribute("aria-pressed", String(theme === id)); }, [theme]);
    useEvent(button, "click", function () { themeStore.set(id); });
  }

  function RefreshToggle(button) {
    var on = useState(function () { return session.get("refresh") !== "off"; });
    useEffect(function () {
      root.setAttribute("data-refresh", on[0] ? "on" : "off");
      button.setAttribute("aria-pressed", String(on[0]));
      button.hidden = false;
      if (!on[0]) return;
      // Le glitch est une rafale brève toutes les 6 s, pas une animation continue (voir « tear » dans le CSS).
      var end;
      var timer = setInterval(function () {
        if (document.hidden) return;
        root.setAttribute("data-glitch", "");
        end = setTimeout(function () { root.removeAttribute("data-glitch"); }, 500);
      }, 6000);
      return function () {
        clearInterval(timer);
        clearTimeout(end);
        root.removeAttribute("data-glitch");
      };
    }, [on[0]]);
    useEvent(button, "click", function () {
      session.set("refresh", on[0] ? "off" : "on");
      on[1](!on[0]);
    });
  }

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
    useEvent(panel, "click", function (event) {
      if (!event.target.closest(closeOn)) return;
      if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
      setOpen(false);
    });
  }

  // Un clic fige l’horloge, car un contenu qui change seul doit pouvoir s’arrêter (WCAG 2.2.2).
  function Clock(button) {
    function now() { return new Date().toTimeString().slice(0, 8); }
    var time = useState(now), frozen = useState(false);
    useEffect(function () { button.hidden = false; }, []);
    // Un réveil par seconde pile ; aucun quand l'horloge est figée ou l'onglet caché.
    useEffect(function () {
      if (frozen[0]) return;
      var timer;
      function tick() {
        time[1](now());
        timer = setTimeout(tick, 1000 - (Date.now() % 1000));
      }
      function visibility() {
        clearTimeout(timer);
        if (!document.hidden) tick();
      }
      visibility();
      document.addEventListener("visibilitychange", visibility);
      return function () {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", visibility);
      };
    }, [frozen[0]]);
    useEffect(function () {
      button.setAttribute("aria-pressed", String(frozen[0]));
      if (!frozen[0]) button.querySelector("time").textContent = time[0];
    }, [time[0], frozen[0]]);
    useEvent(button, "click", function () {
      time[1](now());
      frozen[1](!frozen[0]);
    });
  }

  // Rien ne doit rester caché sous les barres collées (WCAG 2.4.11).
  function Sizes() {
    useSize(document.querySelector(".site-header"), function (el) { return { "--topbar": el.offsetHeight }; });
    useSize(document.querySelector(".terminal"), function (el) { return { "--prompt": el.offsetHeight }; });
    useSize(document.querySelector(".site-footer"), function (footer) {
      var legal = footer.querySelector("p"), height = legal ? legal.offsetHeight : 0;
      var hidden = legal ? parseFloat(window.getComputedStyle(footer).getPropertyValue("--fold")) * height : 0;
      return { "--legal": height, "--footer": footer.offsetHeight - (hidden || 0) };
    });
  }

  function MailLink(link) {
    var fallback = useRef(link.getAttribute("href"));
    useEvent(link, "click", function () {
      link.setAttribute("href", "mailto:" + decode(link.getAttribute("data-mail")));
      setTimeout(function () { link.setAttribute("href", fallback.current); }, 0);
    });
  }

  function CopyButton(button) {
    var result = useState(null);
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

    var currentStore = createStore(null);
    var dashStore = createStore(null);
    var echo = null, typed = null, fromCommand = false;
    var history = [], cursor = 0, draft = "";

    function inTerminal() { return modeStore.get() === "terminal"; }
    function message(name, value) { return log.getAttribute("data-" + name).replace("{0}", function () { return value; }); }
    function say(text, quiet) {
      log.appendChild(element("p", quiet ? "visually-hidden" : "", text));
      while (log.childElementCount > 12) log.firstElementChild.remove();
    }

    // Des classes et non des attributs style, que la CSP refuse.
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

    document.querySelectorAll("article[data-company]").forEach(function (job) {
      var box = element("div", "company", "");
      box.setAttribute("aria-hidden", "true");
      box.appendChild(drawing(LOGOS[job.getAttribute("data-company")]));
      job.prepend(box);
    });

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

    var rows = [];
    function size(node) {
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
      window.history.replaceState(null, "", location.pathname + location.search);
      main.classList.remove("cleared");
      path.textContent = "~";
      dashStore.set({ row: rows[0], all: all });
      window.scrollTo(0, 0);
      rows[0].button.focus({ preventScroll: true });
    }

    function frozen(section) {
      var copy = section.cloneNode(true);
      copy.classList.remove("current");
      [copy].concat(Array.from(copy.querySelectorAll("*"))).forEach(function (el) {
        ["id", "aria-labelledby", "data-mail", "data-copy", "tabindex"].forEach(function (name) { el.removeAttribute(name); });
      });
      return copy;
    }
    function flush() {
      var current = currentStore.get();
      if (current) {
        past.append(echo, frozen(current));
        echo = null;
        currentStore.set(null);
      }
      // Les annonces masquées restent, car hashchange arrive après elles.
      log.querySelectorAll("p:not(.visually-hidden)").forEach(function (p) { past.appendChild(p); });
      while (past.querySelectorAll(":scope > section").length > 4 || past.childElementCount > 40) past.firstElementChild.remove();
    }
    function wipe() {
      flush();
      past.replaceChildren();
    }

    function showFromHash(moveFocus) {
      dashStore.set(null);
      var named = location.hash.length > 1;
      var target = named ? document.getElementById(location.hash.slice(1)) : null;
      var section = target && target.closest("main > section");
      // Un fragment inconnu, comme le lien d’évitement, ne change rien.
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
    function home() {
      wipe();
      main.classList.remove("cleared");
      go("", null);
      window.scrollTo(0, 0);
    }

    function setMode(mode) {
      modeStore.set(mode);
      showFromHash(false);
      if (mode === "terminal" && finePointer()) return input.focus();
      var target = mode === "simple" && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      var heading = target && target.querySelector("h2, h3");
      if (heading) heading.scrollIntoView({ block: "nearest" });
      focusOn(heading || document.querySelector("h1"));
    }

    function Prompt() {
      var text = useState(""), line = text[0];
      var ghost = prompt.querySelector(".ghost");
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
          block.current.style.setProperty("--spacing", (parseFloat(window.getComputedStyle(input).letterSpacing) || 0) + "px");
          block.current.style.setProperty("--scroll", input.scrollLeft + "px");
        });
      }
      useEffect(function () {
        input.parentNode.appendChild(block.current);
        input.classList.add("has-cursor");
      }, []);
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
      // Tab n’est jamais intercepté, pour éviter tout piège au clavier.
      useEvent(input, "keydown", function (event) {
        if (event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
          var key = event.key.toLowerCase();
          if (key === "l") {
            event.preventDefault();
            clear();
          } else if (key === "c" && input.selectionStart === input.selectionEnd && !String(window.getSelection())) {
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

    function launch(command) {
      entry.clear();
      run(command);
      if (dashStore.get() || document.querySelector("dialog[open]")) return;
      if (finePointer()) input.focus({ preventScroll: true });
      else fromCommand = false;
    }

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

    function clear() {
      dashStore.set(null);
      wipe();
      main.classList.add("cleared");
      prompt.classList.remove("failed");
      log.querySelectorAll("p").forEach(function (p) { p.remove(); });
      say(log.getAttribute("data-cleared"), true);
      window.scrollTo(0, 0);
    }

    // Les identifiants diffèrent d’une langue à l’autre, d’où la correspondance par rang.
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
        return say(log.getAttribute("data-" + (isLight(themeStore.get()) ? "light" : "dark")));
      }
      if (command.type === "lang") return switchLanguage(command.value);
      if (command.type === "help") return open(Manual);
      if (command.type === "shutdown") return confirmShutdown();
      else if (command.type === "linkedin") location.href = document.querySelector('a[href*="linkedin.com"]').getAttribute("href");
      else if (command.type === "email") location.href = "mailto:" + decode(document.querySelector("[data-mail]").getAttribute("data-mail"));
      else say(message("unknown", text));
      log.lastElementChild.scrollIntoView({ block: "nearest" });
    }

    function SetupWizard() {
      var steps = Array.from(document.querySelectorAll(".setup-step"));
      var state = useState(function () { return { step: ["theme", "mode"].indexOf(session.get("setup")) >= 0 ? session.get("setup") : "lang", chosen: false }; });
      useEffect(function () {
        steps.forEach(function (s) {
          s.hidden = s.getAttribute("data-step") !== state[0].step;
          if (state[0].chosen) s.classList.add("now");
        });
      }, [state[0]]);
      function show(step) {
        state[1]({ step: step, chosen: true });
        session.set("setup", step);
        var target = document.querySelector('.setup-step[data-step="' + step + '"]');
        (target.querySelector('[aria-current="true"]') || target.querySelector("button")).focus({ preventScroll: true });
      }
      // Le thème en cours est préselectionné dans la liste.
      var theme = useStore(themeStore);
      useEffect(function () {
        document.querySelectorAll("[data-theme-pick]").forEach(function (b) {
          if (b.getAttribute("data-theme-pick") === theme) b.setAttribute("aria-current", "true");
          else b.removeAttribute("aria-current");
        });
      }, [theme]);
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
          if (button.getAttribute("data-lang") === root.lang.slice(0, 2)) return show("theme");
          session.set("setup", "theme");
          location.href = document.querySelector(".lang-switch a").getAttribute("href");
        });
      });
      document.querySelectorAll("[data-theme-pick]").forEach(function (button) {
        useEvent(button, "click", function () {
          themeStore.set(button.getAttribute("data-theme-pick"));
          show("mode");
        });
      });
      document.querySelectorAll("[data-back]").forEach(function (button) {
        useEvent(button, "click", function () { show(button.getAttribute("data-back")); });
      });
    }

    function Controls() {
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
      document.querySelectorAll("[data-run]").forEach(function (button) {
        useEvent(button, "click", function () { launch(button.getAttribute("data-run")); });
      });
      useEvent(document, "click", function (event) {
        var link = event.target.closest("a");
        // Recliquer la section courante ne déclenche pas hashchange.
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
          if (mode === "terminal" && button.classList.contains("setup-choice")) run("tree all");
        });
      });
      useEvent(window, "hashchange", function () {
        showFromHash(!fromCommand);
        if (fromCommand && inTerminal()) input.focus({ preventScroll: true });
        fromCommand = false;
      });
    }

    var entry = mount(Prompt).value;
    if (inTerminal() && !location.hash && finePointer()) input.focus({ preventScroll: true });
    mount(Controls);
    mount(SetupWizard);
    mount(Dashboard);
    mount(View);
    showFromHash(false);
  }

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
    attach("[data-pick]", Swatch);
    attach(".refresh-toggle", RefreshToggle);
    attach(".menu-button", function (button) { Disclosure(button, document.getElementById("menu"), "a"); });
    attach(".settings-button", function (button) { Disclosure(button, document.getElementById("settings"), "[data-run]"); });
    attach(".top-clock", Clock);
    mount(Sizes);
    attach("[data-mail]", MailLink);
    attach("[data-copy]", CopyButton);
  });
})();
