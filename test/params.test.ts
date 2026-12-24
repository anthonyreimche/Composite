// The photo's Composite values as the bag keeps them: every read validates,
// since presets, pastes and hand-edited bags arrive unchecked.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLACE,
  OWN,
  PARAM,
  START_OPACITY,
  clearedPatch,
  readMode,
  readName,
  readOpacity,
  readPlace,
  readSource,
  sourcePatch,
} from "../src/params";

describe("the source photo", () => {
  it("is the photo id the overlay texture's variant names", () => {
    expect(readSource({ [PARAM.overlay]: "a1B2-c_3" })).toBe("a1B2-c_3");
  });

  it.each([[undefined], [""], [42], ["has space"], ["x".repeat(65)], ["../etc"]])("is none for %j", (v) => {
    expect(readSource({ [PARAM.overlay]: v })).toBeNull();
  });

  it("keeps the source's file name for when it has gone", () => {
    expect(readName({ [PARAM.name]: "IMG_1.NEF" })).toBe("IMG_1.NEF");
    expect(readName({ [PARAM.name]: 3 })).toBeNull();
  });
});

describe("the placement", () => {
  it("is centred, the overlay fitted inside the photo, unrotated, by default", () => {
    expect(readPlace({})).toEqual(DEFAULT_PLACE);
    expect(DEFAULT_PLACE).toEqual({ x: 0.5, y: 0.5, scale: 100, angle: 0 });
  });

  it("holds each value to its range and reads a broken one as its default", () => {
    const place = readPlace({ [PARAM.place]: { x: 9, y: -9, scale: 1000, angle: Number.NaN } });
    expect(place).toEqual({ x: 1.5, y: -0.5, scale: 400, angle: 0 });
    expect(readPlace({ [PARAM.place]: { x: 0.2, y: 0.3, scale: 0.5, angle: -270 } })).toEqual({ x: 0.2, y: 0.3, scale: 1, angle: -180 });
    expect(readPlace({ [PARAM.place]: "nonsense" })).toEqual(DEFAULT_PLACE);
  });
});

describe("blending", () => {
  it("starts at no opacity (the stage at rest) and Normal", () => {
    expect(readOpacity({})).toBe(0);
    expect(readMode({})).toBe(0);
  });

  it("holds opacity to 0–100 and the mode to a whole mode index", () => {
    expect(readOpacity({ [PARAM.opacity]: 140 })).toBe(100);
    expect(readMode({ [PARAM.mode]: 3.6 })).toBe(0);
    expect(readMode({ [PARAM.mode]: 16 })).toBe(0);
    expect(readMode({ [PARAM.mode]: 9 })).toBe(9);
  });
});

describe("choosing and removing", () => {
  it("names the photo, its file name, and full opacity for a photo with none yet", () => {
    expect(sourcePatch({}, "p2", "IMG_2.JPG")).toEqual({ [PARAM.overlay]: "p2", [PARAM.name]: "IMG_2.JPG", [PARAM.opacity]: START_OPACITY });
  });

  it("keeps the opacity, mode and placement already set", () => {
    expect(sourcePatch({ [PARAM.opacity]: 40 }, "p2", "IMG_2.JPG")).toEqual({ [PARAM.overlay]: "p2", [PARAM.name]: "IMG_2.JPG" });
  });

  it("names no file for the photo itself", () => {
    expect(readSource({ [PARAM.overlay]: OWN })).toBe(OWN);
    expect(sourcePatch({}, OWN)).toEqual({ [PARAM.overlay]: OWN, [PARAM.name]: undefined, [PARAM.opacity]: START_OPACITY });
  });

  it("clears every value of the stage's", () => {
    const cleared = clearedPatch();
    for (const key of Object.values(PARAM)) expect(cleared).toHaveProperty(key, undefined);
  });
});
