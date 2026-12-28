// Draws the pictures behind the interface: the valley, the light that moves over it, the shield and its stand.
// They are original, made only of the formulas in this file, and come out as small WebP files in src/assets/art/.
//   CHROMIUM_PATH=/path/to/chromium node scripts/render-artwork.mjs [name] [--draft]
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { chromium } from 'playwright'

const OUT = process.env.ART_OUT ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'art')
const draft = process.argv.includes('--draft')
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))

const COMMON = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size; uniform vec2 offset; out vec4 color;
// One hue, three depths of it: the emerald of docs/DESIGN_SYSTEM.md.
const vec3 DEEP = vec3(0.004, 0.022, 0.014), EMERALD = vec3(0.0, 0.40, 0.20), MINT = vec3(0.12, 0.86, 0.48), PALE = vec3(0.62, 1.0, 0.80);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
`

// `turn` moves the view sideways, `fade` is how much of the picture fades out towards the top,
// and `quiet` darkens the left side, where the first screens have their words.
const VALLEY = (turn, zoom, fade, quiet) => COMMON + /* glsl */ `
float river(float z) { return 1.1 + 0.9 * sin(z * 0.42 + 0.4) + 0.35 * sin(z * 1.05); }
float land(vec2 p, int detail) {
  float a = 1.0, sum = 0.0, w = 1.0; vec2 q = p * 0.23 + vec2(3.7, 1.9);
  for (int i = 0; i < detail; i++) {
    float n = 1.0 - abs(noise(q) * 2.0 - 1.0); n *= n;
    sum += a * n * w; w = clamp(n * 1.25, 0.0, 1.0); a *= 0.47; q = TURN * q * 2.07;
  }
  float away = abs(p.x - river(p.y));
  float valley = smoothstep(0.15, 4.6, away);
  float far = smoothstep(3.0, 13.0, p.y);
  return -0.12 + valley * (0.22 + sum * mix(0.55, 2.35, far)) + 0.05 * noise(p * 5.0) * valley;
}
vec3 slope(vec2 p, float e) { return normalize(vec3(land(p - vec2(e, 0), 9) - land(p + vec2(e, 0), 9), 2.0 * e, land(p - vec2(0, e), 9) - land(p + vec2(0, e), 9))); }
vec3 sky(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(vec3(0.0035, 0.030, 0.018), DEEP * 0.22, smoothstep(0.0, 0.42, up));
  vec3 sun = normalize(vec3(0.34, 0.12, 1.0));
  float s = max(dot(d, sun), 0.0);
  c += EMERALD * (0.16 * pow(s, 40.0) + 0.045 * pow(s, 8.0)) + MINT * 0.10 * pow(s, 300.0);
  vec2 g = d.xy / d.z * 190.0; float st = hash(floor(g));
  vec2 f = fract(g) - 0.5;
  c += PALE * step(0.992, st) * smoothstep(0.22, 0.0, length(f)) * smoothstep(0.10, 0.4, up) * (st - 0.992) * 80.0;
  return c;
}
// A spruce as a silhouette: tiers of branches that narrow towards the top.
float spruce(vec2 p, float h, float seed) {
  float t = p.y / h; if (t < 0.0 || t > 1.0) return 0.0;
  float tier = fract(t * (10.0 + 5.0 * seed)); float w = (1.0 - t) * 0.2 * h * (0.55 + 0.45 * (1.0 - tier)) * (0.85 + 0.3 * noise(vec2(p.y * 90.0 / h, seed * 50.0)));
  return smoothstep(0.004, -0.004, abs(p.x) - max(w, 0.0025));
}
void main() {
  vec2 uv = (gl_FragCoord.xy + offset) / size; vec2 q = (uv * 2.0 - 1.0) * vec2(size.x / size.y, 1.0);
  vec3 eye = vec3(0.6, 1.55, -1.0), d = normalize(vec3(q.x + ${turn}, q.y - 0.02, ${zoom}));
  vec3 sunDir = normalize(vec3(0.70, 0.34, 0.45));
  float t = 0.4, hit = -1.0;
  for (int i = 0; i < 420; i++) {
    vec3 p = eye + d * t; float h = p.y - max(land(p.xz, 6), 0.0);
    if (h < 0.0012 * t) { hit = t; break; }
    if (t > 42.0 || p.y > 5.5) break;
    t += max(0.32 * h, 0.004 * t);
  }
  vec3 c = sky(d);
  if (hit > 0.0) {
    vec3 p = eye + d * hit; vec3 lit; bool water = land(p.xz, 7) < 0.004;
    if (water) {
      vec3 n = normalize(vec3((noise(p.xz * vec2(7.0, 26.0)) - 0.5) * 0.05, 1.0, (noise(p.xz * vec2(9.0, 30.0) + 7.0) - 0.5) * 0.07));
      vec3 r = reflect(d, n); lit = sky(normalize(vec3(r.x, abs(r.y), r.z))) * 0.95 + EMERALD * 0.006;
    } else {
      vec3 n = slope(p.xz, 0.0016 * hit + 0.002);
      float sun = max(dot(n, sunDir), 0.0), back = pow(clamp(1.0 + dot(n, d), 0.0, 1.0), 3.0);
      float rock = 0.65 + 0.6 * noise(p.xz * 14.0) * noise(p.xz * 3.1);
      float shade = 1.0; vec3 s = p + n * 0.03; float st = 0.08;
      for (int i = 0; i < 26; i++) { vec3 k = s + sunDir * st; float h = k.y - land(k.xz, 5); shade = min(shade, 9.0 * h / st); st += 0.16 + st * 0.10; if (shade < 0.0) break; }
      shade = clamp(shade, 0.0, 1.0);
      float near = smoothstep(1.5, 9.0, hit); lit = rock * (vec3(0.0010, 0.0065, 0.0042) * (0.6 + 0.6 * n.y) + EMERALD * mix(0.05, 0.30, near) * pow(sun, 1.4) * shade + EMERALD * 0.030 * back);
      lit += PALE * 0.018 * smoothstep(1.3, 2.6, p.y) * n.y * n.y * (0.3 + sun * shade);
    }
    float mist = 1.0 - exp(-pow(hit * 0.052, 1.7));
    float low = exp(-max(p.y, 0.0) * 2.6) * smoothstep(3.0, 13.0, hit) * (0.55 + 0.6 * noise(p.xz * 0.8));
    vec3 air = sky(normalize(vec3(d.x, 0.035, d.z)));
    c = mix(lit, air, clamp(mist * 0.92, 0.0, 1.0)) + EMERALD * 0.055 * low;
  }
  // The near forest, darker than everything behind it, thicker to the right.
  for (int layer = 0; layer < 3; layer++) {
    float L = float(layer), n = 24.0 + 9.0 * (2.0 - L); float x = uv.x * n;
    float ground = -0.03 + 0.05 * L * 0.0 + (0.20 - 0.075 * L) * smoothstep(0.42 + 0.06 * L, 1.0, uv.x) + (0.10 - 0.04 * L) * smoothstep(0.22, 0.0, uv.x) + 0.012 * noise(vec2(uv.x * 9.0, L));
    float cover = smoothstep(0.003, -0.003, uv.y - ground);
    for (int k = -2; k <= 2; k++) {
      float id = floor(x) + float(k), r = hash(vec2(id, 7.0 + L)), r2 = hash(vec2(id, 19.0 + L));
      float cx = (id + 0.2 + 0.6 * r) / n; float dens = max(smoothstep(0.46, 0.80, cx), smoothstep(0.17, 0.02, cx) * 0.75);
      if (r2 > dens) continue;
      float h = (0.10 + 0.15 * r2 + 0.07 * r) * (1.05 - 0.17 * L) * (0.55 + 0.45 * dens);
      cover = max(cover, spruce((vec2(uv.x, uv.y) - vec2(cx, ground - 0.012)) * vec2(size.x / size.y, 1.0), h, r));
    }
    vec3 dark = mix(vec3(0.0010, 0.0085, 0.0055), vec3(0.0003, 0.0022, 0.0015), L * 0.5) * (0.7 + 1.2 * uv.y);
    c = mix(c, dark, cover * 0.985);
  }
  c *= 1.0 - ${quiet} * (1.0 - smoothstep(0.0, 0.72, uv.x + 0.12 * abs(uv.y - 0.5)));
  c *= 1.0 - 0.28 * pow(length(uv - vec2(0.62, 0.5)) * 1.15, 2.0);
  color = vec4(tone(pow(c * 1.5, vec3(1.12))) + (hash(gl_FragCoord.xy + offset) - 0.5) / 255.0, smoothstep(1.0, 1.0 - ${fade}, uv.y + 0.0001));
}`

// Sheets of light like silk: bright where a sheet folds, fading out behind the fold.
const LIGHT = (seed, tilt, sharp) => COMMON + /* glsl */ `
void main() {
  vec2 uv = (gl_FragCoord.xy + offset) / size; float x = uv.x * 2.2, sum = 0.0, core = 0.0;
  for (int i = 0; i < 26; i++) {
    float k = float(i) / 25.0, s = float(${seed});
    float y = 0.24 + ${tilt} * pow(uv.x, 1.5) + 0.15 * sin(x * 1.5 + s + k * 1.7) + 0.05 * sin(x * 3.1 + s * 2.0 - k * 2.6) + (k - 0.5) * 0.34 * (0.35 + 0.9 * uv.x);
    float d = uv.y - y, w = 0.25 + 0.75 * noise(vec2(x * 1.3 + k * 4.0, s + k * 6.0)), first = 1.0 - k;
    sum += w * exp(-abs(d) * (d > 0.0 ? 20.0 : 6.5)) * (0.020 + 0.018 * first);
    core += w * w * exp(-abs(d) * ${sharp}.0) * (0.10 + 0.16 * step(0.72, fract(k * 6.3)) + 0.12 * first * first);
  }
  float ends = smoothstep(0.0, 0.42, uv.x) * smoothstep(1.0, 0.86, uv.x) * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.72, uv.y);
  float a = clamp((sum + core) * ends, 0.0, 1.0);
  color = vec4(mix(vec3(0.0, 0.62, 0.40), vec3(0.45, 1.0, 0.76), clamp(core * 1.4, 0.0, 1.0)), a * 0.95);
}`

// The outline of src/ui/shell/ShieldMark.tsx, as points, so the picture and the logo have one shape.
const outline = (() => {
  const curve = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]) })
  const points = [[12, 3], [19, 6], ...curve([19, 11], [19, 15.5], [16, 19.5], [12, 21], 9), ...curve([12, 21], [8, 19.5], [5, 15.5], [5, 11], 9), [5, 11], [5, 6]]
  return points.map(([x, y]) => [(x - 12) / 9, (12 - y) / 9])
})()

const SOLID = COMMON + /* glsl */ `
const int N = ${outline.length};
const vec2 EDGE[N] = vec2[N](${outline.map(([x, y]) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`).join(', ')});
float shield(vec2 p) {
  float d = dot(p - EDGE[0], p - EDGE[0]), s = 1.0;
  for (int i = 0, j = N - 1; i < N; j = i, i++) {
    vec2 e = EDGE[j] - EDGE[i], w = p - EDGE[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= EDGE[i].y, p.y < EDGE[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float raise(float d, float z, float h, float r) { vec2 w = vec2(d, abs(z) - h) + r; return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r; }
mat3 view(float yaw, float pitch) { float a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch); return mat3(a, 0, -b, 0, 1, 0, b, 0, a) * mat3(1, 0, 0, 0, c, d, 0, -d, c); }
`

const SHIELD = SOLID + /* glsl */ `
// x: distance, y: what it is (1 frame, 2 face, 3 lock, 4 keyhole)
vec2 scene(vec3 p) {
  float s = shield(p.xy);
  vec2 r = vec2(raise(abs(s + 0.075) - 0.075, p.z, 0.15, 0.05), 1.0);
  float groove = raise(abs(s + 0.215) - 0.012, p.z - 0.03, 0.06, 0.01); if (groove < r.x) r = vec2(groove, 1.0);
  float face = raise(s + 0.10, p.z + 0.02, 0.07, 0.02); if (face < r.x) r = vec2(face, 2.0);
  vec3 q = p - vec3(0.0, -0.10, 0.12);
  float body = raise(box(q.xy, vec2(0.285, 0.225), 0.06), q.z, 0.085, 0.035);
  vec2 h = q.xy - vec2(0.0, 0.215); float ring = h.y > 0.0 ? abs(length(h) - 0.17) : abs(abs(h.x) - 0.17); ring = max(ring, -h.y - 0.10);
  float bow = length(vec2(ring, q.z)) - 0.047; float lock = min(body, bow);
  if (lock < r.x) r = vec2(lock, 3.0);
  float hole = min(length(q.xy - vec2(0, 0.045)) - 0.055, max(abs(q.x) - 0.024 - 0.10 * max(-q.y, 0.0) * 0.5, max(q.y - 0.04, -q.y - 0.115)));
  float cut = max(hole, abs(q.z - 0.08) - 0.03);
  if (lock < 0.02 && hole < 0.004 && q.z > 0.05) r.y = 4.0;
  return r;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.0012, 0); return normalize(vec3(scene(p + e.xyy).x - scene(p - e.xyy).x, scene(p + e.yxy).x - scene(p - e.yxy).x, scene(p + e.yyx).x - scene(p - e.yyx).x)); }
// A dark studio with a tall light on each side and one above: what the glass and metal reflect.
vec3 studio(vec3 r) {
  float left = smoothstep(0.30, 0.0, abs(r.x + 0.62)) * smoothstep(-0.7, 0.3, r.y), right = smoothstep(0.20, 0.0, abs(r.x - 0.78)) * smoothstep(-0.9, 0.2, r.y), top = smoothstep(0.55, 0.95, r.y);
  return DEEP * 1.5 + MINT * 1.25 * left + EMERALD * 2.0 * right + PALE * 1.15 * top + EMERALD * 0.35 * smoothstep(0.2, -0.9, r.y);
}
void main() {
  vec2 q = ((gl_FragCoord.xy + offset) / size * 2.0 - 1.0) * vec2(size.x / size.y, 1.0) * 1.42;
  mat3 m = view(-0.34, -0.07); vec3 eye = m * vec3(0, 0, 6.0), d = m * normalize(vec3(q / 6.0, -1.0));
  float t = 4.2, near = 9.0; vec2 h; bool hit = false;
  for (int i = 0; i < 150; i++) { h = scene(eye + d * t); near = min(near, h.x); if (h.x < 0.0007) { hit = true; break; } t += h.x * 0.8; if (t > 8.0) break; }
  vec3 c = vec3(0); float a = 0.0;
  if (hit) {
    vec3 p = eye + d * t, n = normal(p), r = reflect(d, n); float s = shield(p.xy), fres = pow(1.0 - max(dot(n, -d), 0.0), 3.0), key = max(dot(n, normalize(vec3(-0.5, 0.75, 0.6))), 0.0);
    vec3 env = studio(r); a = 1.0;
    if (h.y == 1.0) c = EMERALD * (0.10 + 0.45 * key) + env * (0.36 + 0.6 * fres) + MINT * 0.24 * smoothstep(0.55, 1.0, n.z) * (0.12 + 0.88 * smoothstep(-0.8, 1.0, p.y - p.x * 0.7));
    else if (h.y == 2.0) {
      float sheen = smoothstep(0.02, 0.0, abs(p.x * 0.85 + p.y * 0.5 - 0.16) - 0.13) * 0.055, half_ = smoothstep(-0.008, 0.008, p.x);
      c = mix(vec3(0.0010, 0.010, 0.0065), vec3(0.0015, 0.022, 0.013), half_) * (0.8 + 0.5 * p.y) + EMERALD * sheen * 0.7 + env * 0.022 + MINT * 0.09 * exp(-abs(s + 0.15) * 15.0) + EMERALD * 0.085 * exp(-length((p.xy - vec2(0, -0.08)) * vec2(1.0, 0.85)) * 3.0);
    } else if (h.y == 3.0) c = EMERALD * (0.16 + 0.60 * key) + env * (0.26 + 0.6 * fres) + MINT * 0.20 * smoothstep(-0.45, 0.25, p.y);
    else c = vec3(0.001, 0.010, 0.006);
    float ao = clamp(scene(p + n * 0.07).x / 0.07, 0.0, 1.0); c *= 0.25 + 0.75 * ao; c *= 0.55 + 0.45 * smoothstep(-1.0, 0.7, p.y - p.x * 0.8);
  }
  // Light around it, for whatever it stands in front of.
  float halo = exp(-max(near, 0.0) * 5.2) * 0.34 + exp(-max(near, 0.0) * 22.0) * 0.30;
  halo *= smoothstep(1.42, 0.95, length(q));
  vec3 out_ = hit ? tone(c * 1.5) : vec3(0.05, 0.80, 0.50);
  color = vec4(out_, hit ? 1.0 : halo);
}`

const STAND = SOLID + /* glsl */ `
float disc(vec3 p, float r, float h) { return raise(length(p.xz) - r, p.y, h, 0.025); }
vec2 scene(vec3 p) {
  vec2 r = vec2(disc(p, 1.0, 0.07), 1.0);
  float b = disc(p + vec3(0, 0.15, 0), 1.26, 0.075); if (b < r.x) r = vec2(b, 1.0);
  float c = disc(p + vec3(0, 0.33, 0), 1.55, 0.09); if (c < r.x) r = vec2(c, 1.0);
  return r;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.0012, 0); return normalize(vec3(scene(p + e.xyy).x - scene(p - e.xyy).x, scene(p + e.yxy).x - scene(p - e.yxy).x, scene(p + e.yyx).x - scene(p - e.yyx).x)); }
void main() {
  vec2 q = ((gl_FragCoord.xy + offset) / size * 2.0 - 1.0) * vec2(size.x / size.y, 1.0) * 0.98;
  mat3 m = view(0.0, -0.36); vec3 eye = m * vec3(0, 0, 7.0) + vec3(0, -0.16, 0), d = m * normalize(vec3(q / 7.0, -1.0));
  float t = 4.0, near = 9.0; vec2 h; bool hit = false;
  for (int i = 0; i < 130; i++) { h = scene(eye + d * t); near = min(near, h.x); if (h.x < 0.0008) { hit = true; break; } t += h.x * 0.85; if (t > 11.0) break; }
  vec3 c = vec3(0); float a = 0.0;
  if (hit) {
    vec3 p = eye + d * t, n = normal(p); float r = length(p.xz), top = smoothstep(0.6, 0.95, n.y), ang = atan(p.z, p.x);
    float brushed = 0.8 + 0.35 * noise(vec2(r * 90.0, ang * 3.0));
    c = vec3(0.0012, 0.0075, 0.005) * brushed * (0.6 + 0.8 * n.y) + EMERALD * 0.07 * (1.0 - top) * pow(max(dot(n, normalize(vec3(-0.6, 0.2, 0.8))), 0.0), 2.0);
    float up = p.y > -0.02 ? 1.0 : 0.0;
    c += up * top * (MINT * 1.5 * exp(-abs(r - 0.80) * 60.0) + PALE * 0.35 * exp(-abs(r - 0.66) * 110.0) + EMERALD * 0.85 * exp(-r * r * 3.4));
    c += (1.0 - up) * top * (EMERALD * 0.62 * exp(-max(r - 1.0, 0.0) * 22.0) * step(1.0, r) * step(r, 1.27) + EMERALD * 0.22 * exp(-max(r - 1.26, 0.0) * 18.0) * step(1.26, r));
    c += MINT * 0.55 * exp(-abs(p.y + 0.245) * 90.0) * (1.0 - top) + MINT * 0.30 * exp(-abs(p.y + 0.08) * 90.0) * (1.0 - top);
    a = 1.0;
  }
  float halo = exp(-max(near, 0.0) * 6.0) * 0.32 * smoothstep(1.9, 1.3, abs(q.x)) * smoothstep(0.86, 0.6, abs(q.y));
  color = vec4(hit ? tone(c * 1.5) : vec3(0.02, 0.62, 0.38), hit ? 1.0 : halo);
}`

const PICTURES = {
  valley: { source: VALLEY('0.05', '1.75', '0.0002', '0.72'), width: 1760, height: 1100, quality: 0.8 },
  // The same valley with a lighter left side, for behind the sidebar of the open vault.
  'valley-open': { source: VALLEY('0.05', '1.75', '0.0002', '0.12'), width: 1760, height: 1100, quality: 0.76 },
  'light-1': { source: LIGHT(1.3, '0.42', 95), width: 1200, height: 750, quality: 0.6 },
  'light-2': { source: LIGHT(4.1, '0.30', 70), width: 1200, height: 750, quality: 0.6 },
  shield: { source: SHIELD, width: 760, height: 760, quality: 0.82 },
  stand: { source: STAND, width: 900, height: 400, quality: 0.78 },
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
await mkdir(OUT, { recursive: true })
for (const [name, picture] of Object.entries(PICTURES)) {
  if (only.length > 0 && !only.includes(name)) continue
  const page = await browser.newPage()
  const started = Date.now()
  const data = await page.evaluate(async ({ source, width, height, quality, over }) => {
    // Drawn larger in tiles, then scaled down, which smooths every edge.
    const TILE = 220, W = Math.round(width * over), H = Math.round(height * over)
    const big = new OffscreenCanvas(W, H), paper = big.getContext('2d')
    const canvas = new OffscreenCanvas(TILE, TILE), gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false })
    const program = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 at; void main() { gl_Position = vec4(at, 0, 1); }'], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'at'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'at'), 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(program, 'size'), W, H); const offset = gl.getUniformLocation(program, 'offset')
    for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) {
      gl.uniform2f(offset, x, H - y - TILE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish()
      paper.drawImage(canvas, x, y); await new Promise((r) => setTimeout(r))
    }
    const small = new OffscreenCanvas(width, height), pen = small.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(big, 0, 0, width, height)
    const bytes = new Uint8Array(await (await small.convertToBlob({ type: 'image/webp', quality })).arrayBuffer())
    let text = ''; for (const b of bytes) text += String.fromCharCode(b)
    return btoa(text)
  }, { ...picture, width: draft ? Math.round(picture.width / 2.5) : picture.width, height: draft ? Math.round(picture.height / 2.5) : picture.height, over: draft ? 1 : 1.5 })
  const file = Buffer.from(data, 'base64')
  await writeFile(path.join(OUT, `${name}.webp`), file)
  console.log(`${name}.webp ${(file.length / 1024).toFixed(0)} kB in ${((Date.now() - started) / 1000).toFixed(1)} s`)
  await page.close()
}
await browser.close()
