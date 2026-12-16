// Scène WebGL2 de l'écran d'arrêt : un groupe de baleines bleues faites de milliers de filaments lumineux.

const LENGTH = 8;
const STRANDS = 110;
const STEPS = 48;
const STRIDE = 7;
const RADIUS = 0.68;

// Station le long du corps : t (0 au nez, 1 à la queue), demi-hauteur, demi-largeur.
const PROFILE = [
  [0, 0, 0], [0.03, 0.3, 0.34], [0.1, 0.62, 0.78], [0.22, 0.86, 1], [0.38, 0.94, 1],
  [0.55, 0.8, 0.86], [0.72, 0.5, 0.54], [0.86, 0.26, 0.28], [0.95, 0.14, 0.2], [1, 0.1, 0.16],
];

const POD = [
  { at: [5, 0.2, 3], scale: 1.05 },
  { at: [-2.4, 2.4, -2], scale: 0.85 },
  { at: [-3.6, -2.6, 1], scale: 0.95 },
  { at: [-8.2, 3.4, -6], scale: 0.75 },
  { at: [-9.4, -1.2, 2], scale: 0.9 },
  { at: [0.4, -4.6, -4], scale: 0.7 },
  { at: [-13, 0.8, -3], scale: 0.8 },
];

// Durée (s) pour que le fond passe de clair à très foncé
const DARKEN = 120;
const FRAME = 1000 / 30;
const POINTER_GAP = 1000 / 15;
const MAX_SPEED = 2.2;

const darkness = (seconds) => Math.min(1, Math.max(0, seconds / DARKEN));
// Pas de poursuite lissé, vitesse plafonnée : jamais de dépassement de la cible
const chase = ([x, y], [tx, ty], dt, rate, max) => {
  const [vx, vy] = [(tx - x) * rate, (ty - y) * rate];
  const scale = Math.min(1, max / (Math.hypot(vx, vy) || 1));
  return [x + vx * scale * dt, y + vy * scale * dt];
};

const positionAt = (t) => LENGTH * (0.5 - t);
const rand = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const section = (t) => {
  const k = PROFILE.findIndex(([u]) => u >= t);
  if (k <= 0) return PROFILE[0].slice(1);
  const [[t0, h0, w0], [t1, h1, w1]] = [PROFILE[k - 1], PROFILE[k]];
  const f = (t - t0) / (t1 - t0), e = f * f * (3 - 2 * f);
  return [h0 + (h1 - h0) * e, w0 + (w1 - w0) * e];
};

// Chaque baleine est un faisceau de filaments (segments de droite par paires)
const model = () => {
  const out = [];
  const segment = (a, b, color) => [a, b].forEach(([x, y, z]) => out.push(x, y, z, Math.min(1.15, Math.max(0, 0.5 - x / LENGTH)), ...color));
  const shade = (n) => [0.03 + 0.1 * rand(n), 0.12 + 0.2 * rand(n + 9), 0.4 + 0.25 * rand(n + 17)];
  for (let s = 0; s < STRANDS; s++) {
    const turn = (Math.PI * 2 * s) / STRANDS, depth = 0.8 + 0.2 * rand(s);
    const color = shade(s);
    const at = (t) => {
      const [high, wide] = section(t), a = turn + 0.9 * t;
      return [positionAt(t), high * RADIUS * depth * Math.sin(a), wide * RADIUS * depth * Math.cos(a)];
    };
    for (let k = 0; k < STEPS; k++) segment(at(k / STEPS), at((k + 1) / STEPS), color);
  }
  // Nageoires : faisceaux de filaments partant de la racine vers le bord
  const fan = (root, from, to, lines, n) => {
    for (let k = 0; k <= lines; k++) {
      const f = k / lines, edge = from.map((v, i) => v + (to[i] - v) * f);
      segment(root, edge, shade(n + k));
    }
  };
  const tail = positionAt(1);
  [-1, 1].forEach((side, n) => {
    fan([tail + 0.3, 0, side * 0.1], [tail + 0.5, 0, side * 0.2], [tail - 0.55, 0, side * 1.35], 30, 100 + n * 40);
    fan([tail - 0.15, 0, side * 0.05], [tail - 0.55, 0, side * 1.35], [tail - 0.15, 0, 0], 14, 200 + n * 40);
    const root = positionAt(0.25);
    fan([root + 0.2, -0.3, side * 0.5], [root + 0.5, -0.2, side * 0.7], [root - 1, -0.8, side * 1.9], 24, 300 + n * 40);
    fan([root - 0.3, -0.2, side * 0.7], [root - 1, -0.8, side * 1.9], [root - 0.3, -0.2, side * 0.7], 1, 400 + n);
  });
  fan([positionAt(0.72), 0.45, 0], [positionAt(0.72), 0.3, 0], [positionAt(0.82), 0.78, 0], 10, 500);
  return { data: new Float32Array(out), stride: STRIDE, count: out.length / STRIDE };
};

// ---- Rendu ----

const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const identity = () => Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
const translate = (x, y, z) => Object.assign(identity(), { 12: x, 13: y, 14: z });
const scaling = (s) => Object.assign(identity(), { 0: s, 5: s, 10: s });
const turnX = (a) => Object.assign(identity(), { 5: Math.cos(a), 6: Math.sin(a), 9: -Math.sin(a), 10: Math.cos(a) });
const turnY = (a) => Object.assign(identity(), { 0: Math.cos(a), 2: -Math.sin(a), 8: Math.sin(a), 10: Math.cos(a) });
const turnZ = (a) => Object.assign(identity(), { 0: Math.cos(a), 1: Math.sin(a), 4: -Math.sin(a), 5: Math.cos(a) });
const perspective = (fov, aspect, near, far) => {
  const f = 1 / Math.tan(fov / 2);
  return Float32Array.of(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0);
};
const WHALE_VERTEX = `#version 300 es
in vec4 aPos; in vec3 aColor;
uniform mat4 uViewProj, uModel; uniform float uTime, uPhase;
out vec3 vWorld, vColor; out float vT;
void main() {
vec3 p = aPos.xyz; float t = aPos.w; vT = t;
p.y += sin(t * 5.0 - uTime * 1.6 + uPhase) * 0.9 * t * t;
vec4 world = uModel * vec4(p, 1.0);
vWorld = world.xyz; vColor = aColor;
gl_Position = uViewProj * world;
}`;
const WHALE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vWorld, vColor; in float vT; uniform vec3 uCamera; uniform float uTime; uniform float uGlow; uniform float uDark;
out vec4 color;
void main() {
float seed = vColor.r * 40.0;
float wave = pow(0.5 + 0.5 * sin(vT * 9.0 - uTime * 2.4 + seed), 5.0);
float shimmer = 0.5 + 0.5 * sin(uTime * 3.0 + seed * 3.0);
vec3 hue = 0.5 + 0.5 * cos(6.2832 * (vT * 0.5 - uTime * 0.05 + seed * 0.02 + vec3(0.0, 0.33, 0.67)));
float fog = smoothstep(18.0, 60.0, length(vWorld - uCamera)) * 0.5;
if (uGlow > 0.5) { color = vec4(mix(hue, vec3(1.0), 0.3), wave * (0.12 + 0.28 * shimmer) * (1.0 + 0.7 * uDark) * (1.0 - fog)); return; }
color = vec4(mix(mix(vColor * (0.8 + 0.9 * uDark), hue, wave * 0.4 + 0.1 * uDark), vec3(0.55, 0.4, 1.0), fog), 0.8 + 0.2 * shimmer);
}`;
const SKY_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
gl_Position = vec4(vUv * 2.0 - 1.0, 0.9999, 1.0);
}`;
const SKY_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv; uniform float uTime, uDark; out vec4 color;
void main() {
float wave = 0.2 * sin((vUv.x * 1.1 + vUv.y * 0.7) * 6.0 - uTime * 0.7) + 0.1 * sin(vUv.x * 11.0 + vUv.y * 3.0 + uTime * 0.45);
float g = clamp(vUv.x * 0.4 + (1.0 - vUv.y) * 0.5 + wave + 0.1, 0.0, 1.0);
vec3 light = vec3(0.5, 0.83, 1.0), violet = vec3(0.55, 0.4, 1.0), mauve = vec3(0.88, 0.55, 1.0);
vec3 c = g < 0.5 ? mix(light, violet, g * 2.0) : mix(violet, mauve, (g - 0.5) * 2.0);
float rays = pow(max(0.0, sin(vUv.x * 420.0 + sin(vUv.y * 9.0 + uTime * 0.2) * 8.0)), 24.0) * (0.4 + 0.6 * sin(vUv.y * 5.0 + vUv.x * 3.0 + uTime * 0.3));
color = vec4((c + rays * 0.07 * vec3(0.7, 0.9, 1.0)) * (1.0 - 0.94 * uDark), 1.0);
}`;
const SPARK_VERTEX = `#version 300 es
in vec3 aSeed; uniform float uTime, uScale;
out float vTwinkle; out vec3 vTint;
void main() {
float x = fract(aSeed.x - uTime * 0.015 * (0.4 + aSeed.z)) * 2.0 - 1.0;
float y = fract(aSeed.y + uTime * 0.01 * (0.3 + aSeed.x)) * 2.0 - 1.0 + 0.05 * sin(uTime * 0.7 + aSeed.x * 20.0);
vTwinkle = 0.5 + 0.5 * sin(uTime * 1.8 + aSeed.y * 60.0);
vTint = 0.55 + 0.45 * cos(6.2832 * (aSeed.z * 1.3 + vec3(0.0, 0.33, 0.67)));
gl_PointSize = (2.0 + 9.0 * aSeed.z * aSeed.z) * uScale * (0.7 + 0.5 * vTwinkle);
gl_Position = vec4(x, y, 0.5, 1.0);
}`;
const SPARK_FRAGMENT = `#version 300 es
precision mediump float; in float vTwinkle; in vec3 vTint; out vec4 color;
void main() {
float d = length(gl_PointCoord - 0.5) * 2.0;
color = vec4(mix(vTint, vec3(1.0), 0.45), smoothstep(1.0, 0.0, d) * (0.35 + 0.65 * vTwinkle));
}`;

// Chasseurs, lasers et tirs du jeu : triangles plats dans le plan de la baleine
const FLAT_VERTEX = `#version 300 es
in vec2 aPos; in vec4 aColor; uniform mat4 uViewProj; out vec4 vColor;
void main() { vColor = aColor; gl_Position = uViewProj * vec4(aPos, 0.0, 1.0); }`;
const FLAT_FRAGMENT = `#version 300 es
precision mediump float; in vec4 vColor; out vec4 color;
void main() { color = vColor; }`;

const compile = (gl, vertex, fragment) => {
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
};
const buffer = (gl, data) => {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  return b;
};
const attribute = (gl, program, name, size, stride, offset) => {
  const at = gl.getAttribLocation(program, name);
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
};

// still : une seule image, sans boucle (mouvement réduit)
const start = (canvas, { still = false } = {}) => {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const whaleProgram = compile(gl, WHALE_VERTEX, WHALE_FRAGMENT);
  const skyProgram = compile(gl, SKY_VERTEX, SKY_FRAGMENT);
  const sparkProgram = compile(gl, SPARK_VERTEX, SPARK_FRAGMENT);
  const flatProgram = compile(gl, FLAT_VERTEX, FLAT_FRAGMENT);
  const whale = model();
  let flatBuffer = null;
  const flatVao = gl.createVertexArray();
  gl.bindVertexArray(flatVao);
  flatBuffer = buffer(gl, new Float32Array(6));
  attribute(gl, flatProgram, "aPos", 2, 6, 0);
  attribute(gl, flatProgram, "aColor", 4, 6, 2);
  const sparks = new Float32Array(Array.from({ length: 520 * 3 }, (_, n) => rand(n * 0.731)));
  const vao = (setup) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); setup(); return v; };
  const whaleVao = vao(() => { buffer(gl, whale.data); attribute(gl, whaleProgram, "aPos", 4, STRIDE, 0); attribute(gl, whaleProgram, "aColor", 3, STRIDE, 4); });
  const sparkVao = vao(() => { buffer(gl, sparks); attribute(gl, sparkProgram, "aSeed", 3, 3, 0); });
  const emptyVao = vao(() => {});
  // Les emplacements d'uniformes sont fixes : on ne les redemande pas au GPU à chaque image
  const locations = new Map();
  const uniform = (program, name) => {
    let known = locations.get(program);
    if (!known) locations.set(program, (known = new Map()));
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    return known.get(name);
  };
  // Écart de chaque baleine à sa place de départ, cap et inclinaison lissés
  const swim = POD.map(() => ({ at: [0, 0], yaw: -0.32, pitch: 0 }));
  const pointer = { x: 0, y: 0, seen: false, last: 0 };
  let following = false, before = null, play = null;
  const onMove = (event) => {
    if (event.timeStamp - pointer.last < POINTER_GAP) return;
    const box = canvas.getBoundingClientRect();
    pointer.last = event.timeStamp;
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    pointer.seen = true;
  };

  const draw = (time, ratio) => {
    const { width, height } = canvas;
    const aspect = width / height;
    const rest = 21 * Math.max(1, 1 / aspect) ** 0.7;
    const dt = before === null ? 0 : Math.min(0.1, Math.max(0, time - before));
    before = time;
    // Jeu : la vue recule en deux secondes
    const k = play ? Math.min(1, play.game.time / 2) ** 2 * (3 - 2 * Math.min(1, play.game.time / 2)) : 0;
    const distance = rest + (Math.max(rest * 1.3, 46) - rest) * k;
    const half = distance * Math.tan(0.4);
    if (play && dt) {
      play.module.step(play.game, play.keys, dt, { w: half * aspect, h: half });
      play.onFrame(play.game);
    }
    const dark = Math.max(darkness(time), 0.85 * k);
    const narrow = Math.min(1, Math.max(0.45, aspect / 1.5));
    const viewProj = mul(perspective(0.8, aspect, 1, 200), translate(0, 0, -distance));
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(skyProgram);
    gl.uniform1f(uniform(skyProgram, "uTime"), time);
    gl.uniform1f(uniform(skyProgram, "uDark"), dark);
    gl.bindVertexArray(emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(sparkProgram);
    gl.uniform1f(uniform(sparkProgram, "uTime"), time);
    gl.uniform1f(uniform(sparkProgram, "uScale"), ratio);
    gl.bindVertexArray(sparkVao);
    gl.drawArrays(gl.POINTS, 0, sparks.length / 3);

    gl.useProgram(whaleProgram);
    gl.uniformMatrix4fv(uniform(whaleProgram, "uViewProj"), false, viewProj);
    gl.uniform3fv(uniform(whaleProgram, "uCamera"), [0, 0, distance]);
    gl.uniform1f(uniform(whaleProgram, "uTime"), time);
    gl.uniform1f(uniform(whaleProgram, "uDark"), dark);
    gl.bindVertexArray(whaleVao);
    const homes = POD.map((member) => [member.at[0] * narrow, member.at[1] / narrow ** 0.5]);
    const centre = [homes.reduce((a, h) => a + h[0], 0) / homes.length, homes.reduce((a, h) => a + h[1], 0) / homes.length];
    const goal = following && pointer.seen ? [pointer.x * half * aspect - centre[0], pointer.y * half - centre[1]] : [0, 0];
    swim.forEach((whale, i) => {
      const next = chase(whale.at, goal, dt, 0.35 + 0.06 * i, MAX_SPEED);
      const [vx, vy] = [(next[0] - whale.at[0]) / (dt || 1), (next[1] - whale.at[1]) / (dt || 1)];
      const ease = 1 - Math.exp(-dt * 1.6);
      if (Math.hypot(vx, vy) > 0.12) {
        whale.yaw += ((vx < 0 ? Math.PI + 0.32 : -0.32) - whale.yaw) * ease;
        whale.pitch += (Math.max(-0.5, Math.min(0.5, Math.atan2(vy, Math.abs(vx) + 0.3))) - whale.pitch) * ease;
      } else {
        whale.yaw += ((Math.cos(whale.yaw) < 0 ? Math.PI + 0.32 : -0.32) - whale.yaw) * ease;
        whale.pitch -= whale.pitch * ease;
      }
      whale.at = next;
    });
    // Une seule matrice par baleine et par image, réutilisée par les deux passes
    let placements = POD.map((member, i) => {
      const drift = [Math.sin(time * 0.21 + i) * 0.6, Math.sin(time * 0.33 + i * 2) * 0.5, Math.sin(time * 0.17 + i * 3) * 0.7];
      const [ox, oy] = swim[i].at, home = homes[i];
      return mul(translate(home[0] + ox + drift[0], home[1] + oy + drift[1], member.at[2] + drift[2]), mul(turnY(swim[i].yaw), mul(turnZ(swim[i].pitch + 0.06 * Math.sin(time * 0.4 + i)), scaling(member.scale))));
    });
    if (play) {
      const { game } = play, flee = (game.time / play.module.INTRO) ** 2;
      // La plus grosse (la première) passe aux flèches ; les autres filent derrière les bords
      const hero = mul(translate(game.x + homes[0][0] * (1 - k), game.y + homes[0][1] * (1 - k), POD[0].at[2] * (1 - k)),
        mul(turnZ(game.heading), mul(turnX(game.roll), mul(turnY(-0.25), scaling(POD[0].scale + (play.module.SCALE - POD[0].scale) * k)))));
      const others = flee < 1 ? POD.slice(1).map((member, i) => {
        const [hx, hy] = homes[i + 1], far = Math.hypot(hx, hy) || 1;
        return mul(translate(hx + (hx / far) * flee * 70, hy + (hy / far) * flee * 70, member.at[2]), mul(turnY(hx < 0 ? Math.PI : 0), scaling(member.scale)));
      }) : [];
      placements = [hero, ...others];
    }
    // Filaments bleus opaques d'abord, puis leur lueur additive
    [[gl.ONE_MINUS_SRC_ALPHA, 0], [gl.ONE, 1]].forEach(([blend, glow]) => {
      gl.blendFunc(gl.SRC_ALPHA, blend);
      gl.uniform1f(uniform(whaleProgram, "uGlow"), glow);
      placements.forEach((placed, i) => {
        gl.uniformMatrix4fv(uniform(whaleProgram, "uModel"), false, placed);
        gl.uniform1f(uniform(whaleProgram, "uPhase"), i * 1.7);
        gl.drawArrays(gl.LINES, 0, whale.count);
      });
    });
    if (!play) return;
    const flat = new Float32Array(play.module.geometry(play.game, time));
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(flatProgram);
    gl.uniformMatrix4fv(uniform(flatProgram, "uViewProj"), false, viewProj);
    gl.bindVertexArray(flatVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, flatBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flat, gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, flat.length / 6);
  };

  let clock = still ? 9 : 0, last = 0, paused = false, frame = 0, ratio = 1;
  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight)));
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (still || paused) draw(clock, ratio);
  };
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    if (last && now - last < FRAME - 2) return;
    clock += last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    draw(clock, ratio);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (!still) frame = requestAnimationFrame(loop);
  return {
    pause: (on) => {
      paused = on;
      cancelAnimationFrame(frame);
      last = 0;
      if (!on && !still) frame = requestAnimationFrame(loop);
    },
    follow: (on) => {
      following = on;
      window[on ? "addEventListener" : "removeEventListener"]("pointermove", onMove, { passive: true });
    },
    // module : game.js ; keys : touches tenues ; onFrame : affichage des points
    play: (module, keys, onFrame) => { play = { module, keys, onFrame, game: module.create() }; },
    quit: () => {
      play = null;
      swim.forEach((whale) => Object.assign(whale, { at: [0, 0], yaw: -0.32, pitch: 0 }));
    },
    stop: () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
};

export { model, start, darkness, chase, DARKEN, LENGTH, POD };
