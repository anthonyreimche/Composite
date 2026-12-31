// What activate() puts in place, and how it keeps core's copies of the
// textures in step with the catalogue.

import { afterEach, describe, expect, it } from "vitest";
import { overlayEdge } from "../src/controller";
import { activate, deactivate } from "../src/index";
import { MENU_ID, OVERLAY_TEXTURE, OWN, PANEL_ID, PARAM, PLACE_TEXTURE, STAGE_ID } from "../src/params";
import { decodePlace } from "../src/placement";
import { PHOTOS, fakeApi, type FakePhoto } from "./support/fake-api";

afterEach(() => deactivate());

function started(bag: Record<string, unknown> = {}, options: Parameters<typeof fakeApi>[1] = {}) {
  const rig = fakeApi(bag, options);
  activate(rig.api);
  return rig;
}

describe("activate", () => {
  it("registers the stage, both providers, the panel with its mask copy, and the grid menu item", () => {
    const rig = started();
    expect(rig.stages.map((s) => s.id)).toEqual([STAGE_ID]);
    expect([...rig.providers.keys()].sort()).toEqual([OVERLAY_TEXTURE, PLACE_TEXTURE]);
    expect(rig.panels).toHaveLength(1);
    expect(rig.panels[0]).toMatchObject({ id: PANEL_ID, title: "Composite", modules: ["develop"] });
    expect(rig.panels[0].mask?.owns).toEqual([PARAM.opacity, PARAM.mode]);
    expect(rig.menuItems.map((m) => m.id)).toEqual([MENU_ID]);
  });

  it("sets the open photo's place texture from its edit, and keeps it in step", () => {
    const rig = started({ [PARAM.overlay]: "src" });
    const first = rig.textures.get(`${PLACE_TEXTURE}/base`);
    expect(decodePlace(first?.data ?? []).aspect).toBeCloseTo(1.5, 6);
    rig.patch({ [PARAM.place]: { x: 0.2, y: 0.5, scale: 100, angle: 0 } });
    expect(decodePlace(rig.textures.get(`${PLACE_TEXTURE}/base`)?.data ?? []).place.x).toBeCloseTo(0.2, 6);
  });

  it("makes exports their own copy of the source, drawn as large as core holds it", async () => {
    const rig = started();
    expect(rig.providerOptions.get(OVERLAY_TEXTURE)).toEqual({ exportCopies: true });
    rig.looks.set("src", { [PARAM.overlay]: "other", [PARAM.opacity]: 100, "x.y": 1 });
    const provide = rig.providers.get(OVERLAY_TEXTURE);
    await provide?.("src", new AbortController().signal, {}, { export: false });
    expect(rig.frames.asked.at(-1)?.maxEdge).toBe(2560);
    rig.frames.asked.length = 0;
    await provide?.("src", new AbortController().signal, {}, { export: true });
    expect(rig.frames.asked).toHaveLength(1);
    expect(rig.frames.asked[0].id).toBe("src");
    expect(rig.frames.asked[0].maxEdge).toBe(overlayEdge(1));
    expect(rig.frames.asked[0].bag).toMatchObject({ "x.y": 1, [PARAM.overlay]: undefined, [PARAM.opacity]: undefined });
  });

  it("lets go of a photo's overlay and placement when its edit changes elsewhere", () => {
    const rig = started();
    rig.broadcast({ type: "edit-update", payload: { photoId: "src" } });
    expect(rig.dropped).toEqual([`${OVERLAY_TEXTURE}/src`, `${PLACE_TEXTURE}/src`]);
  });

  it("keeps the open photo's placement on its own edits, but lets other photos redraw it as a source", () => {
    const rig = started();
    rig.broadcast({ type: "edit-update", payload: { photoId: "base" } });
    expect(rig.dropped).toEqual([`${OVERLAY_TEXTURE}/base`]);
  });

  it("lets go of the overlay of a photo removed from the catalogue", () => {
    const rig = started();
    rig.setPhotos(PHOTOS.filter((p) => p.id !== "src"));
    expect(rig.dropped).toEqual([`${OVERLAY_TEXTURE}/src`]);
  });

  describe("when a photo's file is saved again in another app", () => {
    const reread = (id: string, change: Partial<FakePhoto>) => PHOTOS.map((p) => (p.id === id ? { ...p, ...change } : p));

    it("lets go of the overlay and the placement made from the old one", () => {
      const rig = started();
      rig.setPhotos(reread("src", { fileRevision: "abc.1" }));
      expect(rig.dropped).toEqual([`${OVERLAY_TEXTURE}/src`, `${PLACE_TEXTURE}/src`]);
      rig.setPhotos(reread("src", { fileRevision: "def.2" }));
      expect(rig.dropped).toHaveLength(4);
    });

    it("keeps the open photo's placement, which follows its picture", () => {
      const rig = started();
      rig.setPhotos(reread("base", { fileRevision: "abc.1" }));
      expect(rig.dropped).toEqual([`${OVERLAY_TEXTURE}/base`]);
    });

    it("finds the photo when the catalogue changed order or lost another at the same time", () => {
      const rig = started();
      rig.setPhotos(reread("src", { fileRevision: "abc.1" }).filter((p) => p.id !== "base").reverse());
      expect(rig.dropped).toContain(`${OVERLAY_TEXTURE}/src`);
      expect(rig.dropped).not.toContain(`${OVERLAY_TEXTURE}/other`);
    });

    it("keeps everything when a photo's rating changes, its file is only read again, or a photo is added", () => {
      const rig = started();
      rig.setPhotos(reread("src", { fileRevision: "abc" }));
      rig.setPhotos([...PHOTOS, { id: "new", filename: "NEW.JPG", width: 30, height: 20, fileRevision: "abc.1" }]);
      expect(rig.dropped).toEqual([]);
    });

    it("does as before on a Safelight that can't tell", () => {
      const rig = started({}, { safelight: "3.2.11" });
      rig.setPhotos(reread("src", { fileRevision: "abc.1" }));
      expect(rig.dropped).toEqual([]);
    });
  });

  it("offers Composite onto the open photo for one photo, and lays it over", async () => {
    const rig = started();
    const item = rig.menuItems[0];
    expect(item.enabled?.(["src"])).toBe(true);
    expect(item.enabled?.(["base"])).toBe(true);
    expect(item.enabled?.(["src", "other"])).toBe(false);
    item.onClick(["src"]);
    await rig.settle();
    expect(rig.params()[PARAM.overlay]).toBe("src");
    expect(rig.commits).toEqual(["Composite: choose photo"]);
  });

  it("blends the open photo with itself from the grid menu, and offers nothing with no photo open", async () => {
    const rig = started();
    rig.menuItems[0].onClick(["base"]);
    await rig.settle();
    expect(rig.params()[PARAM.overlay]).toBe(OWN);
    expect(rig.notices).toEqual([]);
    rig.openPhoto(null);
    expect(rig.menuItems[0].enabled?.(["base"])).toBe(false);
  });

  it("says why a photo can't be laid over, as a notice", async () => {
    const rig = started();
    rig.looks.set("src", { [PARAM.overlay]: "base" });
    rig.menuItems[0].onClick(["src"]);
    await rig.settle();
    expect(rig.notices).toEqual([{ message: expect.stringContaining("SRC.JPG already has this photo laid over it"), tone: "warning" }]);
    expect(rig.params()[PARAM.overlay]).toBeUndefined();
  });

  it("takes the open photo's place texture back on deactivate", () => {
    const rig = started({ [PARAM.overlay]: "src" });
    deactivate();
    expect(rig.textures.get(`${PLACE_TEXTURE}/base`)).toBeNull();
  });
});
