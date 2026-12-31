// Composite, a Safelight extension (GPL-3.0-or-later).
//
// Lays another photo from the catalogue over the one being edited, drawn with
// its own edit: a double exposure, a texture, a watermark. Registers the
// stage (stage.ts), the overlay and place providers (controller.ts), the
// panel with its mask copy (Panel.tsx) and the grid's "Composite onto the
// open photo", and keeps core's copies of the textures in step with the
// catalogue.

import { CompositeController, type CompositeHost } from "./controller";
import { chooseSource } from "./edit";
import { CompositePanel } from "./Panel";
import { MENU_ID, OVERLAY_TEXTURE, PANEL_ID, PARAM, PLACE_TEXTURE, STAGE_ID, clearedPatch } from "./params";
import { initRuntime } from "./rt";
import type { CatalogPhoto, DevelopState, SafelightAPI } from "./safelight";
import { compositeStage } from "./stage";
import { initStore, resetStore, store } from "./store";
import type { Pixels } from "./textures";

let host: SafelightAPI | null = null;
let running: CompositeController | null = null;
let stops: (() => void)[] = [];

/** A frame's pixels, as 8-bit sRGB rows. */
function pixelsOf(bitmap: ImageBitmap): Pixels | null {
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

/** What Safelight 3.3.1 adds; older ones can't tell a file saved again. */
interface Contents {
  contentsRevision?(photo: Partial<CatalogPhoto>): string | undefined;
}

function contentsOf(api: SafelightAPI, photo: Partial<CatalogPhoto>): string | undefined {
  const catalog: SafelightAPI["catalog"] & Contents = api.catalog;
  return catalog.contentsRevision?.(photo);
}

export function hostFor(api: SafelightAPI): CompositeHost {
  const dev = () => api.stores.useDevelopStore.getState();
  return {
    photo: (id) => api.stores.useCatalogStore.getState().photos.find((p) => p.id === id),
    nameOf: (photo) => api.catalog.photoDisplayName(photo),
    openPhotoId: () => dev().photoId,
    openBag: () => dev().paramBag,
    openParams: () => dev().params,
    openAspect: () => {
      const { width, height } = dev().sourceSize;
      return width > 0 && height > 0 ? width / height : null;
    },
    geometry: (params, aspect) => api.develop.geometry(params, aspect),
    viewEdge: () => api.stores.useSettings.getState().developMaxEdge,
    setBag: (patch) => dev().setDynParams(patch),
    commit: (label, detail) => dev().commitEdit(label, { detail }),
    look: (id) => api.catalog.getLook(id),
    renderFrame: async (id, params, bag, maxEdge) => {
      const bitmap = await api.develop.renderPhotoFrame(id, params, bag, { maxEdge });
      if (!bitmap) return null;
      try {
        return pixelsOf(bitmap);
      } finally {
        bitmap.close();
      }
    },
    setPlaceTexture: (id, data) => api.setStageTexture(STAGE_ID, PLACE_TEXTURE, data, id),
  };
}

function reset(): void {
  const dev = host?.stores.useDevelopStore.getState();
  if (!dev) return;
  dev.setDynParams(clearedPatch());
  void dev.commitEdit("Composite reset", { detail: "All settings" });
}

/** Whether stages can read slPlaceUv, which came in Safelight 3.3.1. Nothing
 *  names a shader's variables, so this looks for a call that came with it. */
const tellsPlaces = (api: SafelightAPI): boolean => "registerLibraryGrouping" in api;

export function activate(api: SafelightAPI): void {
  initRuntime(api);
  host = api;
  running?.dispose();
  const c = new CompositeController(hostFor(api));
  running = c;
  initStore(c);
  api.registerProcessingStage(compositeStage(api.develop.blendModes.map((m) => m.label), tellsPlaces(api)));
  api.setStageTextureProvider(STAGE_ID, OVERLAY_TEXTURE, c.provideOverlay, { exportCopies: true });
  api.setStageTextureProvider(STAGE_ID, PLACE_TEXTURE, c.providePlace);
  api.registerPanel({
    id: PANEL_ID,
    title: "Composite",
    component: CompositePanel,
    defaultDock: { module: "develop", direction: "right", width: 268 },
    modules: ["develop"],
    onReset: reset,
    mask: { component: CompositePanel, owns: [PARAM.opacity, PARAM.mode] },
  });
  api.registerGridMenuItem({
    id: MENU_ID,
    label: "Composite onto the open photo",
    enabled: (ids) => ids.length === 1 && api.stores.useDevelopStore.getState().photoId !== null,
    onClick: (ids) => {
      if (ids.length === 1) void chooseSource(ids[0]);
    },
  });

  const moved = (s: DevelopState, prev: DevelopState) =>
    s.photoId !== prev.photoId || s.paramBag !== prev.paramBag || s.params !== prev.params || s.sourceSize !== prev.sourceSize;
  // Core holds what it was made for a photo until let go of: a source whose
  // edit or file changed is drawn again, and a photo whose placement changed
  // outside Develop (Paste Settings, Sync), or whose shape may have, has it
  // read again. The open photo's placement is kept in step by syncOpen.
  const forget = (id: string) => {
    api.dropStageTextureVariants(STAGE_ID, OVERLAY_TEXTURE, id);
    if (id !== api.stores.useDevelopStore.getState().photoId) api.dropStageTextureVariants(STAGE_ID, PLACE_TEXTURE, id);
  };
  for (const stop of stops) stop();
  stops = [
    api.stores.useDevelopStore.subscribe((s, prev) => {
      if (moved(s, prev)) c.syncOpen();
    }),
    api.events.onBroadcast((m) => {
      const id = m.type === "edit-update" ? m.payload.photoId : null;
      if (id) forget(id);
    }),
    // A source removed from the catalogue draws nothing from then on, and
    // the panel names it by the name it last had.
    api.stores.useCatalogStore.subscribe((s, prev) => {
      if (s.photos === prev.photos) return;
      const now = new Map(s.photos.map((p) => [p.id, p]));
      for (const was of prev.photos) {
        const p = now.get(was.id);
        if (p && p !== was && contentsOf(api, p) !== contentsOf(api, was)) forget(p.id);
      }
      const gone = prev.photos.filter((p) => !now.has(p.id));
      c.noteRemoved(gone);
      for (const p of gone) api.dropStageTextureVariants(STAGE_ID, OVERLAY_TEXTURE, p.id);
    }),
    c.onChange(() => store().getState().bump()),
    // With the last panel the handles leave the photo.
    store().subscribe((s, prev) => {
      if (s.panels === 0 && prev.panels > 0) api.develop.setCanvasTool(null);
    }),
  ];
  c.syncOpen();
}

/** The host sweeps the stage, its providers and the panel after every deactivate. */
export function deactivate(): void {
  const api = host;
  if (!api) return;
  host = null;
  for (const stop of stops) stop();
  stops = [];
  running?.dispose();
  running = null;
  resetStore();
}
