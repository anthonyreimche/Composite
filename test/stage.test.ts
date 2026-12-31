// The stage as core registers it: a display-encoded blend late in the
// pipeline, at rest until a photo is given an overlay, maskable, with the
// overlay's variant named by the bag and the placement's by the photo.

import { describe, expect, it } from "vitest";
import { HELPERS, inlineGlsl } from "../src/glsl";
import { MODE_COUNT, NAME_KEY, OVERLAY_TEXTURE, PLACE_KEY, PLACE_TEXTURE, STAGE_ID } from "../src/params";
import { compositeStage } from "../src/stage";

const MODE_LABELS = Array.from({ length: MODE_COUNT }, (_, i) => `Mode ${i}`);
const stage = compositeStage(MODE_LABELS, true);
const INLINE_GLSL = inlineGlsl("slPlaceUv");
const word = (id: string): RegExp => new RegExp(`\\b${id}\\b`);

describe("the composite stage", () => {
  it("blends display-encoded colour after the tone tools, without a clip of its own", () => {
    expect(stage).toMatchObject({ id: STAGE_ID, name: "Composite", phase: "effects", space: { encoding: "perceptual" } });
  });

  it("shows the blend mode by the name the panel's list gives it", () => {
    expect(stage.uniforms.find((u) => u.key === "mode")?.display).toEqual({ options: MODE_LABELS });
  });

  it("can run inside masks", () => {
    expect(stage.mask).toEqual({ maskable: true });
  });

  it("is at rest at no opacity, which every photo without an overlay has", () => {
    expect(stage.dormantWhen).toEqual({ opacity: 0 });
    const opacity = stage.uniforms.find((u) => u.key === "opacity");
    expect(opacity).toMatchObject({ glslType: "float", default: 0, range: { min: 0, max: 100 } });
  });

  it("blends with core's slBlend, by the mode's number in api.develop.blendModes", () => {
    expect(MODE_COUNT).toBe(16);
    expect(HELPERS).toContain("slBlend(m, clamp(c, 0.0, 1.0), o)");
    expect(HELPERS).not.toMatch(/if \(m == /);
    expect(stage.uniforms.find((u) => u.key === "mode")).toMatchObject({ glslType: "int", default: 0, range: { min: 0, max: MODE_COUNT - 1 } });
  });

  it("samples the overlay by the variant the bag names, and the placement by the photo", () => {
    expect(stage.textures).toEqual([
      { key: OVERLAY_TEXTURE, kind: "dynamic" },
      { key: PLACE_TEXTURE, kind: "dynamic", perPhoto: true, format: "rgba16f" },
    ]);
  });

  it("carries the source, its name and the placement with the edit, as a per-image tool", () => {
    expect(stage.presetScope).toBe("per-image");
    expect(stage.dataKeys).toEqual([OVERLAY_TEXTURE, PLACE_KEY, NAME_KEY]);
  });

  it("names its helpers so no engine helper clashes, and reads only what it declares", () => {
    const helpers = [...HELPERS.matchAll(/^\w+\s+(\w+)\(/gm)].map((m) => m[1]);
    expect(helpers.length).toBeGreaterThan(0);
    for (const name of helpers) expect(name.startsWith("cm")).toBe(true);
    expect(stage.glsl).toBe(INLINE_GLSL);
    for (const id of ["opacity", "mode", "slPlaceUv", "c"]) expect(INLINE_GLSL).toMatch(word(id));
    for (const id of ["overlay", "place"]) expect(HELPERS).toMatch(word(id));
  });

  it("keeps the uniforms out of the helpers, so a mask's copy shares them", () => {
    for (const id of ["opacity", "mode"]) expect(HELPERS).not.toMatch(word(id));
  });

  it("blends once however the source comes: each inlined slBlend adds seconds to a Direct3D 11 compile", () => {
    expect(HELPERS.match(/slBlend\(/g)).toHaveLength(1);
    expect(INLINE_GLSL.match(/cmComposite\(/g)).toHaveLength(1);
  });

  it("lays the overlay by where a pixel lies, on a Safelight that tells it", () => {
    expect(stage.glsl).toContain("cmOverlayAt(slPlaceUv)");
    const { glsl, helpers = "" } = compositeStage(MODE_LABELS, false);
    expect(glsl).toContain("cmOverlayAt(srcUv)");
    expect(glsl + helpers).not.toContain("slPlaceUv");
  });

  it("checks both markers before drawing anything", () => {
    expect(INLINE_GLSL).toMatch(/cmOverlayOk\(\)/);
    expect(INLINE_GLSL).toMatch(/cmPlaceOk\(\)/);
    expect(INLINE_GLSL).toMatch(/cmOverlayOwn\(\)/);
  });
});
