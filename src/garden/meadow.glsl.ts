import { petals } from './beds.ts';
import { CLEARING, FAR, ROOM } from './land.ts';
import { INKS } from './plants.ts';

/** How high the big flower's middle is above the ground: its stem is this long (lily.ts). */
export const HEAD = 1.15;

const head = `#version 300 es
precision highp float;
const float PI = 3.14159265;
`;

/** What the ground and the plants share: the shape of the land, and the camera. */
const land = `
uniform vec3 u_hills;   // hills, ripples, how many waves
uniform mat3 u_turn;    // round the flower, then tipped towards you: turn3 in lily.ts
uniform vec4 u_eye;     // where the flower is on the screen, and how big one petal is there
uniform float u_back;   // steps back from it
uniform float u_head;   // how high the camera looks

// |cos r| as a sum of waves, the same series as the outline in views.ts
float waves(float r) {
  float h = 0.0;
  for (int k = 1; k <= 10; k++) {
    float n = float(k);
    h += clamp(u_hills.z + 1.0 - n, 0.0, 1.0) * (k % 2 == 1 ? 1.0 : -1.0) * cos(2.0 * n * r) / (4.0 * n * n - 1.0);
  }
  return h * 4.0 / PI;
}
float ring(float r) { return (1.7 + 0.04 * r) * waves(0.36 * r); }
float high(vec2 p) {
  float r = length(p);
  float hill = 24.0 * pow(smoothstep(12.0, 175.0, r), 1.5) * (0.5 + 0.3 * sin(0.031 * p.x + 1.2 + 0.8 * sin(0.02 * p.y)) + 0.2 * sin(0.067 * p.x + 0.045 * p.y));
  return u_hills.x * hill + u_hills.y * smoothstep(1.0, 5.0, r) * ring(r);
}
// all of it is one 4 x 4 matrix times (x, y, z, 1): the last row makes w, how far away it is, and the screen divides by that
vec4 seen(vec3 v) {
  float w = (${FAR.toFixed(1)} + u_back - v.z) / ${FAR.toFixed(1)};
  return vec4(u_eye.xy * w + u_eye.zw * v.xy, (w * 70.1 - 14.0) / 69.9, w);
}
// how much of the far away is lost in the mist
float haze(float w) { return 0.6 * (1.0 - exp(-max(0.0, w - 2.2) / 9.0)); }
`;

/** Mist: everything steps back to the colour of the paper behind the flower, behind the words at the top, and far away. */
const mist = `
uniform vec3 u_paper;
uniform vec2 u_size;
uniform vec3 u_mid;     // the flower on the canvas, and one petal, in its pixels
uniform float u_mist;
vec3 veil(vec3 colour, float far) {
  vec2 at = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
  float focus = u_mist * mix(0.12, 1.0, 1.0 - smoothstep(0.7, 1.6, length((at - u_mid.xy) / u_mid.z)));
  float y = at.y / u_size.y;
  float edge = max(0.9 * (1.0 - smoothstep(0.03, 0.27, y)), smoothstep(0.93, 1.0, y));
  return mix(colour, u_paper, max(max(focus, edge), far));
}
`;

export const plantVertex = `${head}${land}
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_way;
layout(location = 2) in vec2 a_uv;
layout(location = 3) in vec3 a_look;   // half its stroke's width, ink, light
layout(location = 4) in vec4 a_at;     // its place, and its place in the rows
layout(location = 5) in vec4 a_own;    // which one it is, size, way round, chance
layout(location = 6) in vec4 a_tint;   // ink, light, project, rooted
uniform mat2 u_A;
uniform mat2 u_B;
uniform mat2 u_S;
uniform vec4 u_mode;    // rows, spiral, its turn (in whole turns), pond
uniform float u_wind;
uniform float u_stars;
uniform float u_time;
uniform float u_grow;
uniform float u_often[${petals.length}];
uniform vec3 u_inks[${INKS.length}];
uniform int u_kind;     // 0 flowers and grass, 1 trees, 2 a card, 3 a star, 4 a loose petal
out vec2 v_uv;
out vec3 v_ink;
out float v_light;
out float v_haze;

const vec2 WIND = vec2(0.92388, 0.38268);  // along the wind's own eigenvector

void main() {
  float chance = a_own.w;
  // where it stands: one matrix for the whole garden
  vec2 at = mix(u_A * a_at.xy, u_B * a_at.zw, u_mode.x);
  float turn = 2.0 * PI * fract(a_own.x * u_mode.z);
  at = mix(at, sqrt(${(CLEARING ** 2).toFixed(4)} + a_own.x * ${(ROOM / Math.PI).toFixed(5)}) * vec2(cos(turn), sin(turn)), u_mode.y * (1.0 - a_tint.w));
  if (u_kind == 4) at = mod(a_at.xy + WIND * u_time * (1.6 + 2.2 * chance) + 15.0, 30.0) - 15.0;

  float r = length(at);
  float born = clamp((u_grow - 0.035 * min(r, 40.0) - 0.3 * chance) / 0.4, 0.0, 1.0) - 1.0;
  float size = a_own.y * max(0.0, 1.0 + 2.4 * born * born * born + 1.4 * born * born);
  if (a_tint.w < 0.5) size *= u_often[int(a_tint.z)];
  size *= 1.0 - u_mode.w * step(dot(at, u_S * at), 1.0);

  // a matrix can bring the trees to the flower: they stay small there
  if (u_kind == 1) size *= smoothstep(1.5, 8.0, r);

  float ground = high(at);
  float near = (${FAR.toFixed(1)} + u_back - (u_turn * vec3(at, ground - u_head)).z) / ${FAR.toFixed(1)};
  size *= u_kind == 1 ? smoothstep(0.75, 1.3, near) : mix(0.3, 1.0, smoothstep(0.5, 1.0, near)) * smoothstep(0.15, 0.3, near);

  float spin = a_own.z + (u_kind == 4 ? u_time * (1.0 + 3.0 * chance) : 0.0);
  mat2 round = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
  vec3 v;
  float tall = a_pos.z * size;
  if (u_kind == 2 || u_kind == 3) {
    float up = 0.5 * size;
    if (u_kind == 3) {
      up += u_stars * (1.0 + r * (0.14 + 0.32 * chance)) - 1.0;
      size *= u_stars * (0.8 + 0.2 * sin(3.0 * u_time + 40.0 * chance));
    }
    v = u_turn * vec3(at, ground + up - u_head);
    v.xy += a_pos.xy * size * vec2(1.0, u_kind == 3 ? 1.0 : mix(0.6, 1.0, u_turn[2][2]));
    tall = 1.0;
  } else {
    vec3 p = vec3(round * a_pos.xy, a_pos.z) * size;
    float gust = u_wind * (0.6 + 0.4 * sin(2.3 * u_time - 0.55 * dot(at, WIND) + 5.0 * chance));
    if (u_kind == 4) {
      size *= smoothstep(0.06, 0.4, u_wind);
      p = vec3(round * a_pos.xy, a_pos.x * sin(2.0 * spin)) * size;
      p.z += 0.9 + 1.6 * chance + 0.4 * sin(1.7 * u_time + 9.0 * chance);
      tall = 1.0;
    } else {
      p.xy += WIND * gust * p.z * 1.05 / (1.0 + 0.3 * p.z);
      p.z *= 1.0 - 0.24 * gust;
    }
    v = u_turn * (vec3(at, ground - u_head) + p);
    vec2 way = (u_turn * vec3(round * a_way.xy, a_way.z)).xy;
    v.xy += normalize(vec2(-way.y, way.x) + 1e-6) * a_look.x * 1.3 * size;
  }
  gl_Position = seen(v);
  if (size < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  v_uv = a_uv;
  v_ink = u_inks[int(a_look.y < 0.5 ? a_tint.x : a_look.y)];
  v_light = a_look.z * a_tint.y * mix(0.74, 1.0, smoothstep(0.0, 0.45, tall));
  v_haze = haze(gl_Position.w - u_back / ${FAR.toFixed(1)});
}`;

export const plantFragment = `${head}${mist}
in vec2 v_uv;
in vec3 v_ink;
in float v_light;
in float v_haze;
uniform sampler2D u_sheet;   // red: how much wax, green: seeds, and where there's a drawing at all
uniform vec3 u_seed;
uniform vec2 u_wax;          // how much of the crayon is in the filling, and how dark its lines are
out vec4 colour;
void main() {
  vec4 t = texture(u_sheet, v_uv);
  float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.001) + 0.5, 0.0, 1.0);
  if (a < 0.2) discard;
  vec3 ink = mix(v_ink, u_seed, t.g);
  vec3 c = mix(mix(u_paper, ink, u_wax.x), ink * u_wax.y, t.r) * v_light;
  colour = vec4(veil(c, v_haze), a);
}`;

export const groundVertex = `${head}${land}
layout(location = 0) in vec2 a_at;
out vec2 v_at;
out float v_ring;
out float v_haze;
void main() {
  v_at = a_at;
  v_ring = u_hills.y * waves(0.36 * length(a_at));
  gl_Position = seen(u_turn * vec3(a_at, high(a_at) - u_head));
  v_haze = haze(gl_Position.w - u_back / ${FAR.toFixed(1)});
}`;

export const groundFragment = `${head}${mist}
in vec2 v_at;
in float v_ring;   // on top of a ripple, or down between two
in float v_haze;
uniform vec3 u_grass[2];
uniform vec3 u_water[2];
uniform vec3 u_lines[2];
uniform mat2 u_net;     // undoes the matrix, so its grid is a square one again
uniform float u_grid;
uniform mat2 u_S;
uniform float u_pond;
uniform float u_time;
uniform float u_grown;
out vec4 colour;
// how much of a line there is, this far from it, in units that change this fast from pixel to pixel
float line(float from, float wide, float fine) { return (1.0 - smoothstep(wide, wide + fine, from)) * clamp(wide * 3.0 / fine, 0.0, 1.0); }
void main() {
  // crayon strokes, all one way and none quite straight
  float s = 7.0 * (0.94 * v_at.y - 0.34 * v_at.x) + 1.4 * sin(0.9 * v_at.x + 1.3 * sin(0.7 * v_at.y)) + 0.8 * sin(2.3 * v_at.x);
  float fine = fwidth(s);
  float strokes = (0.5 + 0.5 * sin(s)) * (0.6 + 0.4 * sin(0.8 * v_at.x + 2.0 * sin(0.33 * v_at.y))) * clamp(1.6 - 0.6 * fine, 0.0, 1.0);
  float patches = 0.5 + 0.5 * sin(0.31 * v_at.x + 1.7 * sin(0.23 * v_at.y));
  vec3 c = mix(u_grass[0], u_grass[1], 0.3 * patches + 0.5 * strokes - 0.9 * v_ring);
  vec2 q = u_net * v_at;
  vec2 pace = fwidth(q);
  vec2 off = abs(fract(q + 0.5) - 0.5);
  c = mix(c, u_lines[0], 0.75 * u_grid * line(off.y, 0.03, pace.y));
  c = mix(c, u_lines[1], 0.75 * u_grid * line(off.x, 0.03, pace.x));
  // the pond: x^T S x < 1, with ripples along the same ellipses
  float form = sqrt(max(0.0, dot(v_at, u_S * v_at)));
  float soft = fwidth(form);
  float water = u_pond * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, form));
  float ring = 0.5 + 0.5 * cos(2.0 * PI * (form * 4.0 - 0.35 * u_time));
  c = mix(c, mix(u_water[0], u_water[1], 0.55 * smoothstep(0.72, 0.98, ring) + 0.35 * smoothstep(0.93, 0.97, form)), water);
  colour = vec4(veil(c, v_haze), u_grown);
}`;
