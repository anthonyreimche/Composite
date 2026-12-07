// Where the overlay sits: in the frame the person sees (the crop), carried
// onto the photo's source UV for the stage's glsl (glsl.ts) by the photo's
// geometry, and the drags the on-image handles turn into placements.

import { describe, expect, it } from "vitest";
import { DEFAULT_PLACE, type Place } from "../src/params";
import {
  angleAfterDrag,
  corners,
  decodePlace,
  encodePlace,
  fitHeight,
  frameOf,
  fromFrame,
  onSource,
  overlayUv,
  rotateHandle,
  scaleAfterDrag,
  toFrame,
  type Frame,
  type Pt,
} from "../src/placement";
import { geometry, WHOLE } from "./support/geometry";

const place = (over: Partial<Place>): Place => ({ ...DEFAULT_PLACE, ...over });

const near = (got: Pt, want: Pt, digits = 9) => {
  expect(got.x).toBeCloseTo(want.x, digits);
  expect(got.y).toBeCloseTo(want.y, digits);
};

const whole = (aspect = 1.5): Frame => frameOf(geometry(WHOLE, 0, aspect), aspect);

describe("fitting", () => {
  it("fits the overlay inside the frame at 100 %", () => {
    expect(fitHeight(1.5, 1.5)).toBe(1);
    expect(fitHeight(1.5, 2 / 3)).toBe(1);
    expect(fitHeight(1.5, 3)).toBe(0.5);
  });
});

describe("the frame on the photo", () => {
  it("is the whole photo, unmoved, on a photo with no crop", () => {
    expect(onSource(DEFAULT_PLACE, whole())).toEqual({ x: 0.5, y: 0.5, scale: 1, angle: 0, frameAspect: 1.5 });
  });

  it("fits the overlay inside the crop at 100 %, not inside the uncropped photo", () => {
    // A square crop in the right half of a 3:2 photo, and a 3:2 overlay.
    const frame = frameOf(geometry({ x: 0.5, y: 0.25, width: 1 / 3, height: 0.5 }), 1.5);
    expect(frame.aspect).toBeCloseTo(1, 9);
    const c = corners(onSource(DEFAULT_PLACE, frame), 1.5, 1.5);
    // As wide as the crop (a third of the photo's width), two thirds as high.
    near(c[0], { x: 0.5, y: 0.5 - 1 / 6 });
    near(c[2], { x: 0.5 + 1 / 3, y: 0.5 + 1 / 6 });
  });

  it("takes points between the frame and the photo both ways", () => {
    const frame = frameOf(geometry({ x: 0.1, y: 0.2, width: 0.6, height: 0.5 }, 7), 1.5);
    const p = { x: 0.3, y: 0.8 };
    near(toFrame(frame, fromFrame(frame, p)), p);
  });

  it("keeps the overlay upright in a straightened frame, fitted to it", () => {
    const frame = frameOf(geometry({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, 10), 1.5);
    const inFrame = corners(onSource(DEFAULT_PLACE, frame), 1.5, 1.5).map((pt) => toFrame(frame, pt));
    near(inFrame[0], { x: 0, y: 0 }, 6);
    near(inFrame[1], { x: 1, y: 0 }, 6);
    near(inFrame[2], { x: 1, y: 1 }, 6);
    near(inFrame[3], { x: 0, y: 1 }, 6);
  });

  it("stays where it was in the frame when the photo is cropped again", () => {
    const p = place({ x: 0.7, y: 0.3, scale: 40, angle: 15 });
    for (const region of [WHOLE, { x: 0.2, y: 0.1, width: 0.5, height: 0.6 }, { x: 0.5, y: 0.5, width: 0.25, height: 0.5 }]) {
      const frame = frameOf(geometry(region), 1.5);
      near(toFrame(frame, onSource(p, frame)), { x: 0.7, y: 0.3 });
      for (const pt of corners(onSource(p, frame), 1.5, 1.5).map((c) => toFrame(frame, c))) {
        expect(pt.x).toBeGreaterThan(0);
        expect(pt.x).toBeLessThan(1);
        expect(pt.y).toBeGreaterThan(0);
        expect(pt.y).toBeLessThan(1);
      }
    }
  });
});

describe("the overlay's texture coordinates", () => {
  const sp = (over: Partial<Place>, aspect = 1.5) => onSource(place(over), whole(aspect));

  it("covers the whole photo when both share a shape, unmoved", () => {
    expect(overlayUv(0.5, 0.5, sp({}), 1.5, 1.5)).toEqual([0.5, 0.5]);
    const [u, v] = overlayUv(0.1, 0.9, sp({}), 1.5, 1.5) ?? [];
    expect(u).toBeCloseTo(0.1, 9);
    expect(v).toBeCloseTo(0.9, 9);
  });

  it("is none outside the overlay", () => {
    expect(overlayUv(0.1, 0.5, sp({ scale: 50 }), 1.5, 1.5)).toBeNull();
  });

  it("turns the overlay clockwise on the photo for a positive angle", () => {
    // A square overlay on a square photo, half size, a quarter turn: the
    // overlay's top edge now faces right.
    const [u, v] = overlayUv(0.7, 0.5, sp({ scale: 50, angle: 90 }, 1), 1, 1) ?? [];
    expect(u).toBeCloseTo(0.5, 9);
    expect(v).toBeCloseTo(0.1, 9);
  });

  it("keeps the overlay's own shape on a photo of another shape", () => {
    // Square overlay on a 2:1 photo: fitted to the height, as wide as high.
    const [u] = overlayUv(0.5 + 0.25 / 2, 0.5, sp({}, 2), 2, 1) ?? [];
    expect(u).toBeCloseTo(0.75, 9);
    expect(overlayUv(0.8, 0.5, sp({}, 2), 2, 1)).toBeNull();
  });
});

describe("the handles", () => {
  it("puts the corners at the photo's corners for the default place", () => {
    const c = corners(onSource(DEFAULT_PLACE, whole()), 1.5, 1.5);
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].forEach(([x, y], i) => near(c[i], { x, y }));
  });

  it("puts the rotate handle above the top edge's middle, turning with it", () => {
    near(rotateHandle(onSource(place({ scale: 50 }), whole(1)), 1, 1, 0.1), { x: 0.5, y: 0.15 });
    near(rotateHandle(onSource(place({ scale: 50, angle: 90 }), whole(1)), 1, 1, 0.1), { x: 0.85, y: 0.5 });
  });

  it("scales by how much farther from the centre a corner is dragged, to a hundredth", () => {
    const centre = { x: 0.5, y: 0.5 };
    const start = { x: 1, y: 1 };
    expect(scaleAfterDrag(place({ scale: 50 }), centre, start, { x: 1.5, y: 1.5 }, 1.5)).toBe(100);
    expect(scaleAfterDrag(place({ scale: 50 }), centre, start, { x: 0.5, y: 0.5 }, 1.5)).toBe(1);
    expect(scaleAfterDrag(place({ scale: 300 }), centre, start, { x: 2.5, y: 2.5 }, 1.5)).toBe(400);
    const odd = scaleAfterDrag(place({ scale: 50 }), centre, start, { x: 1.2345678, y: 1.3456789 }, 1.5);
    expect(odd).toBe(Math.round(odd * 100) / 100);
  });

  it("rotates by the angle the pointer turns about the centre, clockwise positive, to a hundredth", () => {
    const centre = { x: 0.5, y: 0.5 };
    expect(angleAfterDrag(place({ angle: 10 }), centre, { x: 0.5, y: 0.2 }, { x: 0.8, y: 0.5 }, 1)).toBe(100);
    expect(angleAfterDrag(place({ angle: 170 }), centre, { x: 0.5, y: 0.2 }, { x: 0.8, y: 0.5 }, 1)).toBe(-100);
    const odd = angleAfterDrag(place({ angle: 0 }), centre, { x: 0.5, y: 0.2 }, { x: 0.6123, y: 0.2345 }, 1);
    expect(odd).toBe(Math.round(odd * 100) / 100);
  });
});

describe("the place texture's numbers", () => {
  it("keeps the centre to well under a pixel through half floats, by a coarse and a fine part", () => {
    const sp = { x: 0.123456, y: 0.987654, scale: 0.37, angle: -42, frameAspect: 1.25 };
    const data = encodePlace(sp, 1.5);
    expect(data).toHaveLength(12);
    expect((data[0] * 1024) % 1).toBe(0);
    expect(data[1]).toBeGreaterThanOrEqual(0);
    expect(data[1]).toBeLessThan(1);
    const back = decodePlace(data);
    expect(back.place.x).toBeCloseTo(sp.x, 9);
    expect(back.place.y).toBeCloseTo(sp.y, 9);
    expect(back.place.scale).toBeCloseTo(0.37, 6);
    expect(back.place.angle).toBeCloseTo(-42, 4);
    expect(back.place.frameAspect).toBeCloseTo(1.25, 6);
    expect(back.aspect).toBe(1.5);
  });

  it("carries a centre off the photo too", () => {
    const back = decodePlace(encodePlace({ x: -0.25, y: 1.25, scale: 1, angle: 0, frameAspect: 1 }, 1));
    expect(back.place.x).toBeCloseTo(-0.25, 9);
    expect(back.place.y).toBeCloseTo(1.25, 9);
  });
});
