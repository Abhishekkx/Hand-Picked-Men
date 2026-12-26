// The weave, the light and the folds are worked out for every pixel, so the cloth stays sharp at any size.
export const COMMON = /* glsl */ `
precision highp float;
uniform vec3 uLight, uYarnA, uYarnB, uSilk;
vec3 weave(vec2 p, vec3 n, out float mixed) {
  // herringbone: diagonal ribs that turn back on themselves every column
  float k = .21, col = floor(p.x / k), side = mod(col, 2.) * 2. - 1.;
  float d = (p.y + p.x * side) * 128., px = (length(fwidth(p))) * 128.;
  float soft = clamp(1.25 - px * .5, 0., 1.);
  float edge = smoothstep(.43, .5, abs(fract(p.x / k) - .5)) * soft;
  float s = sin(d), c = cos(d);
  mixed = .46 + (s * .4 - edge * .5) * soft;
  return normalize(n + vec3(c * side * .22, c * .22, 0.) * soft);
}
vec3 shadeWool(vec3 n, vec3 v, vec2 p, float occ) {
  float m; vec3 w = weave(p, n, m), l = normalize(uLight);
  float diff = pow(max(0., (dot(w, l) + .12) / 1.12), 1.35), fill = max(0., dot(n, normalize(vec3(.8, -.2, .5)))) * .12;
  float rim = pow(1. - max(0., dot(n, v)), 2.6), spec = pow(max(0., dot(w, normalize(l + v))), 22.) * .16;
  vec3 yarn = mix(uYarnA, uYarnB, m);
  return yarn * (.07 + diff * 1.3 + fill * .7) * occ + uYarnB * rim * .55 * diff + spec * uYarnB;
}
vec3 shadeSilk(vec3 n, vec3 v) {
  vec3 l = normalize(uLight), h = normalize(l + v);
  float d = max(0., dot(n, l));
  return uSilk * (.2 + d * .86) + vec3(1., .8, .42) * (pow(max(0., dot(n, h)), 30.) * .42 + pow(max(0., dot(n, h)), 7.) * .1);
}
vec3 tone(vec3 c) { return pow(c / (1. + c * .16), vec3(1. / 2.2)); }
`
export const CLOTH_V = /* glsl */ `#version 300 es
precision highp float;
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uTime, uDrape; uniform vec2 uPoke;
out vec3 vN, vV; out vec2 vP, vUv; out float vH;
float fold(vec2 p) {
  // long folds running one way, that wander, swell and die out
  float t = uTime * .16;
  float along = p.x * .5 + p.y * .86, over = p.x * .86 - p.y * .5;
  float bend = sin(along * .34 + t) * 1.15 + sin(along * .71 - t * .6 + 1.3) * .42;
  float a = sin((over + bend) * .74 + .4), b = sin((over * 1.16 + bend * 1.5) * 1.02 + along * .16 + 2.2);
  float swell = .62 + .38 * sin(along * .42 + over * .23 + 1. - t), other = .5 + .5 * sin(along * .55 - 1.2 + t * .5);
  float f = (1.06 - sqrt(a * a + .055)) * 1.75 * swell + (1.05 - sqrt(b * b + .09)) * .78 * other + sin(along * .5 + over * .2 + t) * .3;
  float r = length(p - uPoke);
  return f * uDrape - exp(-r * r * .5) * .34 * uDrape;
}
void main() {
  vec3 p = position; float e = .06, h = fold(p.xy);
  vec3 n = normalize(vec3((h - fold(p.xy + vec2(e, 0.))) / e, (h - fold(p.xy + vec2(0., e))) / e, 1.));
  p.z += h;
  vec4 w = modelMatrix * vec4(p, 1.);
  vN = mat3(modelMatrix) * n; vV = cameraPosition - w.xyz; vP = position.xy; vUv = uv; vH = h;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const CLOTH_F = /* glsl */ `#version 300 es
${COMMON}
in vec3 vN, vV; in vec2 vP, vUv; in float vH;
uniform sampler2D tMarks; uniform vec2 uPoke; uniform float uChalk, uCut, uFade, uDrape;
out vec4 color;
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 marks = texture(tMarks, vUv).rgb;
  if (uCut > .001 && marks.b > .5) discard;
  vec3 n = normalize(vN), v = normalize(vV);
  vec3 c = shadeWool(n, v, vP, mix(1., .34 + .66 * smoothstep(-.35, 1.5, vH), clamp(uDrape, 0., 1.)));
  // a single lamp over the table
  vec2 far = vP - uPoke * .7; c *= mix(.72 + .5 * exp(-dot(vP - vec2(-2., 2.), vP - vec2(-2., 2.)) * .014), .5 + .8 * exp(-dot(far, far) * .035), clamp(uDrape, 0., 1.));
  // chalk catches on the ribs, so it breaks up instead of sitting on top like paint
  float on = smoothstep(uChalk + .012, uChalk - .012, marks.g) * step(.001, uChalk);
  float dust = .62 + .38 * grain(vP * 46.) - .22 * grain(vP * 19.);
  c = mix(c, vec3(.82, .87, .8), marks.r * on * dust * .95);
  color = vec4(tone(c) * uFade, uFade);
}`
export const PIECE_V = /* glsl */ `#version 300 es
precision highp float;
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform vec4 uUv, uBox; uniform vec3 uCurve; uniform vec4 uLay; uniform float uPuff, uShadow;
out vec3 vN, vV, vT, vB; out vec2 vUv, vP;
void main() {
  vec2 s = position.xy * uBox.zw;           // piece-sized, in scene units
  vec2 j = s + uBox.xy;                     // where that point sits on the finished jacket
  float d = j.x - uCurve.x;
  float z = (uCurve.z - uCurve.y * d * d) * uPuff;
  vec3 p = vec3(s, z);
  vec3 n = normalize(vec3(2. * uCurve.y * d * uPuff, 0., 1.));
  vec4 w = modelMatrix * vec4(p, 1.);
  if (uShadow > 0.) w.xyz += vec3(.07, -.1, -.03) * (1. + uShadow);
  mat3 m = mat3(modelMatrix);
  vN = m * n; vT = m * normalize(vec3(1., 0., -2. * uCurve.y * d * uPuff)); vB = m * vec3(0., 1., 0.);
  vV = cameraPosition - w.xyz;
  vUv = uUv.xy + vec2(uv.x, 1. - uv.y) * uUv.zw;
  // the weave runs exactly as it did on the uncut cloth
  float c = cos(uLay.z), q = sin(uLay.z);
  vP = uLay.xy + vec2(s.x * c - s.y * q, s.x * q + s.y * c);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const PIECE_F = /* glsl */ `#version 300 es
${COMMON}
in vec3 vN, vV, vT, vB; in vec2 vUv, vP;
uniform sampler2D tSheet; uniform vec4 uMid; uniform float uPuff, uShadow, uAlpha, uEdge, uHorn;
out vec4 color;
void main() {
  if (uShadow > 0.) { float a = texture(tSheet, vUv, 4.4).b; color = vec4(vec3(.008, .02, .016), 1.) * smoothstep(.08, .95, a) * .72 * uAlpha; return; }
  vec3 t = texture(tSheet, vUv).rgb;
  float w = max(fwidth(t.b), .02), a = smoothstep(.5 - w, .5 + w, t.b) * uAlpha;
  if (a < .003) discard;
  vec2 q = (t.rg - .502) * 2. * uPuff;
  float side = gl_FrontFacing ? 1. : -1.;
  vec3 n = normalize(normalize(vT) * q.x + normalize(vB) * q.y + normalize(vN) * sqrt(max(.05, 1. - dot(q, q)))) * side;
  vec3 v = normalize(vV), c;
  float in1 = texture(tSheet, vUv, 2.4).b;
  bool silk = side < 0.;
  if (uHorn > .5) { vec2 o = abs(vUv - uMid.xy) / uMid.zw; float hole = smoothstep(.1, .06, length(o - vec2(.13))); vec3 h = normalize(normalize(uLight) + v); c = vec3(.07, .032, .016) * (.4 + 1.6 * max(0., dot(n, normalize(uLight)))) * (1. - hole * .85) + pow(max(0., dot(n, h)), 34.) * .35; }
  else if (silk) c = shadeSilk(n, v);
  else {
    c = shadeWool(n, v, vP, mix(1., .72 + .28 * in1, uPuff));
    // the chalk line stays along the cut edge until the piece is sewn
    c = mix(c, vec3(.82, .87, .8), (1. - smoothstep(.55, .8, in1)) * uEdge * .8);
  }
  color = vec4(tone(c), 1.) * a;
}`
