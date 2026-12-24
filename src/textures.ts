// Composite, a Safelight extension (GPL-3.0-or-later).
// The stage's textures. The overlay holds the other photo's 8-bit sRGB rows
// below one row of a marker colour, and the place texture's second texel
// carries a marker alpha, so the shader can tell data that is there from the opaque black core
// draws while a variant is missing or still loading, and draws no overlay.

import { PLACE_MARKER_VALUE, encodePlace, type SourcePlace } from "./placement";
import type { StageTextureData } from "./safelight";

/** The marker row's texel: red at half alpha, which no opaque photo has. */
export const MARKER: readonly number[] = [255, 0, 0, 128];

/** The one texel a photo blended with itself has for an overlay: green at half alpha. */
export const OWN_MARKER: readonly number[] = [0, 255, 0, 128];

export const PLACE_MARKER = PLACE_MARKER_VALUE;

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, rows top-down. */
  data: Uint8ClampedArray | Uint8Array;
}

/** The bytes the overlay texture of a `width` × `height` frame takes. */
export function overlayBytes(width: number, height: number): number {
  return 4 * width * (height + 1);
}

export function overlayTexture(px: Pixels): StageTextureData {
  const { width, height } = px;
  const data = new Uint8Array(4 * width * (height + 1));
  for (let x = 0; x < width; x++) data.set(MARKER, 4 * x);
  data.set(px.data.subarray(0, 4 * width * height), 4 * width);
  for (let i = 0; i < width * height; i++) data[4 * (width + i) + 3] = 255;
  return { data, width, height: height + 1, format: "rgba8", version: 1 };
}

export function ownTexture(): StageTextureData {
  return { data: new Uint8Array(OWN_MARKER), width: 1, height: 1, format: "rgba8", version: 1 };
}

export function placeTexture(place: SourcePlace, aspect: number, version: number): StageTextureData {
  return { data: encodePlace(place, aspect), width: 3, height: 1, format: "rgba16f", version };
}
