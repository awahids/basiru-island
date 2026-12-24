// Both shaders work on the low-res target: one fragment = one art pixel, so everything they do is pixel-stable.
// The world target holds palette INDICES in red and a shade flag in green (shadow sprites add to it). Colors only appear in the grade pass.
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
uniform sampler2D uShore;   // distance to land, 3 steps per unit
uniform sampler2D uPattern; // r: slow noise, g: glint phase, b: caustic noise
uniform vec2 uOrigin;       // world pixel of this target's corner
uniform vec2 uShoreOrigin;
uniform float uFrame;       // whole animation frames
uniform float uWaterIndex;  // first water index in the palette
uniform float uFoamIndex;
void main() {
  ivec2 p = ivec2(floor(vPx)) + ivec2(uOrigin);
  ivec2 s = p - ivec2(uShoreOrigin), size = textureSize(uShore, 0);
  float d = 85.0;
  if (s.x >= 0 && s.y >= 0 && s.x < size.x && s.y < size.y) d = texelFetch(uShore, s, 0).r * 85.0;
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
  outColor = vec4(index / 255.0, 0.0, 0.0, 1.0);
}`;
const waterGPU = gpuHead + `
struct U { uOrigin: vec2<f32>, uShoreOrigin: vec2<f32>, uFrame: f32, uWaterIndex: f32, uFoamIndex: f32 }
@group(2) @binding(0) var<uniform> water: U;
@group(2) @binding(1) var uShore: texture_2d<f32>;
@group(2) @binding(2) var uPattern: texture_2d<f32>;
@fragment fn mainFrag(@location(0) vPx: vec2<f32>) -> @location(0) vec4<f32> {
  let p = vec2<i32>(floor(vPx)) + vec2<i32>(water.uOrigin);
  let s = p - vec2<i32>(water.uShoreOrigin);
  let size = vec2<i32>(textureDimensions(uShore));
  var d = 85.0;
  if (s.x >= 0 && s.y >= 0 && s.x < size.x && s.y < size.y) { d = textureLoad(uShore, s, 0).r * 85.0; }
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
  return vec4<f32>(index / 255.0, 0.0, 0.0, 1.0);
}`;

// Palette rows: 0 graded, 1 one step darker (cloud), 2 two steps darker (cast shadow), 3 lamp-lit, 4 edge of the lamp light.
const gradeGL = glHead + `
uniform sampler2D uWorld;
uniform sampler2D uPalette;
uniform sampler2D uPattern; // a: cloud noise
uniform vec2 uOrigin;
uniform vec2 uCloud;        // whole-pixel drift
uniform float uCover;
uniform float uGlow;
uniform vec4 uLights[16];    // world x, y, radius, on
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
  for (int i = 0; i < 16; i++) {
    vec2 r = (vec2(p) - uLights[i].xy) * vec2(1.0, 1.55);
    glow = max(glow, uLights[i].w * (1.0 - length(r) / max(uLights[i].z, 1.0)));
  }
  float g = glow * uGlow + (b - 0.5) * 0.16;
  if (g > 0.42) row = 3;
  else if (g > 0.14) row = 4;
  outColor = vec4(texelFetch(uPalette, ivec2(index, row), 0).rgb, 1.0);
}`;
const gradeGPU = gpuHead + `
struct U { uLights: array<vec4<f32>, 16>, uOrigin: vec2<f32>, uCloud: vec2<f32>, uCover: f32, uGlow: f32 }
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
  for (var i = 0; i < 16; i++) {
    let l = grade.uLights[i];
    let r = (vec2<f32>(p) - l.xy) * vec2<f32>(1.0, 1.55);
    glow = max(glow, l.w * (1.0 - length(r) / max(l.z, 1.0)));
  }
  let g = glow * grade.uGlow + (b - 0.5) * 0.16;
  if (g > 0.42) { row = 3; } else if (g > 0.14) { row = 4; }
  return vec4<f32>(textureLoad(uPalette, vec2<i32>(index, row), 0).rgb, 1.0);
}`;

const program = (gl: string, gpu: string) => ({
  gl: { vertex: glVertex, fragment: gl },
  gpu: { vertex: { source: gpu, entryPoint: "mainVert" }, fragment: { source: gpu, entryPoint: "mainFrag" } },
});
export const WATER = program(waterGL, waterGPU);
export const GRADE = program(gradeGL, gradeGPU);
