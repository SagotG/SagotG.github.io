// Logos des technologies en art ASCII, affichés à côté de chaque expérience (décoratifs : le texte les cite déjà).
// 16 colonnes et 8 lignes au plus, glyphes présents dans la police : vérifié par tools/test_logos.mjs.
(function (global) {
  "use strict";
  function logo(name, lines) { return { name: name, art: lines.join("\n") }; }

  global.LOGOS = {
    angular: logo("Angular", [
      "     _.-\"-._",
      "  .-\"   ^   \"-.",
      "  |    / \\    |",
      "  |   / _ \\   |",
      "  \\  / ___ \\  /",
      "   \\/_/   \\_\\/",
      "    \"-._ _.-\"",
      "        \"",
    ]),
    react: logo("React", [
      "  .-.      .-.",
      "  \\  \\    /  /",
      " .-\\--\\--/--/-.",
      "(      (@)     )",
      " '-/--/--\\--\\-'",
      "  /  /    \\  \\",
      "  '-'      '-'",
    ]),
    typescript: logo("TypeScript", [
      "┌────────────┐",
      "│            │",
      "│            │",
      "│    ▀█▀ █▀▀ │",
      "│     █  ▀▀█ │",
      "│     ▀  ▀▀▀ │",
      "└────────────┘",
    ]),
    nestjs: logo("NestJS", [
      "     __/\\__",
      "   .'  /\\  '.",
      "  /   /  \\   \\",
      " |    NEST    |",
      "  \\          /",
      "   '.      .'",
      "     '----'",
    ]),
    spring: logo("Spring Boot", [
      "          __.|",
      "     .--''   |",
      "   .'    /   |",
      "  /    /    /",
      "  |  /     /",
      "  \\/___.-'",
      "  /",
    ]),
    azure: logo("Azure", [
      "      ▟██ ▄",
      "     ▟██▘ ▜▙",
      "    ▟██▘  ▐█▙",
      "   ▟██  ▄▄███▙",
      "  ▟██▘    ▀▀██▙",
      " ▝▀▀▘  ▀▀▀▀▀▀▀▘",
    ]),
    node: logo("Node.js", [
      "       _",
      "    .-' '-.",
      "  .'       '.",
      "  |  node   |",
      "  |    .js  |",
      "  '.       .'",
      "    '-._.-'",
    ]),
    go: logo("Go", [
      "",
      " ══  ▄▀▀▀  ▄▀▀▄",
      "═══  █ ▀█  █  █",
      "  ══ ▀▄▄▀  ▀▄▄▀",
    ]),
    postgresql: logo("PostgreSQL", [
      "    .---.---.",
      "   / o  |    \\",
      "  (     |  o  )",
      "   \\_   |   _/",
      "     |  |  |",
      "     |  |__/",
      "      \\__)",
    ]),
    docker: logo("Docker", [
      "       [_]",
      "  [_][_][_]",
      "  [_][_][_]   _",
      " ~~~~~~~~~~~~/ )",
      "  \\ o       _/",
      "   '.___.--'",
    ]),
  };
})(globalThis);
