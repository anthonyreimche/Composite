// Composite, a Safelight extension (GPL-3.0-or-later).
// Where the overlay sits. A Place is kept in the frame the person sees, the
// crop of the straightened and transformed photo (api.develop.geometry): its
// centre in the frame's UV, its size a percent of the largest it can be inside
// the frame keeping its own shape, its angle clockwise on the frame. So a
// later crop or straighten keeps it where it was in the frame, never leaves it
// outside, and Develop, thumbnails and exports each draw it from the photo's
// own geometry.
//
// The stage draws on the source, so onSource carries a Place there as a
// SourcePlace: lengths in photo heights (the photo is `aspect` wide and 1
// high), v down as source UV runs, the angle clockwise on the photo. glsl.ts
// draws by the same sums; the handles use the rest.

import { RANGES, type Place } from "./params";
import type { CropRect, PhotoGeometry } from "./safelight";

export interface Pt {
  x: number;
  y: number;
}

/** The frame on the photo. */
export interface Frame {
  /** The region of the transformed image the frame shows. */
  region: CropRect;
  /** The transformed image to the source, and back (geometry's). */
  inverse: readonly number[];
  forward: readonly number[];
  /** The photo's width over its height. */
  photoAspect: number;
  /** The frame's width over its height. */
  aspect: number;
}

/** A Place on the source, as the place texture carries it. */
export interface SourcePlace {
  /** The centre, in source UV. */
  x: number;
  y: number;
  /** The overlay's height at its fitted size, in photo heights per frame
   *  height, times the Size percent over 100. */
  scale: number;
  /** Degrees, clockwise on the photo. */
  angle: number;
  /** The frame's width over its height, which the overlay is fitted inside. */
  frameAspect: number;
}

const RAD = Math.PI / 180;

const hundredth = (v: number) => Math.round(v * 100) / 100;

const wrapAngle = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export function frameOf(geometry: PhotoGeometry, photoAspect: number): Frame {
  const { region, inverse, forward } = geometry;
  return { region, inverse, forward, photoAspect, aspect: (region.width * photoAspect) / region.height };
}

function project(m: readonly number[], p: Pt): Pt {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w };
}

/** How far a step `d` at `p` moves through `m`, to first order. */
function stepThrough(m: readonly number[], p: Pt, d: Pt): Pt {
  const q = [m[0] * p.x + m[1] * p.y + m[2], m[3] * p.x + m[4] * p.y + m[5], m[6] * p.x + m[7] * p.y + m[8]];
  const along = (row: number) =>
    ((m[row * 3] * q[2] - q[row] * m[6]) * d.x + (m[row * 3 + 1] * q[2] - q[row] * m[7]) * d.y) / (q[2] * q[2]);
  return { x: along(0), y: along(1) };
}

const inImage = (f: Frame, p: Pt): Pt => ({ x: f.region.x + p.x * f.region.width, y: f.region.y + p.y * f.region.height });

/** A point of the frame (0 to 1, v down) → source UV. */
export function fromFrame(f: Frame, p: Pt): Pt {
  return project(f.inverse, inImage(f, p));
}

/** Source UV → the point of the frame. */
export function toFrame(f: Frame, p: Pt): Pt {
  const t = project(f.forward, p);
  return { x: (t.x - f.region.x) / f.region.width, y: (t.y - f.region.y) / f.region.height };
}

/** `place` on the source: where its centre falls, and how much the frame is
 *  scaled and turned there on its way to the photo. */
export function onSource(place: Place, f: Frame): SourcePlace {
  const at = inImage(f, place);
  const centre = project(f.inverse, at);
  const a = f.photoAspect;
  const h = f.region.height;
  // One frame height right and one down, in photo heights.
  const r = stepThrough(f.inverse, at, { x: h / a, y: 0 });
  const d = stepThrough(f.inverse, at, { x: 0, y: h });
  const right = { x: r.x * a, y: r.y };
  const down = { x: d.x * a, y: d.y };
  const k = Math.sqrt(Math.abs(right.x * down.y - right.y * down.x));
  return {
    x: centre.x,
    y: centre.y,
    scale: (k * place.scale) / 100,
    angle: wrapAngle(place.angle + Math.atan2(right.y, right.x) / RAD),
    frameAspect: f.aspect,
  };
}

/** The overlay's height at 100 %, in frame heights. */
export function fitHeight(frameAspect: number, overlayAspect: number): number {
  return Math.min(1, frameAspect / overlayAspect);
}

function size(sp: SourcePlace, overlayAspect: number): { w: number; h: number } {
  const h = fitHeight(sp.frameAspect, overlayAspect) * sp.scale;
  return { w: h * overlayAspect, h };
}

/** Overlay-local point (photo heights, from its centre) → source UV. */
function toPhoto(sp: SourcePlace, aspect: number, q: Pt): Pt {
  const a = sp.angle * RAD;
  const dx = Math.cos(a) * q.x - Math.sin(a) * q.y;
  const dy = Math.sin(a) * q.x + Math.cos(a) * q.y;
  return { x: sp.x + dx / aspect, y: sp.y + dy };
}

/** The overlay's UV (0 to 1, v down) at source UV (u, v), or null outside it. */
export function overlayUv(u: number, v: number, sp: SourcePlace, aspect: number, overlayAspect: number): [number, number] | null {
  const { w, h } = size(sp, overlayAspect);
  const a = sp.angle * RAD;
  const dx = (u - sp.x) * aspect;
  const dy = v - sp.y;
  const qx = Math.cos(a) * dx + Math.sin(a) * dy;
  const qy = -Math.sin(a) * dx + Math.cos(a) * dy;
  const ou = qx / w + 0.5;
  const ov = qy / h + 0.5;
  return ou >= 0 && ou <= 1 && ov >= 0 && ov <= 1 ? [ou, ov] : null;
}

/** The overlay's corners in source UV: top left, top right, bottom right, bottom left. */
export function corners(sp: SourcePlace, aspect: number, overlayAspect: number): Pt[] {
  const { w, h } = size(sp, overlayAspect);
  return [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ].map((q) => toPhoto(sp, aspect, q));
}

/** The rotate handle: `offset` photo heights above the middle of the top edge. */
export function rotateHandle(sp: SourcePlace, aspect: number, overlayAspect: number, offset: number): Pt {
  const { h } = size(sp, overlayAspect);
  return toPhoto(sp, aspect, { x: 0, y: -h / 2 - offset });
}

const span = (from: Pt, to: Pt, aspect: number): Pt => ({ x: (to.x - from.x) * aspect, y: to.y - from.y });

/** The scale once a corner pressed at `start` is dragged to `now`, points of
 *  a frame `aspect` wide; to a hundredth of a percent. */
export function scaleAfterDrag(place: Place, centre: Pt, start: Pt, now: Pt, aspect: number): number {
  const a = span(centre, start, aspect);
  const b = span(centre, now, aspect);
  const from = Math.hypot(a.x, a.y);
  if (from <= 0) return place.scale;
  const scale = (place.scale * Math.hypot(b.x, b.y)) / from;
  return hundredth(Math.min(RANGES.scale.max, Math.max(RANGES.scale.min, scale)));
}

/** The angle once the rotate handle pressed at `start` is dragged to `now`,
 *  within −180 to 180, to a hundredth of a degree as Crop stores its angle. */
export function angleAfterDrag(place: Place, centre: Pt, start: Pt, now: Pt, aspect: number): number {
  const a = span(centre, start, aspect);
  const b = span(centre, now, aspect);
  const turned = (Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x)) / RAD;
  return hundredth(wrapAngle(place.angle + turned));
}

/** Where the centre and corners sit, as the place texture carries them: the
 *  centre as a coarse part in 1024ths and the rest scaled up, so half floats
 *  keep it to millionths. */
const FINE = 1024;

export function encodePlace(sp: SourcePlace, aspect: number): Float32Array {
  const split = (v: number): [number, number] => {
    const coarse = Math.floor(v * FINE) / FINE;
    return [coarse, (v - coarse) * FINE];
  };
  return new Float32Array([
    ...split(sp.x),
    ...split(sp.y),
    sp.scale,
    sp.angle / 360,
    aspect,
    PLACE_MARKER_VALUE,
    sp.frameAspect,
    0,
    0,
    0,
  ]);
}

export function decodePlace(data: ArrayLike<number>): { place: SourcePlace; aspect: number } {
  return {
    place: {
      x: data[0] + data[1] / FINE,
      y: data[2] + data[3] / FINE,
      scale: data[4],
      angle: data[5] * 360,
      frameAspect: data[8],
    },
    aspect: data[6],
  };
}

/** The place texture's second texel's alpha: no photo's place has it unset. */
export const PLACE_MARKER_VALUE = 0.5;
