// Composite, a Safelight extension (GPL-3.0-or-later).
// The extension's ids and the photo's values, as the param bag keeps them.

export const EXT_ID = "composite";
export const STAGE_ID = `${EXT_ID}.layer`;
export const PANEL_ID = `${EXT_ID}.panel`;
export const MENU_ID = `${EXT_ID}.use`;

/** The other photo, drawn with its own edit: one variant per source photo,
 *  named by the photo's id, which the bag holds under PARAM.overlay. */
export const OVERLAY_TEXTURE = "overlay";
/** The overlay variant of a photo blended with itself, whichever photo it is:
 *  no photo's id, so a paste blends each photo with itself. */
export const OWN = "this-photo";
/** Where the overlay sits on a photo's source: one variant per photo, named by its id. */
export const PLACE_TEXTURE = "place";
/** The overlay's placement, a Place, kept in the bag and read into PLACE_TEXTURE. */
export const PLACE_KEY = "placement";
/** The source's file name, for the panel to name it once it has gone. */
export const NAME_KEY = "sourceName";

export const qualified = (key: string): string => `${STAGE_ID}.${key}`;

export const PARAM = {
  overlay: qualified(OVERLAY_TEXTURE),
  place: qualified(PLACE_KEY),
  name: qualified(NAME_KEY),
  opacity: qualified("opacity"),
  mode: qualified("mode"),
} as const;

/** The opacity a photo starts at when it is given an overlay. */
export const START_OPACITY = 100;

/** Where the overlay sits in the frame the person sees, the photo's crop
 *  (placement.ts says why). */
export interface Place {
  /** The overlay's centre, in the frame's UV (0 to 1, v down). */
  x: number;
  y: number;
  /** Percent of the largest the overlay can be inside the frame. */
  scale: number;
  /** Degrees, clockwise on the frame. */
  angle: number;
}

export const DEFAULT_PLACE: Readonly<Place> = { x: 0.5, y: 0.5, scale: 100, angle: 0 };

export const RANGES = {
  centre: { min: -0.5, max: 1.5 },
  scale: { min: 1, max: 400, step: 1 },
  angle: { min: -180, max: 180, step: 0.1 },
  opacity: { min: 0, max: 100, step: 1 },
} as const;

/** The photo's param bag: values from presets, pastes and older versions arrive unchecked, so every read validates. */
export type Bag = Readonly<Record<string, unknown>>;

const VARIANT_NAME = /^[A-Za-z0-9_-]{1,64}$/;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

const within = (v: unknown, range: { min: number; max: number }, fallback: number): number =>
  finite(v) ? clamp(v, range.min, range.max) : fallback;

/** The id of the photo laid over this one, OWN for the photo itself, or null when there is none. */
export function readSource(bag: Bag | null | undefined): string | null {
  const v = bag?.[PARAM.overlay];
  return typeof v === "string" && VARIANT_NAME.test(v) ? v : null;
}

export function readName(bag: Bag | null | undefined): string | null {
  const v = bag?.[PARAM.name];
  return typeof v === "string" && v.length > 0 ? v : null;
}

export function readPlace(bag: Bag | null | undefined): Place {
  const raw = bag?.[PARAM.place];
  const v = typeof raw === "object" && raw !== null ? (raw as Partial<Record<keyof Place, unknown>>) : {};
  return {
    x: within(v.x, RANGES.centre, DEFAULT_PLACE.x),
    y: within(v.y, RANGES.centre, DEFAULT_PLACE.y),
    scale: within(v.scale, RANGES.scale, DEFAULT_PLACE.scale),
    angle: within(v.angle, RANGES.angle, DEFAULT_PLACE.angle),
  };
}

export function readOpacity(bag: Bag | null | undefined): number {
  return within(bag?.[PARAM.opacity], RANGES.opacity, 0);
}

/** Core's blend modes (api.develop.blendModes), which slBlend takes by number. */
export const MODE_COUNT = 16;

export function readMode(bag: Bag | null | undefined): number {
  const v = bag?.[PARAM.mode];
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) < MODE_COUNT ? (v as number) : 0;
}

/** What a photo needs written to have `id` laid over it (OWN, without a name, for itself). A photo without an
 *  overlay yet starts at full opacity; one that has one keeps its blending
 *  and placement. */
export function sourcePatch(bag: Bag, id: string, name?: string): Record<string, unknown> {
  const patch: Record<string, unknown> = { [PARAM.overlay]: id, [PARAM.name]: name };
  if (readOpacity(bag) < 0.5) patch[PARAM.opacity] = START_OPACITY;
  return patch;
}

/** What a photo needs written to drop its overlay: every value of the stage's. */
export function clearedPatch(): Record<string, undefined> {
  return Object.fromEntries(Object.values(PARAM).map((k) => [k, undefined]));
}
