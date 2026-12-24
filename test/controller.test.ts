// The other photo and the placement, as core's providers ask for them, and
// what choosing a photo writes. The host is a plain fake: photos by id, the
// open photo's bag, each photo's stored look, and a renderer that records
// what it was asked to draw.

import { describe, expect, it } from "vitest";
import { CompositeController, MAX_TEXTURE_BYTES, OVERLAY_EDGE, overlayEdge, type CompositeHost, type PhotoRecord } from "../src/controller";
import { DEFAULT_PLACE, OWN, PARAM, START_OPACITY, clearedPatch, type Bag } from "../src/params";
import { decodePlace, frameOf, onSource } from "../src/placement";
import { MARKER, OWN_MARKER, overlayBytes, type Pixels } from "../src/textures";
import type { CropRect, DevelopParams, StageTextureData } from "../src/safelight";
import { geometry, WHOLE } from "./support/geometry";

interface Render {
  id: string;
  params: DevelopParams;
  bag: Record<string, unknown>;
  maxEdge: number;
}

function rig(open = "base") {
  const photos = new Map<string, PhotoRecord>([
    ["base", { id: "base", filename: "BASE.NEF", width: 6000, height: 4000 }],
    ["src", { id: "src", filename: "SRC.JPG", width: 4000, height: 4000 }],
    ["loop", { id: "loop", filename: "LOOP.JPG", width: 3000, height: 2000 }],
    ["a", { id: "a", filename: "A.JPG", width: 3000, height: 2000 }],
    ["b", { id: "b", filename: "B.JPG", width: 3000, height: 2000 }],
    ["c", { id: "c", filename: "C.JPG", width: 3000, height: 2000 }],
    ["d", { id: "d", filename: "D.JPG", width: 3000, height: 2000 }],
  ]);
  const looks = new Map<string, Record<string, unknown>>([
    ["src", { "other.stage.amount": 3, [PARAM.overlay]: "elsewhere", [PARAM.opacity]: 80 }],
    ["loop", { [PARAM.overlay]: "base", [PARAM.opacity]: 100 }],
  ]);
  // Each photo's crop, as its params hold it for the fake geometry.
  const crops = new Map<string, CropRect>();
  const paramsOf = (id: string) => ({ exposure: 0, crop: crops.get(id) ?? WHOLE }) as unknown as DevelopParams;
  const renders: Render[] = [];
  const places = new Map<string, StageTextureData | null>();
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const state = {
    openId: open as string | null,
    bag: {} as Record<string, unknown>,
    aspect: 1.5 as number | null,
    viewEdge: 2560,
    frame: { width: 2, height: 1, data: new Uint8ClampedArray([1, 2, 3, 4, 5, 6, 7, 8]) } as Pixels | null,
  };
  const params = paramsOf("src");
  const host: CompositeHost = {
    photo: (id) => photos.get(id),
    nameOf: (photo) => (photo.copyName ? `${photo.filename}~${photo.copyName}` : photo.filename),
    openPhotoId: () => state.openId,
    openBag: () => state.bag,
    openParams: () => paramsOf(state.openId ?? ""),
    openAspect: () => state.aspect,
    viewEdge: () => state.viewEdge,
    geometry: (p, aspect) => geometry((p as unknown as { crop: CropRect }).crop, 0, aspect),
    setBag: (patch) => {
      state.bag = { ...state.bag, ...patch };
      for (const [k, v] of Object.entries(patch)) if (v === undefined) delete state.bag[k];
    },
    commit: async (label, detail) => void (commits.push(label), details.push(detail)),
    look: async (id) => {
      if (!photos.has(id)) throw new Error("not in the catalogue");
      return { params: paramsOf(id), paramBag: { ...(looks.get(id) ?? {}) } };
    },
    renderFrame: async (id, p, bag, maxEdge) => {
      renders.push({ id, params: p, bag, maxEdge });
      return state.frame;
    },
    setPlaceTexture: (id, tex) => void places.set(id, tex),
  };
  const controller = new CompositeController(host);
  return { controller, photos, looks, crops, renders, places, commits, details, state, params };
}

const signal = new AbortController().signal;
const VIEW = { export: false };
const EXPORT = { export: true };

describe("the overlay variant", () => {
  it("draws an export's copy of the source with its own edit, its own Composite left out, as large as core holds it", async () => {
    const { controller, renders, params } = rig();
    const tex = await controller.provideOverlay("src", signal, {}, EXPORT);
    expect(renders).toEqual([{ id: "src", params, bag: { "other.stage.amount": 3, ...clearedPatch() }, maxEdge: overlayEdge(1) }]);
    expect(tex).toMatchObject({ width: 2, height: 2, format: "rgba8" });
    expect([...(tex?.data ?? []).slice(0, 4)]).toEqual([...MARKER]);
  });

  it("asks for a frame whose texture core takes (64 MB), whatever the source's shape", async () => {
    const { controller, photos, renders } = rig();
    for (const [w, h] of [
      [5496, 3672],
      [6000, 4000],
      [4000, 3000],
      [4000, 4000],
      [3672, 5496],
      [8000, 2000],
    ]) {
      photos.set("src", { id: "src", filename: "SRC.JPG", width: w, height: h });
      await controller.provideOverlay("src", signal, {}, EXPORT);
      const edge = renders.at(-1)?.maxEdge ?? Infinity;
      const ratio = Math.max(w / h, h / w);
      expect(edge).toBeLessThanOrEqual(OVERLAY_EDGE);
      expect(edge).toBeGreaterThanOrEqual(4000);
      expect(overlayBytes(edge, Math.ceil(edge / ratio))).toBeLessThanOrEqual(MAX_TEXTURE_BYTES);
      expect(overlayBytes(Math.ceil(edge / ratio), edge)).toBeLessThanOrEqual(MAX_TEXTURE_BYTES);
    }
    expect(MAX_TEXTURE_BYTES).toBe(64 * 1024 * 1024);
  });

  it("sizes the frame by the source's own crop", async () => {
    const { controller, crops, renders } = rig();
    crops.set("src", { x: 0, y: 0.25, width: 1, height: 0.5 });
    await controller.provideOverlay("src", signal, {}, EXPORT);
    expect(renders.at(-1)?.maxEdge).toBe(overlayEdge(2));
  });

  it("draws the live view's and thumbnails' copy at the edge Develop draws at, within what core holds", async () => {
    const { controller, renders, state } = rig();
    await controller.provideOverlay("src", signal, {}, VIEW);
    expect(renders.at(-1)?.maxEdge).toBe(2560);
    state.viewEdge = 8192;
    await controller.provideOverlay("src", signal, {}, VIEW);
    expect(renders.at(-1)?.maxEdge).toBe(overlayEdge(1));
  });

  it("shows the panel busy for the view's copy, not while an export draws its own", async () => {
    const { controller } = rig();
    const run = controller.provideOverlay("src", signal, {}, EXPORT);
    expect(controller.drawing("src")).toBe(false);
    await run;
  });

  it("says the source couldn't be drawn, drawing nothing, when its frame is more than core takes", async () => {
    const { controller, state } = rig();
    state.frame = { width: 5496, height: 3672, data: new Uint8ClampedArray(0) };
    await expect(controller.provideOverlay("src", signal)).resolves.toBeNull();
    expect(controller.failed("src")).toBe(true);
    expect(controller.status({ [PARAM.overlay]: "src" })).toMatchObject({ kind: "failed" });
  });

  it("draws nothing, asking nothing of the renderer, for a photo no longer in the catalogue", async () => {
    const { controller, renders } = rig();
    await expect(controller.provideOverlay("gone", signal)).resolves.toBeNull();
    expect(renders).toEqual([]);
  });

  it("draws nothing when the source can't be rendered, and says so", async () => {
    const { controller, state } = rig();
    state.frame = null;
    await expect(controller.provideOverlay("src", signal)).resolves.toBeNull();
    expect(controller.failed("src")).toBe(true);
    state.frame = { width: 1, height: 1, data: new Uint8ClampedArray(4) };
    await controller.provideOverlay("src", signal);
    expect(controller.failed("src")).toBe(false);
  });

  it("says it is drawing a source while its render runs, and not after, whatever the outcome", async () => {
    const { controller, state } = rig();
    const seen: boolean[] = [];
    controller.onChange(() => seen.push(controller.drawing("src")));
    const run = controller.provideOverlay("src", signal);
    expect(controller.drawing("src")).toBe(true);
    await run;
    expect(controller.drawing("src")).toBe(false);
    expect(seen).toContain(true);
    state.frame = null;
    const failing = controller.provideOverlay("src", signal);
    expect(controller.drawing("src")).toBe(true);
    await failing;
    expect(controller.drawing("src")).toBe(false);
  });

  it("is only a marker for a photo blended with itself, in the view and an export alike: it waits on no render, its own least of all", async () => {
    const { controller, renders } = rig();
    for (const use of [VIEW, EXPORT]) {
      const tex = await controller.provideOverlay(OWN, signal, { [PARAM.overlay]: OWN }, use);
      expect(tex).toMatchObject({ width: 1, height: 1, format: "rgba8" });
      expect([...(tex?.data ?? [])]).toEqual([...OWN_MARKER]);
    }
    expect(renders).toEqual([]);
    expect(controller.drawing(OWN)).toBe(false);
  });

  it("skips the render once nothing needs the variant", async () => {
    const { controller, renders } = rig();
    const gone = new AbortController();
    gone.abort();
    await expect(controller.provideOverlay("src", gone.signal)).resolves.toBeNull();
    expect(renders).toEqual([]);
  });
});

describe("the place variant", () => {
  it("is the photo's placement in its frame, carried onto its source", async () => {
    const { controller } = rig("other");
    const bag: Bag = { [PARAM.overlay]: "src", [PARAM.place]: { x: 0.25, y: 0.75, scale: 50, angle: 30 } };
    const tex = await controller.providePlace("loop", signal, bag);
    const back = decodePlace(tex?.data ?? []);
    expect(back.place.x).toBeCloseTo(0.25, 6);
    expect(back.place.scale).toBeCloseTo(0.5, 3);
    expect(back.place.frameAspect).toBeCloseTo(1.5, 3);
    expect(back.aspect).toBeCloseTo(1.5, 6);
  });

  it("fits a cropped photo's overlay inside its crop, by its own params", async () => {
    const { controller, crops } = rig("other");
    const crop = { x: 0.5, y: 0.25, width: 1 / 3, height: 0.5 };
    crops.set("loop", crop);
    const tex = await controller.providePlace("loop", signal, { [PARAM.overlay]: "src" });
    const want = onSource(DEFAULT_PLACE, frameOf(geometry(crop, 0, 1.5), 1.5));
    const back = decodePlace(tex?.data ?? []);
    expect(back.place.x).toBeCloseTo(want.x, 6);
    expect(back.place.y).toBeCloseTo(want.y, 6);
    expect(back.place.scale).toBeCloseTo(0.5, 3);
    expect(back.place.frameAspect).toBeCloseTo(1, 3);
  });

  it("is the same for a photo drawn away from Develop (an export, a thumbnail) as for it open", async () => {
    const { controller, crops, places, state } = rig("base");
    crops.set("base", { x: 0.1, y: 0.2, width: 0.6, height: 0.5 });
    state.bag = { [PARAM.overlay]: "src", [PARAM.place]: { x: 0.4, y: 0.6, scale: 70, angle: -12 } };
    controller.syncOpen();
    const open = places.get("base");
    state.openId = "other";
    const away = await controller.providePlace("base", signal, state.bag);
    expect([...(away?.data ?? [])]).toEqual([...(open?.data ?? [])]);
  });

  it("is set again for the open photo when its crop changes", () => {
    const { controller, crops, places, state } = rig();
    state.bag = { [PARAM.overlay]: "src" };
    controller.syncOpen();
    const first = places.get("base");
    crops.set("base", { x: 0, y: 0, width: 0.5, height: 0.5 });
    controller.syncOpen();
    const second = places.get("base");
    expect(second?.version).toBeGreaterThan(first?.version ?? 0);
    expect(decodePlace(second?.data ?? []).place.x).toBeCloseTo(0.25, 6);
  });

  it("is none for a photo without an overlay, or not in the catalogue", async () => {
    const { controller } = rig();
    await expect(controller.providePlace("loop", signal, {})).resolves.toBeNull();
    await expect(controller.providePlace("gone", signal, { [PARAM.overlay]: "src" })).resolves.toBeNull();
  });

  it("sets the open photo's from its bag as it changes, and takes it back when the overlay goes", () => {
    const { controller, places, state } = rig();
    state.bag = { [PARAM.overlay]: "src", [PARAM.place]: { ...DEFAULT_PLACE, x: 0.3 } };
    controller.syncOpen();
    const first = places.get("base");
    expect(decodePlace(first?.data ?? []).place.x).toBeCloseTo(0.3, 6);
    controller.syncOpen();
    expect(places.get("base")).toBe(first);
    state.bag = { ...state.bag, [PARAM.place]: { ...DEFAULT_PLACE, x: 0.4 } };
    controller.syncOpen();
    expect(places.get("base")?.version).toBeGreaterThan(first?.version ?? 0);
    state.bag = {};
    controller.syncOpen();
    expect(places.get("base")).toBeNull();
  });

  it("lets the last photo's go when another opens", () => {
    const { controller, places, state } = rig();
    state.bag = { [PARAM.overlay]: "src" };
    controller.syncOpen();
    state.openId = "src";
    state.bag = {};
    controller.syncOpen();
    expect(places.get("base")).toBeNull();
  });
});

describe("choosing a photo", () => {
  it("lays it over the open photo as one undo step", async () => {
    const { controller, state, commits, details } = rig();
    await controller.choose("src");
    expect(state.bag).toEqual({ [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG", [PARAM.opacity]: START_OPACITY });
    expect(commits).toEqual(["Composite: choose photo"]);
    expect(details).toEqual(["SRC.JPG"]);
  });

  it("blends the open photo with itself as one undo step, naming no photo, so a paste blends each photo with itself", async () => {
    const { controller, state, commits, details } = rig();
    await controller.choose("base");
    expect(state.bag).toEqual({ [PARAM.overlay]: OWN, [PARAM.opacity]: START_OPACITY });
    expect(commits).toEqual(["Composite: choose photo"]);
    expect(details).toEqual(["This photo"]);
    expect(controller.status(state.bag)).toEqual({ kind: "own" });
  });

  it("goes from another photo to this one and back, keeping the blending and placement", async () => {
    const { controller, state } = rig();
    const kept = { [PARAM.opacity]: 40, [PARAM.mode]: 9, [PARAM.place]: { x: 0.3, y: 0.5, scale: 50, angle: 10 } };
    state.bag = { [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG", ...kept };
    await controller.choose(OWN);
    expect(state.bag).toEqual({ [PARAM.overlay]: OWN, ...kept });
    await controller.choose("src");
    expect(state.bag).toEqual({ [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG", ...kept });
  });

  it("accepts a photo that is blended with itself: only its own look is laid over", async () => {
    const { controller, looks, state } = rig();
    looks.set("a", { [PARAM.overlay]: OWN });
    looks.set("b", { [PARAM.overlay]: "a" });
    await controller.choose("b");
    expect(state.bag[PARAM.overlay]).toBe("b");
  });

  it("refuses a photo that already has the open photo laid over it", async () => {
    const { controller, state } = rig();
    await expect(controller.choose("loop")).rejects.toThrow("LOOP.JPG already has this photo laid over it");
    expect(state.bag).toEqual({});
  });

  it("refuses a photo that shows the open photo through others, however far", async () => {
    const { controller, looks, state } = rig();
    looks.set("a", { [PARAM.overlay]: "b" });
    looks.set("b", { [PARAM.overlay]: "base" });
    await expect(controller.choose("a")).rejects.toThrow("A.JPG already has this photo laid over it, through B.JPG");
    looks.set("b", { [PARAM.overlay]: "c" });
    looks.set("c", { [PARAM.overlay]: "base" });
    await expect(controller.choose("a")).rejects.toThrow("through B.JPG and C.JPG");
    expect(state.bag).toEqual({});
  });

  it("accepts a chain that never comes back, and one that loops on itself elsewhere", async () => {
    const { controller, looks, state } = rig();
    looks.set("a", { [PARAM.overlay]: "b" });
    looks.set("b", { [PARAM.overlay]: "c" });
    await controller.choose("a");
    expect(state.bag[PARAM.overlay]).toBe("a");
    looks.set("c", { [PARAM.overlay]: "d" });
    looks.set("d", { [PARAM.overlay]: "c" });
    await controller.choose("a");
    expect(state.bag[PARAM.overlay]).toBe("a");
  });

  it("stops walking a chain past its depth limit", async () => {
    const { controller, photos, looks } = rig();
    for (let i = 0; i < 100; i++) {
      photos.set(`p${i}`, { id: `p${i}`, filename: `P${i}.JPG`, width: 3, height: 2 });
      looks.set(`p${i}`, { [PARAM.overlay]: `p${i + 1}` });
    }
    looks.set("p99", { [PARAM.overlay]: "base" });
    await expect(controller.refusal("p0")).resolves.toBeNull();
  });

  it("refuses with no photo open", async () => {
    const { controller, state } = rig();
    state.openId = null;
    await expect(controller.choose("src")).rejects.toThrow("Open a photo in Develop first.");
    await expect(controller.choose(OWN)).rejects.toThrow("Open a photo in Develop first.");
  });

  it("takes the overlay off with every value of the stage's", async () => {
    const { controller, state, commits, details } = rig();
    await controller.choose("src");
    await controller.remove();
    expect(state.bag).toEqual({});
    expect(commits.at(-1)).toBe("Composite: remove");
    expect(details.at(-1)).toBe("Overlay removed");
  });
});

describe("what the panel shows", () => {
  it("names the source, says when it has gone, and when it couldn't be drawn", async () => {
    const { controller, photos, state } = rig();
    expect(controller.status({})).toEqual({ kind: "none" });
    expect(controller.status({ [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG" })).toEqual({ kind: "ready", id: "src", name: "SRC.JPG" });
    photos.delete("src");
    expect(controller.status({ [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG" })).toEqual({ kind: "missing", id: "src", name: "SRC.JPG" });
    photos.set("src", { id: "src", filename: "SRC.JPG", width: 1, height: 1 });
    state.frame = null;
    await controller.provideOverlay("src", signal);
    expect(controller.status({ [PARAM.overlay]: "src" })).toEqual({ kind: "failed", id: "src", name: "SRC.JPG" });
  });
});

describe("the source's name", () => {
  it("is the photo's name now, renamed or a virtual copy, while it is in the catalogue", () => {
    const { controller, photos } = rig();
    const bag = { [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG" };
    photos.set("src", { id: "src", filename: "RENAMED.JPG", width: 4000, height: 4000 });
    expect(controller.status(bag)).toMatchObject({ kind: "ready", name: "RENAMED.JPG" });
    photos.set("src", { id: "src", filename: "RENAMED.JPG", copyName: "copy", width: 4000, height: 4000 });
    expect(controller.status(bag)).toMatchObject({ name: "RENAMED.JPG~copy" });
  });

  it("is the last name it had once it has left the catalogue, the stored one when that isn't known", () => {
    const { controller, photos } = rig();
    const bag = { [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG" };
    const renamed = { id: "src", filename: "RENAMED.JPG", width: 4000, height: 4000 };
    photos.delete("src");
    expect(controller.status(bag)).toEqual({ kind: "missing", id: "src", name: "SRC.JPG" });
    controller.noteRemoved([renamed]);
    expect(controller.status(bag)).toEqual({ kind: "missing", id: "src", name: "RENAMED.JPG" });
  });

  it("stores the name the catalogue shows when the photo is chosen", async () => {
    const { controller, photos, state } = rig();
    photos.set("src", { id: "src", filename: "SRC.JPG", copyName: "copy 2", width: 4000, height: 4000 });
    await controller.choose("src");
    expect(state.bag[PARAM.name]).toBe("SRC.JPG~copy 2");
  });
});

describe("the overlay's shape, for the handles", () => {
  it("is the drawn frame's once it is drawn, the photo's own before", async () => {
    const { controller, state } = rig();
    expect(controller.overlayAspect("src")).toBe(1);
    state.frame = { width: 4, height: 2, data: new Uint8ClampedArray(32) };
    await controller.provideOverlay("src", signal);
    expect(controller.overlayAspect("src")).toBe(2);
    expect(controller.overlayAspect("gone")).toBeNull();
  });
});
