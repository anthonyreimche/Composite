// Composite, a Safelight extension (GPL-3.0-or-later).
// The other photo and where it sits, for core's providers and the panel.
//
// The overlay texture's variant is the source photo's id, which the base
// photo's bag names: every frame of every photo laid over with it draws it.
// Core makes exports their own copy (exportCopies): the live view's and the
// thumbnails' is drawn at the edge Develop draws at, quickly from the RAW
// cache; an export's as large as core holds one texture.
// The source is drawn with its own edit but its own Composite left out, so a
// photo laid over another never waits on itself. A photo blended with itself
// has no source to draw: its variant (OWN) is a marker, and the stage blends
// the colour it receives. The place texture is per
// photo: the open photo's is set as it is edited (syncOpen), core asks
// providePlace() for any other photo's. Both carry the placement, kept in the
// photo's frame, onto its source through the photo's own geometry, so an
// export or a thumbnail draws it where Develop does.

import { OWN, clearedPatch, readName, readPlace, readSource, sourcePatch, type Bag } from "./params";
import { frameOf, onSource, type Frame } from "./placement";
import { overlayBytes, overlayTexture, ownTexture, placeTexture, type Pixels } from "./textures";
import type { CatalogPhoto, DevelopParams, PhotoGeometry, StageTextureData, StageVariantUse } from "./safelight";

export type PhotoRecord = Pick<CatalogPhoto, "id" | "filename" | "copyName" | "width" | "height">;

/** What the controller needs of Safelight (index.tsx wires the real API). */
export interface CompositeHost {
  photo(id: string): PhotoRecord | undefined;
  /** The name the catalogue shows a photo by. */
  nameOf(photo: PhotoRecord): string;
  openPhotoId(): string | null;
  openBag(): Bag;
  openParams(): DevelopParams;
  /** The open photo's decoded width over its height, once known. */
  openAspect(): number | null;
  /** The long edge Develop draws the open photo at. */
  viewEdge(): number;
  /** The geometry `params` give an image `aspect` wide and 1 high. */
  geometry(params: DevelopParams, aspect: number): PhotoGeometry;
  setBag(patch: Record<string, unknown>): void;
  commit(label: string, detail?: string): Promise<void>;
  /** A photo's stored look; rejects for one the catalogue doesn't hold. */
  look(photoId: string): Promise<{ params: DevelopParams; paramBag: Record<string, unknown> }>;
  /** `photoId` drawn with `params` and `bag`, at most `maxEdge` px on its long edge. */
  renderFrame(photoId: string, params: DevelopParams, bag: Record<string, unknown>, maxEdge: number): Promise<Pixels | null>;
  setPlaceTexture(photoId: string, data: StageTextureData | null): void;
}

/** The longest edge the other photo is drawn at. */
export const OVERLAY_EDGE = 6144;

/** The most one stage texture may hold: core refuses a bigger one with only a
 *  console line (its MAX_TEXTURE_BYTES, 64 MB, which no seam exposes). */
export const MAX_TEXTURE_BYTES = 64 * 1024 * 1024;

/** The long edge to draw a source whose frame is `aspect` wide at, so its
 *  overlay texture stays within MAX_TEXTURE_BYTES either way up: about
 *  5000 px for a 3:2 frame, 4095 for a square one. */
export function overlayEdge(aspect: number): number {
  const ratio = Math.max(aspect, 1 / aspect);
  let edge = Math.min(OVERLAY_EDGE, Math.floor(Math.sqrt((MAX_TEXTURE_BYTES / 4) * ratio)));
  while (edge > 1 && overlayBytes(edge, Math.ceil(edge / ratio)) > MAX_TEXTURE_BYTES) edge--;
  return edge;
}

const VIEW: StageVariantUse = { export: false };

/** A photo's shape before its decode is known: the most common camera frame. */
const FALLBACK_ASPECT = 1.5;

/** How many photos deep the picker looks for the open photo laid over the
 *  one chosen: past this the chain is let be, since each source is drawn
 *  without its own Composite and so never inside itself anyway. */
const MAX_CHAIN = 32;

const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export const TITLE = "Composite";

/** The open photo in the panel's list, and in Undo's step for choosing it. */
export const OWN_NAME = "This photo";

const fill = (text: string, values: Readonly<Record<string, string>>) => text.replace(/\{(\w+)\}/g, (token, name: string) => values[name] ?? token);

/** Why a photo can't be laid over the open one. Its message is the English;
 *  `key`, `values` and the photos it reaches the open one `through` let a
 *  notice say it in the app's language. */
export class Refusal extends Error {
  constructor(
    readonly key: string,
    readonly values: Readonly<Record<string, string>> = {},
    readonly through: readonly string[] = [],
  ) {
    super(fill(key, through.length > 0 ? { ...values, photos: listed([...through]) } : values));
  }
}

export type Status =
  | { kind: "none" }
  | { kind: "own" }
  | { kind: "ready" | "missing" | "failed"; id: string; name: string };

export class CompositeController {
  private readonly failures = new Set<string>();
  /** How many renders of each source are running. */
  private readonly rendering = new Map<string, number>();
  /** The last name of each photo that left the catalogue this session. */
  private readonly goneNames = new Map<string, string>();
  /** Each drawn source's width over its height: its own crop's shape. */
  private readonly drawnAspects = new Map<string, number>();
  private readonly listeners = new Set<() => void>();
  private shown: { photoId: string; sig: string } | null = null;
  private version = 0;

  constructor(private readonly host: CompositeHost) {}

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setFailed(id: string, failed: boolean): void {
    if (this.failures.has(id) === failed) return;
    if (failed) this.failures.add(id);
    else this.failures.delete(id);
    this.changed();
  }

  private changed(): void {
    for (const l of this.listeners) l();
  }

  failed(id: string): boolean {
    return this.failures.has(id);
  }

  /** Whether source `id` is being drawn now. */
  drawing(id: string): boolean {
    return (this.rendering.get(id) ?? 0) > 0;
  }

  private setRendering(id: string, by: 1 | -1): void {
    const n = (this.rendering.get(id) ?? 0) + by;
    if (n > 0) this.rendering.set(id, n);
    else this.rendering.delete(id);
    this.changed();
  }

  /** The overlay texture for source photo `id`, for core's provider: an
   *  export's copy, or every other frame's. */
  readonly provideOverlay = async (id: string, signal: AbortSignal, _bag: Bag = {}, use: StageVariantUse = VIEW): Promise<StageTextureData | null> => {
    if (id === OWN) return ownTexture();
    if (!this.host.photo(id) || signal.aborted) return null;
    const shown = !use.export;
    if (shown) this.setRendering(id, 1);
    try {
      const look = await this.host.look(id).catch(() => null);
      if (!look || signal.aborted) return null;
      const largest = overlayEdge(this.frameFor(id, look.params).aspect);
      const edge = use.export ? largest : Math.min(largest, this.host.viewEdge());
      const drawn = await this.host.renderFrame(id, look.params, { ...look.paramBag, ...clearedPatch() }, edge);
      const pixels = drawn && overlayBytes(drawn.width, drawn.height) <= MAX_TEXTURE_BYTES ? drawn : null;
      this.setFailed(id, pixels === null);
      if (!pixels) return null;
      const aspect = pixels.width / pixels.height;
      if (this.drawnAspects.get(id) !== aspect) {
        this.drawnAspects.set(id, aspect);
        this.changed();
      }
      return overlayTexture(pixels);
    } finally {
      if (shown) this.setRendering(id, -1);
    }
  };

  /** The overlay's width over its height for source `id`: as drawn once it
   *  has been, the photo's own before; null for a photo not in the catalogue. */
  overlayAspect(id: string): number | null {
    const drawn = this.drawnAspects.get(id);
    if (drawn) return drawn;
    const photo = this.host.photo(id);
    return photo && photo.width > 0 && photo.height > 0 ? photo.width / photo.height : null;
  }

  private aspectOf(photoId: string): number {
    if (photoId === this.host.openPhotoId()) {
      const open = this.host.openAspect();
      if (open && open > 0) return open;
    }
    const photo = this.host.photo(photoId);
    return photo && photo.width > 0 && photo.height > 0 ? photo.width / photo.height : FALLBACK_ASPECT;
  }

  private frameFor(photoId: string, params: DevelopParams): Frame {
    const aspect = this.aspectOf(photoId);
    return frameOf(this.host.geometry(params, aspect), aspect);
  }

  /** The open photo's frame, as its place texture is made from. */
  openFrame(): Frame | null {
    const id = this.host.openPhotoId();
    return id ? this.frameFor(id, this.host.openParams()) : null;
  }

  /** The place texture for photo `photoId`'s variant, for core's provider. */
  readonly providePlace = async (photoId: string, signal: AbortSignal, bag: Bag): Promise<StageTextureData | null> => {
    if (!this.host.photo(photoId) || readSource(bag) === null) return null;
    const params = photoId === this.host.openPhotoId() ? this.host.openParams() : (await this.host.look(photoId).catch(() => null))?.params;
    if (!params || signal.aborted) return null;
    const frame = this.frameFor(photoId, params);
    return placeTexture(onSource(readPlace(bag), frame), frame.photoAspect, 1);
  };

  /** Sets the open photo's place texture from its edit, when that changed:
   *  call it on every change of the open photo, its edit or its decode. */
  syncOpen(): void {
    const id = this.host.openPhotoId();
    if (this.shown && this.shown.photoId !== id) this.clearShown();
    const frame = this.openFrame();
    if (!id || !frame) return;
    const bag = this.host.openBag();
    if (readSource(bag) === null) {
      this.clearShown();
      return;
    }
    const sp = onSource(readPlace(bag), frame);
    const sig = `${sp.x}|${sp.y}|${sp.scale}|${sp.angle}|${sp.frameAspect}|${frame.photoAspect}`;
    if (this.shown?.photoId === id && this.shown.sig === sig) return;
    this.shown = { photoId: id, sig };
    this.host.setPlaceTexture(id, placeTexture(sp, frame.photoAspect, ++this.version));
  }

  private clearShown(): void {
    if (!this.shown) return;
    this.host.setPlaceTexture(this.shown.photoId, null);
    this.shown = null;
  }

  /** Why `id` can't be laid over the open photo, or null when it can. */
  async refusal(id: string): Promise<Refusal | null> {
    const open = this.host.openPhotoId();
    if (!open) return new Refusal("Open a photo in Develop first.");
    if (id === open || id === OWN) return null;
    const photo = this.host.photo(id);
    if (!photo) return new Refusal("That photo isn't in the catalogue any more.");
    const through: string[] = [];
    const seen = new Set([id]);
    let at = id;
    for (let depth = 0; depth < MAX_CHAIN; depth++) {
      const look = await this.host.look(at).catch(() => null);
      const next = look ? readSource(look.paramBag) : null;
      if (next === open) {
        const name = this.host.nameOf(photo);
        return through.length > 0
          ? new Refusal("{name} already has this photo laid over it, through {photos}: take that off first, or a photo would be drawn inside itself.", { name }, through)
          : new Refusal("{name} already has this photo laid over it: take that off first, or a photo would be drawn inside itself.", { name });
      }
      const nextPhoto = next === null ? undefined : this.host.photo(next);
      if (next === null || !nextPhoto || seen.has(next)) return null;
      seen.add(next);
      through.push(this.host.nameOf(nextPhoto));
      at = next;
    }
    return null;
  }

  /** Lays photo `id` over the open photo, or blends the open photo with itself
   *  for its own id or OWN, as one undo step; rejects with the reason when it
   *  can't be. */
  async choose(id: string): Promise<void> {
    const reason = await this.refusal(id);
    if (reason) throw reason;
    if (id === OWN || id === this.host.openPhotoId()) {
      this.host.setBag(sourcePatch(this.host.openBag(), OWN));
      await this.host.commit(`${TITLE}: choose photo`, OWN_NAME);
      return;
    }
    const photo = this.host.photo(id);
    if (!photo) return;
    this.host.setBag(sourcePatch(this.host.openBag(), id, this.host.nameOf(photo)));
    await this.host.commit(`${TITLE}: choose photo`, this.host.nameOf(photo));
  }

  async remove(): Promise<void> {
    this.host.setBag(clearedPatch());
    await this.host.commit(`${TITLE}: remove`, "Overlay removed");
  }

  /** Keeps the names of photos that left the catalogue, for status(). */
  noteRemoved(photos: readonly PhotoRecord[]): void {
    for (const p of photos) this.goneNames.set(p.id, this.host.nameOf(p));
  }

  status(bag: Bag): Status {
    const id = readSource(bag);
    if (id === null) return { kind: "none" };
    if (id === OWN) return { kind: "own" };
    const photo = this.host.photo(id);
    if (!photo) return { kind: "missing", id, name: this.goneNames.get(id) ?? readName(bag) ?? id };
    return { kind: this.failures.has(id) ? "failed" : "ready", id, name: this.host.nameOf(photo) };
  }

  dispose(): void {
    this.clearShown();
    this.listeners.clear();
    this.failures.clear();
    this.drawnAspects.clear();
    this.rendering.clear();
    this.goneNames.clear();
  }
}
