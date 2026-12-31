// Composite, a Safelight extension (GPL-3.0-or-later).
// The stage on the real renderer (run via `npm run test:gpu`): it compiles
// with core's slBlend, draws nothing while either texture is missing, lays
// the overlay where placement.ts says it sits (moved, sized and turned, in the
// whole photo, a crop and a straightened crop), and blends by core's
// reference of each mode. A photo blended with itself is blended with the
// colour the stage received, in the photo and in each mask.
//
// Read at "pre-output" in the perceptual space: float32 `c` as every stage
// left it, so the frame without the stage is the `c` the stage received.

import { describe, expect, it } from "vitest";
import { compositeStage } from "@composite/stage";
import { OVERLAY_TEXTURE, OWN, PARAM, PLACE_TEXTURE, STAGE_ID, type Place } from "@composite/params";
import { frameOf, onSource, overlayUv, type SourcePlace } from "@composite/placement";
import { overlayTexture, ownTexture, placeTexture } from "@composite/textures";
import { BLEND_MODES, MODE, blend, type Rgb } from "@/rendering/blend-modes";
import { CURRENT_PROCESS_VERSION, defaultMaskAdjustments, type Mask } from "@/catalog/types";
import {
  OPEN_PROBE,
  type Frame,
  floatImage,
  identityParams,
  masksStagesFor,
  rendererBuildError,
  withRenderer,
} from "@/rendering/webgl/webgl.test-support";
import type { ProcessingStageContribution } from "@/extensions/types";
import { geometry } from "@composite-test/support/geometry";

const W = 64;
const H = 32;
const ASPECT = W / H;
declare const __CORE_PLACES__: boolean;
const PLACES = __CORE_PLACES__;
const STAGE = compositeStage(BLEND_MODES.map((m) => m.label), PLACES);

const SOURCE = floatImage(W, H, (x, y) => [0.1 + (0.8 * x) / W, 0.2 + (0.6 * y) / H, 0.5]);

// A 3:1 overlay in four quadrants of flat colour, exact in rgba8.
const OW = 24;
const OH = 8;
const QUADRANTS: Rgb[] = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
].map((c) => [c[0] / 255, c[1] / 255, c[2] / 255] as Rgb);
const quadrant = (u: number, v: number): number => (u < 0.5 ? 0 : 1) + (v < 0.5 ? 0 : 2);

function overlayPixels() {
  const data = new Uint8ClampedArray(OW * OH * 4);
  for (let y = 0; y < OH; y++) {
    for (let x = 0; x < OW; x++) {
      const c = QUADRANTS[quadrant((x + 0.5) / OW, (y + 0.5) / OH)];
      data.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], (y * OW + x) * 4);
    }
  }
  return { width: OW, height: OH, data };
}

const OVERLAY_KEY = `${STAGE_ID}.${OVERLAY_TEXTURE}`;
const PLACE_TEXTURE_KEY = `${STAGE_ID}.${PLACE_TEXTURE}`;

const onWhole = (place: Place): SourcePlace => onSource(place, frameOf(geometry(undefined, 0, ASPECT), ASPECT));

function frame(bag: Record<string, unknown> | null, place: SourcePlace | null = null, overlay = true): Frame {
  return withRenderer({ stages: bag ? [STAGE] : [], pipeline: OPEN_PROBE }, (renderer) => {
    renderer.setImage(SOURCE);
    renderer.setParams(identityParams({ processVersion: CURRENT_PROCESS_VERSION }));
    const textures = {
      ...(overlay ? { [`${OVERLAY_KEY}#src`]: overlayTexture(overlayPixels()) } : {}),
      ...(place ? { [`${PLACE_TEXTURE_KEY}#p1`]: placeTexture(place, ASPECT, 1) } : {}),
    };
    renderer.setStageTextures(textures);
    if (bag) renderer.setContributedParams({ [OVERLAY_KEY]: "src", [PLACE_TEXTURE_KEY]: "p1", ...bag });
    const f = renderer.readFloatFrame("pre-output", Infinity, { encoding: "perceptual" });
    if (!f) throw new Error("readFloatFrame returned null");
    return f;
  });
}

const pixel = (f: Frame, x: number, y: number): Rgb => {
  const o = (y * f.width + x) * 4;
  return [f.data[o], f.data[o + 1], f.data[o + 2]];
};

/** The worst channel error against `want` over pixels clear of the overlay's
 *  edges and its quadrant seams, where filtering mixes neighbours; and how
 *  many pixels the overlay covered. */
function check(place: SourcePlace, got: Frame, base: Frame, want: (c: Rgb, o: Rgb | null) => Rgb): { err: number; covered: number } {
  let err = 0;
  let covered = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const uv = overlayUv((x + 0.5) / W, (y + 0.5) / H, place, ASPECT, OW / OH);
      const near = (v: number) => Math.min(Math.abs(v), Math.abs(v - 0.5), Math.abs(v - 1)) < 0.08;
      if (uv && (near(uv[0]) || near(uv[1]))) continue;
      const outside = (() => {
        const margin = overlayUv((x + 0.5) / W, (y + 0.5) / H, { ...place, scale: place.scale * 1.15 }, ASPECT, OW / OH);
        return !uv && margin !== null;
      })();
      if (outside) continue;
      if (uv) covered++;
      const expected = want(pixel(base, x, y), uv ? QUADRANTS[quadrant(uv[0], uv[1])] : null);
      const actual = pixel(got, x, y);
      for (let ch = 0; ch < 3; ch++) err = Math.max(err, Math.abs(actual[ch] - expected[ch]));
    }
  }
  return { err, covered };
}

const normal = (c: Rgb, o: Rgb | null): Rgb => o ?? c;

describe("composite on the GPU", () => {
  it("compiles with core's slBlend", () => {
    expect(rendererBuildError({ stages: [STAGE] })).toBeNull();
  });

  it("is a bit-exact no-op at no opacity", () => {
    expect(frame({ [PARAM.opacity]: 0 }, onWhole({ x: 0.5, y: 0.5, scale: 100, angle: 0 })).data).toEqual(frame(null).data);
  });

  it("draws nothing while the overlay or the placement isn't there", () => {
    const base = frame(null).data;
    expect(frame({ [PARAM.opacity]: 100 }, null).data).toEqual(base);
    expect(frame({ [PARAM.opacity]: 100 }, onWhole({ x: 0.5, y: 0.5, scale: 100, angle: 0 }), false).data).toEqual(base);
  });

  const crop = frameOf(geometry({ x: 0.5, y: 0.25, width: 1 / 3, height: 0.5 }, 0, ASPECT), ASPECT);
  const straightened = frameOf(geometry({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, 10, ASPECT), ASPECT);
  const places: [string, SourcePlace][] = [
    ["fitted inside the photo", onWhole({ x: 0.5, y: 0.5, scale: 100, angle: 0 })],
    ["moved and sized down", onWhole({ x: 0.35, y: 0.6, scale: 60, angle: 0 })],
    ["turned clockwise", onWhole({ x: 0.5, y: 0.5, scale: 50, angle: 90 })],
    ["turned a little the other way", onWhole({ x: 0.55, y: 0.45, scale: 70, angle: -20 })],
    ["fitted inside a crop", onSource({ x: 0.5, y: 0.5, scale: 100, angle: 0 }, crop)],
    ["upright in a straightened crop", onSource({ x: 0.45, y: 0.55, scale: 80, angle: 0 }, straightened)],
  ];
  for (const [label, place] of places) {
    it(`lays the overlay ${label} where placement.ts puts it`, () => {
      const base = frame(null);
      const out = frame({ [PARAM.opacity]: 100 }, place);
      const { err, covered } = check(place, out, base, normal);
      console.log(`[composite-gpu] ${label}: max error ${err.toExponential(2)}, ${covered} px covered`);
      expect(covered).toBeGreaterThan(40);
      expect(err).toBeLessThan(5e-3);
    });
  }

  for (const id of ["multiply", "screen", "softLight", "color"] as const) {
    it(`blends ${id} at 60 % as core's reference does`, () => {
      const place = onWhole({ x: 0.5, y: 0.5, scale: 100, angle: 0 });
      const base = frame(null);
      const out = frame({ [PARAM.opacity]: 60, [PARAM.mode]: MODE[id] }, place);
      const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
      const { err } = check(place, out, base, (c, o) => {
        if (!o) return c;
        const b = blend(MODE[id], [clamp01(c[0]), clamp01(c[1]), clamp01(c[2])], o);
        return [c[0] + (b[0] - c[0]) * 0.6, c[1] + (b[1] - c[1]) * 0.6, c[2] + (b[2] - c[2]) * 0.6];
      });
      expect(err).toBeLessThan(5e-3);
    });
  }
});

describe("a photo blended with itself on the GPU", () => {
  // Past white in its right half, as a RAW's highlights are.
  const BRIGHT = floatImage(W, H, (x, y) => (x < W / 2 ? [0.1 + x / W, 0.2 + (0.6 * y) / H, 0.5] : [1.8, 0.4, 1.2]));

  const mask = (id: string, x0: number, bag: Record<string, unknown>): Mask => ({
    id,
    name: id,
    visible: true,
    invert: false,
    opacity: 100,
    adj: defaultMaskAdjustments(),
    panels: [],
    components: [{ id, kind: "linear", mode: "add", invert: false, linear: { x0, y0: 0, x1: x0 + 1e-4, y1: 0 } }],
    bag,
  });

  function own(bag: Record<string, unknown> | null, masks: Mask[] = []): Frame {
    const stages = [...masksStagesFor(CURRENT_PROCESS_VERSION), ...(bag ? [STAGE] : [])];
    return withRenderer({ stages, pipeline: OPEN_PROBE }, (renderer) => {
      renderer.setImage(BRIGHT);
      renderer.setParams(identityParams({ processVersion: CURRENT_PROCESS_VERSION, masks }));
      renderer.setStageTextures({ [`${OVERLAY_KEY}#${OWN}`]: ownTexture() });
      if (bag) renderer.setContributedParams({ [OVERLAY_KEY]: OWN, ...bag });
      const f = renderer.readFloatFrame("pre-output", Infinity, { encoding: "perceptual" });
      if (!f) throw new Error("readFloatFrame returned null");
      return f;
    });
  }

  const clamp01 = (c: Rgb): Rgb => c.map((v) => Math.min(1, Math.max(0, v))) as Rgb;
  /** `c` with `mode` of it and the photo's own `o` laid over at `a`. */
  const blended = (c: Rgb, o: Rgb, mode: number, a: number): Rgb => {
    const b = blend(mode, clamp01(c), clamp01(o));
    return c.map((v, i) => v + a * (b[i] - clamp01(c)[i])) as Rgb;
  };
  /** The worst channel error of `got` against `want` of the photo without
   *  Composite, but for column `seam`, which a mask's edge covers in part. */
  const worst = (got: Frame, base: Frame, want: (c: Rgb, x: number) => Rgb, seam = -1): number => {
    let err = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (x === seam) continue;
        const expected = want(pixel(base, x, y), x);
        pixel(got, x, y).forEach((v, i) => (err = Math.max(err, Math.abs(v - expected[i]))));
      }
    }
    return err;
  };

  for (const id of ["multiply", "screen", "softLight"] as const) {
    it(`blends ${id} at 60 % of the colour the stage receives, with no placement`, () => {
      const base = own(null);
      expect(worst(own({ [PARAM.opacity]: 60, [PARAM.mode]: MODE[id] }), base, (c) => blended(c, c, MODE[id], 0.6))).toBeLessThan(2e-3);
    });
  }

  it("leaves the photo as it is in Normal, its highlights past white included", () => {
    const base = own(null);
    expect(base.data.reduce((a, b) => Math.max(a, b), 0)).toBeGreaterThan(1.05);
    expect(worst(own({ [PARAM.opacity]: 100, [PARAM.mode]: MODE.normal }), base, (c) => c)).toBeLessThan(1e-4);
  });

  it("shows only inside a mask when the photo's opacity is 0", () => {
    const base = own(null);
    const masked = own({ [PARAM.opacity]: 0 }, [mask("right", 0.5, { [PARAM.opacity]: 100, [PARAM.mode]: MODE.multiply })]);
    expect(worst(masked, base, (c, x) => (x < W / 2 ? c : blended(c, c, MODE.multiply, 1)), W / 2)).toBeLessThan(2e-3);
    expect(worst(masked, base, (c) => c)).toBeGreaterThan(0.05);
  });

  it("blends each mask with the photo without its Composite, not with what the panel or another mask made", () => {
    const base = own(null);
    const everywhere = { [PARAM.opacity]: 100, [PARAM.mode]: MODE.multiply };
    const out = own({ [PARAM.opacity]: 50, [PARAM.mode]: MODE.screen }, [mask("a", -1, everywhere), mask("b", -1, everywhere)]);
    const want = (c: Rgb): Rgb => blended(blended(blended(c, c, MODE.screen, 0.5), c, MODE.multiply, 1), c, MODE.multiply, 1);
    expect(worst(out, base, want)).toBeLessThan(3e-3);
  });
});

/** The frame reads the photo SHIFT px to its left: its first columns lie past the edge. */
const SHIFT = 16;
const shiftStage: ProcessingStageContribution = {
  id: "test.shift",
  name: "Shift",
  phase: "geometry",
  uniforms: [],
  glsl: `srcUv.x -= ${(SHIFT / W).toFixed(8)};`,
};
/** Fills them with a copy from COPY px further right, or, for `nowhere`, says
 *  every pixel lies far outside, as a measuring frame does. */
const COPY = 32;
const fillStage = (nowhere = false): ProcessingStageContribution => ({
  id: "test.fill",
  name: "Fill",
  phase: "geometry",
  fillsFrame: true,
  uniforms: [],
  glsl: nowhere
    ? "slFilled = true; srcUv = vUv; slPlaceUv = vec2(-1000.0);"
    : `slFilled = true; if (srcUv.x < 0.0) srcUv.x += ${(COPY / W).toFixed(8)};`,
});

describe.skipIf(!PLACES)("past the photo's edge, where another extension fills the frame", () => {
  const drawn = (bag: Record<string, unknown> | null, place: SourcePlace): Frame =>
    withRenderer({ stages: [shiftStage, fillStage(), ...(bag ? [STAGE] : [])], pipeline: OPEN_PROBE }, (renderer) => {
      renderer.setImage(SOURCE);
      renderer.setParams(identityParams({ processVersion: CURRENT_PROCESS_VERSION }));
      renderer.setStageTextures({ [`${OVERLAY_KEY}#src`]: overlayTexture(overlayPixels()), [`${PLACE_TEXTURE_KEY}#p1`]: placeTexture(place, ASPECT, 1) });
      if (bag) renderer.setContributedParams({ [OVERLAY_KEY]: "src", [PLACE_TEXTURE_KEY]: "p1", ...bag });
      const f = renderer.readFloatFrame("pre-output", Infinity, { encoding: "perceptual" });
      if (!f) throw new Error("readFloatFrame returned null");
      return f;
    });

  // Laid across the photo's left edge, and where the copies come from.
  for (const x of [0.02, 0.3]) {
    it(`lays the overlay at ${x} once, straight on across the edge`, () => {
      const place = onWhole({ x, y: 0.5, scale: 40, angle: 0 });
      const base = drawn(null, place);
      const out = drawn({ [PARAM.opacity]: 100 }, place);
      // Where the overlay sits in the frame, which lies SHIFT px to the photo's left.
      const { err, covered } = check({ ...place, x: place.x + SHIFT / W }, out, base, normal);
      expect(covered).toBeGreaterThan(20);
      expect(err).toBeLessThan(5e-3);
    });
  }

  it("draws every other frame as the stage without places does, bit for bit", () => {
    const place = onWhole({ x: 0.4, y: 0.5, scale: 70, angle: 15 });
    const plain = compositeStage(BLEND_MODES.map((m) => m.label), false);
    const of = (stage: ProcessingStageContribution) =>
      withRenderer({ stages: [stage], pipeline: OPEN_PROBE }, (renderer) => {
        renderer.setImage(SOURCE);
        renderer.setParams(identityParams({ processVersion: CURRENT_PROCESS_VERSION, straighten: 8 }));
        renderer.setStageTextures({ [`${OVERLAY_KEY}#src`]: overlayTexture(overlayPixels()), [`${PLACE_TEXTURE_KEY}#p1`]: placeTexture(place, ASPECT, 1) });
        renderer.setContributedParams({ [OVERLAY_KEY]: "src", [PLACE_TEXTURE_KEY]: "p1", [PARAM.opacity]: 80 });
        return renderer.readFloatFrame("pre-output", Infinity, { encoding: "perceptual" })?.data;
      });
    expect(of(STAGE)).toEqual(of(plain));
  });
});
