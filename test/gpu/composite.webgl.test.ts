// Composite, a Safelight extension (GPL-3.0-or-later).
// The stage on the real renderer (run via `npm run test:gpu`): it compiles
// with core's slBlend, draws nothing while either texture is missing, lays
// the overlay where placement.ts says it sits (moved, sized and turned, in the
// whole photo, a crop and a straightened crop), and blends by core's
// reference of each mode.
//
// Read at "pre-output" in the perceptual space: float32 `c` as every stage
// left it, so the frame without the stage is the `c` the stage received.

import { describe, expect, it } from "vitest";
import { compositeStage } from "@composite/stage";
import { OVERLAY_TEXTURE, PARAM, PLACE_TEXTURE, STAGE_ID, type Place } from "@composite/params";
import { frameOf, onSource, overlayUv, type SourcePlace } from "@composite/placement";
import { overlayTexture, placeTexture } from "@composite/textures";
import { MODE, blend, type Rgb } from "@/rendering/blend-modes";
import { CURRENT_PROCESS_VERSION } from "@/catalog/types";
import {
  OPEN_PROBE,
  type Frame,
  floatImage,
  identityParams,
  rendererBuildError,
  withRenderer,
} from "@/rendering/webgl/webgl.test-support";
import { geometry } from "@composite-test/support/geometry";

const W = 64;
const H = 32;
const ASPECT = W / H;
const STAGE = compositeStage();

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
