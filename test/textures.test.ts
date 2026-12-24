// What the stage samples: the other photo below a marker row, and the
// placement as twelve floats with its own marker, so the opaque black core
// draws for a variant it holds nothing for draws no overlay.

import { describe, expect, it } from "vitest";
import { MARKER, OWN_MARKER, PLACE_MARKER, overlayTexture, ownTexture, placeTexture } from "../src/textures";

describe("the overlay texture", () => {
  it("holds the photo's rows below a marker row, opaque", () => {
    const pixels = { width: 2, height: 1, data: new Uint8ClampedArray([10, 20, 30, 7, 40, 50, 60, 9]) };
    const tex = overlayTexture(pixels);
    expect(tex).toMatchObject({ width: 2, height: 2, format: "rgba8" });
    expect([...tex.data]).toEqual([...MARKER, ...MARKER, 10, 20, 30, 255, 40, 50, 60, 255]);
  });
});

describe("the texture of a photo blended with itself", () => {
  it("is one texel, told apart from another photo's marker and from the opaque black core draws for none", () => {
    expect(ownTexture()).toMatchObject({ width: 1, height: 1, format: "rgba8" });
    expect([...ownTexture().data]).toEqual([...OWN_MARKER]);
    expect(OWN_MARKER).not.toEqual(MARKER);
    expect(OWN_MARKER[3]).toBeLessThan(255);
  });
});

describe("the place texture", () => {
  it("is three half-float texels, the second's alpha the marker", () => {
    const tex = placeTexture({ x: 0.5, y: 0.5, scale: 1, angle: 0, frameAspect: 1.5 }, 1.5, 3);
    expect(tex).toMatchObject({ width: 3, height: 1, format: "rgba16f", version: 3 });
    expect(tex.data).toBeInstanceOf(Float32Array);
    expect(tex.data[7]).toBe(PLACE_MARKER);
  });
});
