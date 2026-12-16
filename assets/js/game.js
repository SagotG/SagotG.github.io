// Jeu « beat them all » : la baleine contre des vagues de chasseurs. Logique pure, sans DOM ni WebGL (rendu dans whales.js).

const INTRO = 2.5; // s : les autres baleines s'en vont et la vue recule
const SPEED = 12;
const RELOAD = 0.18;
const LASER_SPEED = 40;
const SHOT_SPEED = 10;
const LENGTH = 8; // longueur du modèle de whales.js
const SCALE = 0.65; // taille de la baleine en jeu
const HALF = (LENGTH * SCALE) / 2;
const BODY = 0.8;
const SHIP = 0.7;
const BURST = 0.45;
const HIT = 8; // % de vie perdu à chaque choc

const create = () => ({ time: 0, x: 0, y: 0, heading: 0, roll: 0, cooldown: 0, lasers: [], ships: [], shots: [], bursts: [], wave: 0, score: 0, hp: 100, over: false });

const mouth = (game) => [game.x + Math.cos(game.heading) * HALF, game.y + Math.sin(game.heading) * HALF];

const clamp = (v, max) => Math.max(-max, Math.min(max, v));
// distance du point (px, py) au segment a-b
const distance = (px, py, ax, ay, bx, by) => {
  const [dx, dy] = [bx - ax, by - ay];
  const f = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * f, py - ay - dy * f);
};
const whaleDistance = (game, x, y) => {
  const [mx, my] = mouth(game);
  return distance(x, y, mx, my, 2 * game.x - mx, 2 * game.y - my);
};

const burst = (game, ship, random) => game.bursts.push({ x: ship.x, y: ship.y, age: 0, seed: random() * 100 });

// Un chasseur par bord à tour de rôle : la vague vient de tous les côtés
const wave = (game, { w, h }, random) => {
  game.wave++;
  for (let i = 0; i < 2 + 2 * game.wave; i++) {
    const along = random() * 1.6 - 0.8, out = 2 + random() * 6;
    const [x, y] = [[w + out, h * along], [w * along, h + out], [-w - out, h * along], [w * along, -h - out]][i % 4];
    game.ships.push({ x, y, vx: 0, vy: 0, reload: 2 + random() * 3, phase: random() * 6.3, range: 7 + random() * 8, speed: 3.5 + random() * 3 });
  }
};

const step = (game, keys, dt, bounds, random = Math.random) => {
  if (game.over) return game;
  game.time += dt;
  const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  if (dx || dy) {
    const n = Math.hypot(dx, dy);
    game.x = clamp(game.x + (dx / n) * SPEED * dt, bounds.w - 1);
    game.y = clamp(game.y + (dy / n) * SPEED * dt, bounds.h - 1);
    const turn = Math.atan2(dy, dx) - game.heading;
    game.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 12));
  }
  // nage vers la gauche : la baleine roule sur elle-même pour garder le dos en haut
  game.roll += ((Math.cos(game.heading) < -0.1 ? Math.PI : 0) - game.roll) * (1 - Math.exp(-dt * 6));
  if (game.time < INTRO) return game;

  game.cooldown -= dt;
  if (keys.fire && game.cooldown <= 0) {
    game.cooldown = RELOAD;
    const [x, y] = mouth(game);
    game.lasers.push({ x, y, dx: Math.cos(game.heading), dy: Math.sin(game.heading) });
  }
  if (!game.ships.length) wave(game, bounds, random);

  game.ships.forEach((ship) => {
    if (ship.frozen) return;
    const [tx, ty] = [game.x - ship.x, game.y - ship.y], far = Math.hypot(tx, ty) || 1;
    // approche jusqu'à sa distance de tir, puis tourne autour
    const near = far < ship.range;
    ship.vx = ((near ? -ty * 0.5 : tx) / far) * ship.speed;
    ship.vy = ((near ? tx * 0.5 : ty) / far) * ship.speed;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
  });
  game.ships.forEach((ship) => {
    ship.reload -= dt;
    if (ship.reload > 0 || Math.abs(ship.x) > bounds.w || Math.abs(ship.y) > bounds.h) return;
    ship.reload = 2 + random() * 2;
    const [tx, ty] = [game.x - ship.x, game.y - ship.y], far = Math.hypot(tx, ty) || 1;
    game.shots.push({ x: ship.x, y: ship.y, vx: (tx / far) * SHOT_SPEED, vy: (ty / far) * SHOT_SPEED });
  });

  game.lasers = game.lasers.filter((laser) => {
    const [ox, oy] = [laser.x, laser.y];
    laser.x += laser.dx * LASER_SPEED * dt;
    laser.y += laser.dy * LASER_SPEED * dt;
    const hit = game.ships.findIndex((s) => distance(s.x, s.y, ox, oy, laser.x, laser.y) < SHIP);
    if (hit >= 0) {
      burst(game, game.ships[hit], random);
      game.ships.splice(hit, 1);
      game.score++;
      return false;
    }
    return Math.abs(laser.x) < bounds.w + 2 && Math.abs(laser.y) < bounds.h + 2;
  });
  game.shots = game.shots.filter((shot) => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (whaleDistance(game, shot.x, shot.y) < BODY) { game.hp -= HIT; return false; }
    return Math.abs(shot.x) < bounds.w + 2 && Math.abs(shot.y) < bounds.h + 2;
  });
  game.ships = game.ships.filter((ship) => {
    if (whaleDistance(game, ship.x, ship.y) >= BODY) return true;
    burst(game, ship, random);
    game.hp -= HIT;
    return false;
  });
  game.bursts = game.bursts.filter((b) => (b.age += dt) < BURST);
  if (game.hp <= 0) { game.hp = 0; game.over = true; }
  return game;
};

// ---- Géométrie : triangles [x, y, r, g, b, a] ----

// chasseur : un triangle dont la pointe (+x) vise la baleine (unités : rayon 1)
const SHIP_SHAPE = [[1.5, 0], [-0.9, 1.05], [-0.9, -1.05]];
// du halo large et translucide au cœur vif : [taille, vert et bleu, opacité]
const GLOW = [[2, 0, 0.1], [1.45, 0.05, 0.25], [1, 0.08, 1], [0.45, 0.45, 1]];

const geometry = (game, time) => {
  const out = [];
  const line = (ax, ay, bx, by, width, color) => {
    const n = Math.hypot(bx - ax, by - ay) || 1, ox = ((ay - by) / n) * width / 2, oy = ((bx - ax) / n) * width / 2;
    [[ax + ox, ay + oy], [ax - ox, ay - oy], [bx + ox, by + oy], [bx + ox, by + oy], [ax - ox, ay - oy], [bx - ox, by - oy]]
      .forEach(([x, y]) => out.push(x, y, ...color));
  };
  game.ships.forEach((ship) => {
    const angle = Math.atan2(game.y - ship.y, game.x - ship.x), cos = Math.cos(angle) * SHIP, sin = Math.sin(angle) * SHIP;
    // brillance pulsée, environ un cycle par seconde (sous le seuil des 3 éclairs)
    const shine = 0.5 + 0.5 * Math.sin(time * 6 + ship.phase);
    GLOW.forEach(([size, tint, alpha]) => {
      const pale = tint + 0.2 * shine * (alpha === 1 ? 1 : 0), opacity = alpha === 1 ? 1 : alpha * (0.6 + 0.8 * shine);
      SHIP_SHAPE.forEach(([x, y]) => out.push(ship.x + (x * cos - y * sin) * size, ship.y + (x * sin + y * cos) * size, 1, pale, pale, opacity));
    });
  });
  game.lasers.forEach((l) => {
    line(l.x - l.dx * 2, l.y - l.dy * 2, l.x, l.y, 0.55, [0.1, 1, 0.3, 0.35]);
    line(l.x - l.dx * 2, l.y - l.dy * 2, l.x, l.y, 0.2, [0.75, 1, 0.8, 1]);
  });
  game.shots.forEach((s) => {
    const n = Math.hypot(s.vx, s.vy) || 1;
    line(s.x - (s.vx / n) * 0.9, s.y - (s.vy / n) * 0.9, s.x, s.y, 0.32, [1, 0.12, 0.15, 1]);
  });
  // mini glitch : barres décalées rouge, cyan et blanc, redistribuées toutes les 60 ms
  game.bursts.forEach((b) => {
    const tick = Math.floor(b.age / 0.06), spread = 1 + b.age * 4, fade = 1 - b.age / BURST;
    for (let i = 0; i < 14; i++) {
      const r = (k) => { const v = Math.sin((b.seed + i * 7.1 + tick * 13.7 + k) * 91.3) * 43758.5453; return v - Math.floor(v) - 0.5; };
      const x = b.x + r(1) * 2.5 * spread, y = b.y + r(2) * 2 * spread;
      line(x, y, x + 0.4 + Math.abs(r(3)) * 2.4, y, 0.12 + Math.abs(r(4)) * 0.5, [[1, 0.1, 0.25, fade], [0.1, 0.95, 1, fade], [1, 1, 1, fade]][i % 3]);
    }
  });
  return out;
};

export { create, step, geometry, mouth, INTRO, SCALE, LENGTH };
