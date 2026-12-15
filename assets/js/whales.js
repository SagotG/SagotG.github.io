// Scène WebGL2 de l'écran d'arrêt : un groupe de baleines bleues en low poly, sur un fond néon.

const LENGTH = 8;
const SIDES = 8;
const STRIDE = 7;
const RADIUS = 0.68;
const DOT = [LENGTH * 0.3, 0.55, 0];

// Station le long du corps : t (0 au nez, 1 à la queue), demi-hauteur, demi-largeur.
const PROFILE = [
  [0, 0, 0], [0.03, 0.3, 0.34], [0.1, 0.62, 0.78], [0.22, 0.86, 1], [0.38, 0.94, 1],
  [0.55, 0.8, 0.86], [0.72, 0.5, 0.54], [0.86, 0.26, 0.28], [0.95, 0.14, 0.2], [1, 0.1, 0.16],
];
const BACK = [0.04, 0.1, 0.42];
const BELLY = [0.12, 0.27, 0.6];
const FIN = [0.07, 0.17, 0.5];

const POD = [
  { leader: true, at: [5, 0.2, 3], scale: 1.05 },
  { at: [-2.4, 2.4, -2], scale: 0.85 },
  { at: [-3.6, -2.6, 1], scale: 0.95 },
  { at: [-8.2, 3.4, -6], scale: 0.75 },
  { at: [-9.4, -1.2, 2], scale: 0.9 },
  { at: [0.4, -4.6, -4], scale: 0.7 },
  { at: [-13, 0.8, -3], scale: 0.8 },
];

const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const smooth = (lo, hi, v) => {
  const f = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return f * f * (3 - 2 * f);
};
const positionAt = (t) => LENGTH * (0.5 - t);

const model = () => {
  const out = [];
  const push = (x, y, z, t, color) => out.push(x, y, z, t, ...color);
  const ring = ([t, high, wide]) => Array.from({ length: SIDES }, (_, k) => {
    const a = (Math.PI * 2 * (k + 0.5)) / SIDES;
    return [positionAt(t), high * RADIUS * Math.sin(a), wide * RADIUS * Math.cos(a), t, mix(BELLY, BACK, smooth(-0.5, 0.6, Math.sin(a)))];
  });
  const rings = PROFILE.map(ring);
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < SIDES; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % SIDES], rings[i + 1][(k + 1) % SIDES], rings[i + 1][k]];
      [a, b, c, a, c, d].forEach(([x, y, z, t, color]) => push(x, y, z, t, color));
    }
  }
  // Triangles plats vus des deux côtés : nageoires, caudale, dorsale
  const flat = (points) => {
    [points, [...points].reverse()].forEach((side) => side.forEach(([x, y, z]) => push(x, y, z, Math.min(1.15, 0.5 - x / LENGTH), FIN)));
  };
  const tail = positionAt(1);
  [-1, 1].forEach((s) => {
    flat([[tail + 0.5, 0, s * 0.12], [tail - 0.55, 0, s * 1.35], [tail - 0.15, 0, 0]]);
    const root = positionAt(0.25);
    flat([[root + 0.5, -0.2, s * 0.7], [root - 0.3, -0.2, s * 0.7], [root - 1, -0.8, s * 1.9]]);
  });
  flat([[tail - 0.1, 0, -0.12], [tail - 0.1, 0, 0.12], [tail - 0.15, 0, 0]]);
  flat([[positionAt(0.72), 0.3, 0], [positionAt(0.79), 0.3, 0], [positionAt(0.82), 0.78, 0]]);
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
const turnY = (a) => Object.assign(identity(), { 0: Math.cos(a), 2: -Math.sin(a), 8: Math.sin(a), 10: Math.cos(a) });
const turnZ = (a) => Object.assign(identity(), { 0: Math.cos(a), 1: Math.sin(a), 4: -Math.sin(a), 5: Math.cos(a) });
const perspective = (fov, aspect, near, far) => {
  const f = 1 / Math.tan(fov / 2);
  return Float32Array.of(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0);
};
const apply = (m, [x, y, z]) => {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w];
};

const WHALE_VERTEX = `#version 300 es
in vec4 aPos; in vec3 aColor;
uniform mat4 uViewProj, uModel; uniform float uTime, uPhase;
out vec3 vWorld, vColor;
void main() {
vec3 p = aPos.xyz; float t = aPos.w;
p.y += sin(t * 5.0 - uTime * 1.6 + uPhase) * 0.9 * t * t;
vec4 world = uModel * vec4(p, 1.0);
vWorld = world.xyz; vColor = aColor;
gl_Position = uViewProj * world;
}`;
const WHALE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vWorld, vColor; uniform vec3 uCamera; uniform float uTime;
out vec4 color;
void main() {
vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
vec3 view = normalize(uCamera - vWorld);
float diffuse = dot(n, normalize(vec3(-0.4, 0.8, 0.5))) * 0.5 + 0.5;
float rim = pow(1.0 - abs(dot(n, view)), 2.2);
vec3 neon = mix(vec3(0.1, 0.9, 1.0), vec3(1.0, 0.2, 0.95), clamp(vWorld.x * 0.04 + 0.5 + 0.3 * sin(uTime * 0.3), 0.0, 1.0));
vec3 lit = vColor * (0.22 + 0.9 * diffuse) + neon * rim * 1.25;
float fog = smoothstep(18.0, 60.0, length(vWorld - uCamera)) * 0.5;
color = vec4(mix(lit, vec3(0.55, 0.4, 1.0), fog), 1.0);
}`;
const FLAT_VERTEX = `#version 300 es
in vec2 aPos; in vec3 aColor; uniform float uTime, uAlpha;
out vec4 vColor;
void main() {
float seed = aColor.r + aColor.g * 7.0 + aColor.b * 13.0;
vColor = vec4(aColor * (1.0 + 0.05 * sin(uTime * 0.5 + seed * 40.0)), uAlpha);
gl_Position = vec4(aPos, 0.9999, 1.0);
}`;
const FLAT_FRAGMENT = `#version 300 es
precision mediump float; in vec4 vColor; out vec4 color;
void main() { color = vColor; }`;
const SPARK_VERTEX = `#version 300 es
in vec3 aSeed; uniform float uTime, uScale;
out float vTwinkle;
void main() {
float x = fract(aSeed.x - uTime * 0.012 * (0.4 + aSeed.z)) * 2.0 - 1.0;
float y = aSeed.y * 2.0 - 1.0 + 0.03 * sin(uTime * 0.7 + aSeed.x * 20.0);
vTwinkle = 0.55 + 0.45 * sin(uTime * 1.3 + aSeed.y * 60.0);
gl_PointSize = (1.5 + 3.0 * aSeed.z) * uScale;
gl_Position = vec4(x, y, 0.5, 1.0);
}`;
const SPARK_FRAGMENT = `#version 300 es
precision mediump float; in float vTwinkle; out vec4 color;
void main() {
float d = length(gl_PointCoord - 0.5) * 2.0;
color = vec4(0.75, 0.95, 1.0, smoothstep(1.0, 0.0, d) * vTwinkle * 0.8);
}`;
const BEAM_VERTEX = `#version 300 es
in vec2 aPos; in vec3 aUv; out vec3 vUv;
void main() { vUv = aUv; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const BEAM_FRAGMENT = `#version 300 es
precision mediump float; in vec3 vUv; uniform float uTime, uPulse; out vec4 color;
void main() {
if (vUv.z > 0.5) {
  float r = length(vUv.xy);
  float core = smoothstep(0.22, 0.0, r), glow = exp(-r * r * 7.0);
  color = vec4(mix(vec3(1.0, 0.08, 0.2), vec3(1.0, 0.9, 0.9), core), clamp(glow * uPulse + core, 0.0, 1.0));
} else {
  float across = vUv.y, along = vUv.x;
  float line = exp(-across * across * 40.0) + 0.35 * exp(-across * across * 4.0);
  float travel = 0.78 + 0.22 * sin(along * 14.0 - uTime * 1.5);
  color = vec4(1.0, 0.18 + 0.3 * along, 0.4, line * travel * mix(0.35, 0.95, along));
}
}`;

// Fond low poly : une grille de sommets décalés, chaque triangle d'une teinte plate
const backdrop = (aspect) => {
  const ROWS = 11, COLS = Math.min(22, Math.max(6, Math.round(ROWS * aspect * 1.15)));
  const rand = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const light = [0.5, 0.83, 1], violet = [0.55, 0.4, 1], mauve = [0.88, 0.55, 1];
  const grid = Array.from({ length: (COLS + 1) * (ROWS + 1) }, (_, n) => {
    const [i, j] = [n % (COLS + 1), Math.floor(n / (COLS + 1))];
    const edge = i === 0 || j === 0 || i === COLS || j === ROWS;
    return [(i / COLS) * 2 - 1 + (edge ? 0 : (rand(n) - 0.5) * 0.09), 1 - (j / ROWS) * 2 + (edge ? 0 : (rand(n + 400) - 0.5) * 0.14)];
  });
  const at = (i, j) => grid[j * (COLS + 1) + i];
  const fill = [], lines = [];
  const tint = ([x, y], n) => {
    const g = Math.min(1, Math.max(0, (x * 0.5 + 0.5) * 0.45 + (0.5 - y * 0.5) * 0.55));
    const base = g < 0.5 ? mix(light, violet, g * 2) : mix(violet, mauve, (g - 0.5) * 2);
    return base.map((v) => Math.min(1, v * (0.9 + rand(n) * 0.2)));
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      (((i + j) % 2) ? [[a, b, d], [b, c, d]] : [[a, b, c], [a, c, d]]).forEach((tri, k) => {
        const centre = [(tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3];
        const color = tint(centre, (j * COLS + i) * 2 + k);
        tri.forEach((p) => fill.push(...p, ...color));
        tri.forEach((p, m) => lines.push(...p, 0.55, 0.9, 1, ...tri[(m + 1) % 3], 0.55, 0.9, 1));
      });
    }
  }
  return { fill: new Float32Array(fill), lines: new Float32Array(lines) };
};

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
  const flatProgram = compile(gl, FLAT_VERTEX, FLAT_FRAGMENT);
  const sparkProgram = compile(gl, SPARK_VERTEX, SPARK_FRAGMENT);
  const beamProgram = compile(gl, BEAM_VERTEX, BEAM_FRAGMENT);
  const whale = model();
  let sky = backdrop(1.78);
  const sparks = new Float32Array(Array.from({ length: 160 * 3 }, (_, n) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); }));
  const vao = (setup) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); setup(); return v; };
  const whaleVao = vao(() => { buffer(gl, whale.data); attribute(gl, whaleProgram, "aPos", 4, STRIDE, 0); attribute(gl, whaleProgram, "aColor", 3, STRIDE, 4); });
  let fillBuffer, lineBuffer;
  const fillVao = vao(() => { fillBuffer = buffer(gl, sky.fill); attribute(gl, flatProgram, "aPos", 2, 5, 0); attribute(gl, flatProgram, "aColor", 3, 5, 2); });
  const lineVao = vao(() => { lineBuffer = buffer(gl, sky.lines); attribute(gl, flatProgram, "aPos", 2, 5, 0); attribute(gl, flatProgram, "aColor", 3, 5, 2); });
  const sparkVao = vao(() => { buffer(gl, sparks); attribute(gl, sparkProgram, "aSeed", 3, 3, 0); });
  const beamBuffer = gl.createBuffer();
  const beamVao = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, beamBuffer); gl.bufferData(gl.ARRAY_BUFFER, 30 * 5 * 4, gl.DYNAMIC_DRAW); attribute(gl, beamProgram, "aPos", 2, 5, 0); attribute(gl, beamProgram, "aUv", 3, 5, 2); });
  const uniform = (program, name) => gl.getUniformLocation(program, name);

  const draw = (time, ratio) => {
    const { width, height } = canvas;
    const aspect = width / height;
    const distance = 21 * Math.max(1, 1 / aspect) ** 0.7;
    const narrow = Math.min(1, Math.max(0.45, aspect / 1.5));
    const camera = [0, 0, distance];
    const viewProj = mul(perspective(0.8, aspect, 1, 200), translate(0, 0, -distance));
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.5, 0.4, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(flatProgram);
    gl.uniform1f(uniform(flatProgram, "uTime"), time);
    gl.uniform1f(uniform(flatProgram, "uAlpha"), 1);
    gl.bindVertexArray(fillVao);
    gl.drawArrays(gl.TRIANGLES, 0, sky.fill.length / 5);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniform1f(uniform(flatProgram, "uAlpha"), 0.12);
    gl.bindVertexArray(lineVao);
    gl.drawArrays(gl.LINES, 0, sky.lines.length / 5);
    gl.useProgram(sparkProgram);
    gl.uniform1f(uniform(sparkProgram, "uTime"), time);
    gl.uniform1f(uniform(sparkProgram, "uScale"), ratio);
    gl.bindVertexArray(sparkVao);
    gl.drawArrays(gl.POINTS, 0, sparks.length / 3);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(whaleProgram);
    gl.uniformMatrix4fv(uniform(whaleProgram, "uViewProj"), false, viewProj);
    gl.uniform3fv(uniform(whaleProgram, "uCamera"), camera);
    gl.uniform1f(uniform(whaleProgram, "uTime"), time);
    gl.bindVertexArray(whaleVao);
    let dot = null;
    POD.forEach((member, i) => {
      const drift = [Math.sin(time * 0.21 + i) * 0.6, Math.sin(time * 0.33 + i * 2) * 0.5, Math.sin(time * 0.17 + i * 3) * 0.7];
      const placed = mul(translate(...[member.at[0] * narrow, member.at[1] / narrow ** 0.5, member.at[2]].map((v, k) => v + drift[k])), mul(turnY(-0.32), mul(turnZ(0.06 * Math.sin(time * 0.4 + i)), scaling(member.scale))));
      gl.uniformMatrix4fv(uniform(whaleProgram, "uModel"), false, placed);
      gl.uniform1f(uniform(whaleProgram, "uPhase"), i * 1.7);
      gl.drawArrays(gl.TRIANGLES, 0, whale.count);
      if (member.leader) {
        const t = 0.5 - DOT[0] / LENGTH;
        dot = apply(viewProj, apply(placed, [DOT[0], DOT[1] + Math.sin(t * 5 - time * 1.6 + i * 1.7) * 0.9 * t * t, DOT[2]]));
      }
    });

    // Quatre traits des coins vers le point rouge, puis son halo
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const px = ([x, y]) => [(x * width) / 2, (y * height) / 2];
    const ndc = ([x, y]) => [(x * 2) / width, (y * 2) / height];
    const target = px(dot);
    const quads = [];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((corner) => {
      const from = px(corner);
      const [dx, dy] = [target[0] - from[0], target[1] - from[1]];
      const length = Math.hypot(dx, dy);
      const side = [(-dy / length) * 9 * ratio, (dx / length) * 9 * ratio];
      [[from, 0, -1], [from, 0, 1], [target, 1, 1], [from, 0, -1], [target, 1, 1], [target, 1, -1]].forEach(([p, u, v]) =>
        quads.push(...ndc([p[0] + side[0] * v, p[1] + side[1] * v]), u, v, 0));
    });
    const halo = 58 * ratio;
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([u, v]) =>
      quads.push(...ndc([target[0] + u * halo, target[1] + v * halo]), u, v, 1));
    gl.useProgram(beamProgram);
    gl.uniform1f(uniform(beamProgram, "uTime"), time);
    gl.uniform1f(uniform(beamProgram, "uPulse"), 1.05 + 0.2 * Math.sin(time * 2.2));
    gl.bindVertexArray(beamVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, beamBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(quads));
    gl.drawArrays(gl.TRIANGLES, 0, quads.length / 5);
  };

  let clock = still ? 9 : 0, last = 0, paused = false, frame = 0, ratio = 1;
  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight)));
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    sky = backdrop(canvas.width / canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, fillBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, sky.fill, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, sky.lines, gl.DYNAMIC_DRAW);
    if (still || paused) draw(clock, ratio);
  };
  const loop = (now) => {
    clock += last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    draw(clock, ratio);
    frame = requestAnimationFrame(loop);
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
    stop: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
};

export { model, start, DOT, LENGTH, POD };
