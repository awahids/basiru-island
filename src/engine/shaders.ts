// Both shaders work on the low-res target: one fragment = one art pixel, so everything they do is pixel-stable.
// The world target holds palette INDICES in red, a shade flag in green (shadow sprites add to it)
// and an editing tint in blue: 1 fits, 2 blocked, 3 selected, 4 own light. Colors only appear in the grade pass.
// WebGPU and WebGL versions are kept line for line; change them together.

const glVertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vPx;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  vPx = aPosition;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;
const glHead = `#version 300 es
precision highp float;
precision highp int;
in vec2 vPx;
out vec4 outColor;
const float B4[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(ivec2 p) { return (B4[(p.y & 3) * 4 + (p.x & 3)] + 0.5) / 16.0; }
`;
const gpuHead = `
struct GlobalUniforms { uProjectionMatrix: mat3x3<f32>, uWorldTransformMatrix: mat3x3<f32>, uWorldColorAlpha: vec4<f32>, uResolution: vec2<f32> }
struct LocalUniforms { uTransformMatrix: mat3x3<f32>, uColor: vec4<f32>, uRound: f32 }
@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
struct VSOut { @builtin(position) position: vec4<f32>, @location(0) vPx: vec2<f32> }
@vertex fn mainVert(@location(0) aPosition: vec2<f32>, @location(1) aUV: vec2<f32>) -> VSOut {
  var o: VSOut;
  let m = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
  o.position = vec4<f32>((m * vec3<f32>(aPosition, 1.0)).xy, 0.0, 1.0);
  o.vPx = aPosition;
  return o;
}
var<private> B4: array<f32, 16> = array<f32, 16>(0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
fn bayer(p: vec2<i32>) -> f32 { return (B4[(p.y & 3) * 4 + (p.x & 3)] + 0.5) / 16.0; }
`;

const waterGL = glHead + `
uniform sampler2D uShore;   // same size as the target. r: distance to land, 3 steps per unit, g: fresh water
uniform sampler2D uPattern; // r: slow noise, g: glint phase, b: caustic noise
uniform vec2 uOrigin;       // world pixel of this target's corner
uniform float uFrame;       // whole animation frames
uniform float uWaterIndex;  // first water index in the palette
uniform float uFoamIndex;
uniform float uLow;         // how far rivers and ponds have drawn back from their banks
uniform float uBed;         // first of two earth colors
uniform float uCrack;
void main() {
  ivec2 px = ivec2(floor(vPx)), p = px + ivec2(uOrigin);
  vec4 sh = texelFetch(uShore, px, 0);
  float d = sh.r * 85.0;
  int f = int(uFrame);
  vec4 q = texelFetch(uPattern, p & 255, 0);
  float edge = (bayer(p) - 0.5) * 3.0;
  float v = d + (q.r - 0.5) * 15.0 + edge;
  float tone = v < 10.0 ? 4.0 : v < 27.0 ? 3.0 : 2.0;
  // Two scales of the same noise, so the 256 px repeat never lines up at sea.
  float far = q.r * 0.5 + texelFetch(uPattern, ((p >> 2) + ivec2(31.0 + q.b * 16.0, 170.0 + q.r * 12.0)) & 255, 0).r * 0.5;
  if (v > 50.0 && far + edge * 0.006 < 0.41) tone = 1.0;
  // Caustic net: two copies of one noise sliding past each other by whole pixels.
  float c1 = texelFetch(uPattern, (p + ivec2(f / 2, f / 4)) & 255, 0).b;
  float c2 = texelFetch(uPattern, (p + ivec2(97 - f / 3, 41 + f / 5)) & 255, 0).b;
  if (tone >= 3.0 && abs(c1 - c2) < 0.026) tone += 1.0;
  // Glints cycle through eight palette phases.
  else if (q.g < 0.9 && int(q.g * 255.0 / 24.0 + 0.5) == (f & 7)) tone += 1.0;
  float index = uWaterIndex + tone;
  // Foam: six lapping frames, each stretch of shore in its own phase.
  float lap = 1.7 + 1.5 * sin(6.2832 * (floor(mod(float(f) * 0.5, 6.0)) / 6.0 + q.r * 1.5)) + (q.b - 0.5) * 2.4;
  if (d < lap + 1.1) index = d > lap - 0.4 ? uFoamIndex : uWaterIndex + 5.0;
  else if (d > lap + 3.2 && d < lap + 4.4 && q.b > 0.45) index = uWaterIndex + 5.0;
  if (sh.g > 0.5) {
    // River and pond: deep, no surf, light streaks carried along by the current.
    float bank = uLow + (q.r - 0.5) * 9.0 * min(1.0, uLow / 8.0), full = d;
    d = max(0.0, d - bank * step(0.5, uLow));
    float r = d + (q.b - 0.5) * 6.0 + edge;
    index = uWaterIndex + (r < 5.0 ? 2.0 : r < 13.0 ? 1.0 : 0.0);
    vec4 s1 = texelFetch(uPattern, (p + ivec2(f / 2, -f / 2)) & 255, 0), s2 = texelFetch(uPattern, (p + ivec2(90 + f, 31 - f)) & 255, 0);
    if (s1.g < 0.3) index += 2.0; else if (s2.g < 0.16) index += 1.0;
    if (d < 1.4) index = uWaterIndex + 3.0;
    if (sh.b > 0.3) {
      // Falling water: long strands sliding down, each column at its own speed. Below it the pool boils.
      float n = texelFetch(uPattern, ivec2((p.x * 5) & 255, ((p.y - f * (5 + (p.x & 1))) >> 3) & 255), 0).b;
      float m = texelFetch(uPattern, (p * ivec2(2, 3) + ivec2(f * 3, f * 5)) & 255, 0).b;
      if (sh.b > 0.8) index = n > 0.56 || d + m * 14.0 < 11.0 ? uFoamIndex : uWaterIndex + (n > 0.47 ? 5.0 : n > 0.38 ? 4.0 : 3.0);
      else index = m > 0.5 ? uFoamIndex : uWaterIndex + (m > 0.4 ? 5.0 : 3.0);
      // In a dry year only strands are left of it.
      if (uLow > 4.0 && n < 0.56) index = n > 0.44 ? uCrack : uBed;
    } else if (uLow > 0.5 && full < bank) {
      // The dry bed: pale and cracked by the bank, dark and wet by the water.
      float crack = abs(q.b - texelFetch(uPattern, (p + ivec2(97, 41)) & 255, 0).b);
      index = crack < 0.022 && full < bank - 4.0 ? uCrack : uBed + (full + edge * 1.5 > bank - 6.0 ? 0.0 : 1.0);
      if (full > bank - 1.6) index = uCrack;
    }
  }
  outColor = vec4(index / 255.0, 0.0, 0.0, 1.0);
}`;
const waterGPU = gpuHead + `
struct U { uOrigin: vec2<f32>, uFrame: f32, uWaterIndex: f32, uFoamIndex: f32, uLow: f32, uBed: f32, uCrack: f32 }
@group(2) @binding(0) var<uniform> water: U;
@group(2) @binding(1) var uShore: texture_2d<f32>;
@group(2) @binding(2) var uPattern: texture_2d<f32>;
@fragment fn mainFrag(@location(0) vPx: vec2<f32>) -> @location(0) vec4<f32> {
  let px = vec2<i32>(floor(vPx));
  let p = px + vec2<i32>(water.uOrigin);
  let sh = textureLoad(uShore, px, 0);
  var d = sh.r * 85.0;
  let f = i32(water.uFrame);
  let q = textureLoad(uPattern, p & vec2<i32>(255), 0);
  let edge = (bayer(p) - 0.5) * 3.0;
  let v = d + (q.r - 0.5) * 15.0 + edge;
  var tone = 2.0;
  if (v < 10.0) { tone = 4.0; } else if (v < 27.0) { tone = 3.0; }
  let far = q.r * 0.5 + textureLoad(uPattern, ((p >> vec2<u32>(2u)) + vec2<i32>(vec2<f32>(31.0 + q.b * 16.0, 170.0 + q.r * 12.0))) & vec2<i32>(255), 0).r * 0.5;
  if (v > 50.0 && far + edge * 0.006 < 0.41) { tone = 1.0; }
  let c1 = textureLoad(uPattern, (p + vec2<i32>(f / 2, f / 4)) & vec2<i32>(255), 0).b;
  let c2 = textureLoad(uPattern, (p + vec2<i32>(97 - f / 3, 41 + f / 5)) & vec2<i32>(255), 0).b;
  if (tone >= 3.0 && abs(c1 - c2) < 0.026) { tone += 1.0; }
  else if (q.g < 0.9 && i32(q.g * 255.0 / 24.0 + 0.5) == (f & 7)) { tone += 1.0; }
  var index = water.uWaterIndex + tone;
  let beat = f32((f / 2) % 6) / 6.0;
  let lap = 1.7 + 1.5 * sin(6.2832 * (beat + q.r * 1.5)) + (q.b - 0.5) * 2.4;
  if (d < lap + 1.1) { index = select(water.uWaterIndex + 5.0, water.uFoamIndex, d > lap - 0.4); }
  else if (d > lap + 3.2 && d < lap + 4.4 && q.b > 0.45) { index = water.uWaterIndex + 5.0; }
  if (sh.g > 0.5) {
    let bank = water.uLow + (q.r - 0.5) * 9.0 * min(1.0, water.uLow / 8.0);
    let full = d;
    d = max(0.0, d - bank * step(0.5, water.uLow));
    let r = d + (q.b - 0.5) * 6.0 + edge;
    index = water.uWaterIndex;
    if (r < 5.0) { index += 2.0; } else if (r < 13.0) { index += 1.0; }
    let s1 = textureLoad(uPattern, (p + vec2<i32>(f / 2, -f / 2)) & vec2<i32>(255), 0);
    let s2 = textureLoad(uPattern, (p + vec2<i32>(90 + f, 31 - f)) & vec2<i32>(255), 0);
    if (s1.g < 0.3) { index += 2.0; } else if (s2.g < 0.16) { index += 1.0; }
    if (d < 1.4) { index = water.uWaterIndex + 3.0; }
    if (sh.b > 0.3) {
      let n = textureLoad(uPattern, vec2<i32>((p.x * 5) & 255, ((p.y - f * (5 + (p.x & 1))) >> 3u) & 255), 0).b;
      let m = textureLoad(uPattern, (p * vec2<i32>(2, 3) + vec2<i32>(f * 3, f * 5)) & vec2<i32>(255), 0).b;
      if (sh.b > 0.8) { index = select(water.uWaterIndex + select(select(3.0, 4.0, n > 0.38), 5.0, n > 0.47), water.uFoamIndex, n > 0.56 || d + m * 14.0 < 11.0); }
      else { index = select(water.uWaterIndex + select(3.0, 5.0, m > 0.4), water.uFoamIndex, m > 0.5); }
      if (water.uLow > 4.0 && n < 0.56) { index = select(water.uBed, water.uCrack, n > 0.44); }
    } else if (water.uLow > 0.5 && full < bank) {
      let crack = abs(q.b - textureLoad(uPattern, (p + vec2<i32>(97, 41)) & vec2<i32>(255), 0).b);
      index = water.uBed + select(1.0, 0.0, full + edge * 1.5 > bank - 6.0);
      if ((crack < 0.022 && full < bank - 4.0) || full > bank - 1.6) { index = water.uCrack; }
    }
  }
  return vec4<f32>(index / 255.0, 0.0, 0.0, 1.0);
}`;

// Palette rows: 0 graded, 1 one step darker (cloud), 2 two steps darker (cast shadow), 3 lamp-lit, 4 edge of the lamp light,
// 5 fits, 6 blocked, 7 selected, 8 own light.
const gradeGL = glHead + `
uniform sampler2D uWorld;
uniform sampler2D uPalette;
uniform sampler2D uPattern; // a: cloud noise
uniform vec2 uOrigin;
uniform vec2 uCloud;        // whole-pixel drift
uniform float uCover;
uniform float uGlow;
uniform vec4 uLights[48];    // world x, y, radius, on
void main() {
  ivec2 px = ivec2(floor(vPx)), p = px + ivec2(uOrigin);
  vec4 seen = texelFetch(uWorld, px, 0);
  int index = int(seen.r * 255.0 + 0.5);
  float b = bayer(p);
  int row = seen.g > 0.0 ? 2 : 0;
  // Clouds: chunky 2x2 cells, solid core, dithered rim.
  ivec2 c = ivec2((p.x + int(uCloud.x)) >> 1, p.y + int(uCloud.y)) & 255;
  float cloud = texelFetch(uPattern, c, 0).a;
  if (cloud + (b - 0.5) * 0.035 > 1.0 - uCover) row = max(row, 1);
  float glow = 0.0;
  // Lamps are sorted nearest first; the first empty slot ends the list. By day there is nothing to do.
  for (int i = 0; i < 48 && uGlow > 0.0 && uLights[i].w > 0.0; i++) {
    vec2 r = (vec2(p) - uLights[i].xy) * vec2(1.0, 1.55);
    glow = max(glow, uLights[i].w * (1.0 - length(r) / max(uLights[i].z, 1.0)));
  }
  float g = glow * uGlow + (b - 0.5) * 0.16;
  if (g > 0.42) row = 3;
  else if (g > 0.14) row = 4;
  if (seen.b > 0.0) row = 4 + int(seen.b * 255.0 / 64.0 + 0.5);
  outColor = vec4(texelFetch(uPalette, ivec2(index, row), 0).rgb, 1.0);
}`;
const gradeGPU = gpuHead + `
struct U { uLights: array<vec4<f32>, 48>, uOrigin: vec2<f32>, uCloud: vec2<f32>, uCover: f32, uGlow: f32 }
@group(2) @binding(0) var<uniform> grade: U;
@group(2) @binding(1) var uWorld: texture_2d<f32>;
@group(2) @binding(2) var uPalette: texture_2d<f32>;
@group(2) @binding(3) var uPattern: texture_2d<f32>;
@fragment fn mainFrag(@location(0) vPx: vec2<f32>) -> @location(0) vec4<f32> {
  let px = vec2<i32>(floor(vPx));
  let p = px + vec2<i32>(grade.uOrigin);
  let seen = textureLoad(uWorld, px, 0);
  let index = i32(seen.r * 255.0 + 0.5);
  let b = bayer(p);
  var row = select(0, 2, seen.g > 0.0);
  let c = vec2<i32>((p.x + i32(grade.uCloud.x)) >> 1u, p.y + i32(grade.uCloud.y)) & vec2<i32>(255);
  let cloud = textureLoad(uPattern, c, 0).a;
  if (cloud + (b - 0.5) * 0.035 > 1.0 - grade.uCover) { row = max(row, 1); }
  var glow = 0.0;
  for (var i = 0; i < 48; i++) {
    let l = grade.uLights[i];
    if (grade.uGlow <= 0.0 || l.w <= 0.0) { break; }
    let r = (vec2<f32>(p) - l.xy) * vec2<f32>(1.0, 1.55);
    glow = max(glow, l.w * (1.0 - length(r) / max(l.z, 1.0)));
  }
  let g = glow * grade.uGlow + (b - 0.5) * 0.16;
  if (g > 0.42) { row = 3; } else if (g > 0.14) { row = 4; }
  if (seen.b > 0.0) { row = 4 + i32(seen.b * 255.0 / 64.0 + 0.5); }
  return vec4<f32>(textureLoad(uPalette, vec2<i32>(index, row), 0).rgb, 1.0);
}`;

const program = (gl: string, gpu: string) => ({
  gl: { vertex: glVertex, fragment: gl },
  gpu: { vertex: { source: gpu, entryPoint: "mainVert" }, fragment: { source: gpu, entryPoint: "mainFrag" } },
});
export const WATER = program(waterGL, waterGPU);
export const GRADE = program(gradeGL, gradeGPU);
