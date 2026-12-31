// Composite, a Safelight extension (GPL-3.0-or-later).
// The GPU side, as placement.ts says it in plain functions, blended by core's
// slBlend (the mode's number in api.develop.blendModes).
//
// The place texture holds the photo's placement on its source (placement.ts
// encodePlace) in three half-float texels; the overlay texture holds the other photo's sRGB
// below one marker row. The opaque black core draws for a variant it holds no
// data for fails the markers, and the photo is left as it is. A photo blended
// with itself has a marker of its own for an overlay, and is blended with the
// colour the stage receives: the photo without its Composite, in every render
// alike. The masks' copies follow the stage in the same program, so they blend
// with that colour too (cmOwn), not with what the stage or an earlier mask made
// of it. Reads are fetches or explicit-LOD, so ANGLE on D3D11 keeps the
// branches around them.
//
// Identifier rules: uniform and texture keys are rewritten into the stage's
// namespace by whole-identifier replace, so the glsl uses `overlay`, `place`,
// `opacity` and `mode` only as those, and the helpers (which name none of the
// uniforms, so mask copies share them) carry a `cm` prefix.

/** The overlay's helpers; the blend itself is core's slBlend, called once: each
 *  call is inlined whole and adds seconds to a Direct3D 11 compile. A photo
 *  blended with itself (`own`) keeps what its colour holds outside [0, 1], so
 *  Normal leaves it as it is. */
export const HELPERS = `
vec3 cmOwn;
bool cmOwnHeld = false;
vec3 cmComposite(vec3 c, vec3 o, int m, float a, bool own) {
  if (a <= 0.0) return c;
  vec3 beyond = own ? c - clamp(c, 0.0, 1.0) : vec3(0.0);
  return mix(c, slBlend(m, clamp(c, 0.0, 1.0), o) + beyond, a);
}
bool cmOverlayOwn() {
  vec4 t = texelFetch(overlay, ivec2(0), 0);
  return t.a > 0.3 && t.a < 0.7 && t.g > 0.9 && t.r < 0.1;
}
bool cmOverlayOk() {
  vec4 t = texelFetch(overlay, ivec2(0), 0);
  return t.a > 0.3 && t.a < 0.7 && t.r > 0.9 && t.g < 0.1;
}
bool cmPlaceOk() {
  if (textureSize(place, 0).x < 3) return false;
  float a = texelFetch(place, ivec2(1, 0), 0).a;
  return a > 0.3 && a < 0.7;
}
vec4 cmOverlayAt(vec2 uv) {
  vec4 p0 = texelFetch(place, ivec2(0, 0), 0);
  vec4 p1 = texelFetch(place, ivec2(1, 0), 0);
  vec2 centre = vec2(p0.x + p0.y / 1024.0, p0.z + p0.w / 1024.0);
  float aspect = max(p1.z, 1e-3);
  float frameAspect = max(texelFetch(place, ivec2(2, 0), 0).x, 1e-3);
  ivec2 ts = textureSize(overlay, 0);
  float oa = float(ts.x) / float(max(ts.y - 1, 1));
  float h = min(1.0, frameAspect / oa) * p1.x;
  vec2 size = vec2(h * oa, h);
  float ang = p1.y * 6.28318530718;
  vec2 d = vec2((uv.x - centre.x) * aspect, uv.y - centre.y);
  vec2 q = vec2(cos(ang) * d.x + sin(ang) * d.y, -sin(ang) * d.x + cos(ang) * d.y);
  vec2 o = q / max(size, vec2(1e-6)) + 0.5;
  if (o.x < 0.0 || o.x > 1.0 || o.y < 0.0 || o.y > 1.0) return vec4(0.0);
  float hh = float(ts.y);
  float tv = clamp((1.0 + o.y * (hh - 1.0)) / hh, 1.5 / hh, 1.0 - 0.5 / hh);
  return vec4(textureLod(overlay, vec2(o.x, tv), 0.0).rgb, 1.0);
}
`;

/** `at` is where the pixel lies in the photo. Past the photo's edge, where
 *  another extension fills the frame, that is slPlaceUv (Safelight 3.3.1):
 *  srcUv is where the pixel was copied from. Everywhere else the two are equal. */
export const inlineGlsl = (at: "srcUv" | "slPlaceUv"): string => `
if (!cmOwnHeld) {
  cmOwn = c;
  cmOwnHeld = true;
}
if (opacity > 0.0) {
  bool cmSelf = cmOverlayOwn();
  vec4 cmO = vec4(0.0);
  if (cmSelf) cmO = vec4(clamp(cmOwn, 0.0, 1.0), 1.0);
  else if (cmPlaceOk() && cmOverlayOk()) cmO = cmOverlayAt(${at});
  c = cmComposite(c, cmO.rgb, mode, cmO.a * opacity / 100.0, cmSelf);
}
`;
