// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it,
// so a test shows what to add here when the extension starts using more.
//
// The develop and catalogue stores are real zustand stores, so the panel and
// the overlay re-render when they change. Core's Slider is a stub that keeps
// the props it was last drawn with; the kit's Select is a native <select>.
// The canvas mapping is a plain rectangle: source UV (u, v) sits at
// (x + u·w, y + v·h). Stage textures, providers, dropped variants, notices,
// grid menu items and broadcasts are recorded or driven by the test.

import * as React from "react";
import { create } from "zustand";
import type {
  BroadcastMessage,
  ButtonProps,
  CanvasTool,
  DevelopOverlayState,
  DevelopParams,
  GridMenuItemContribution,
  HandleDotProps,
  HandleLineProps,
  NoticeOptions,
  PanelContribution,
  ParamScope,
  PhotoGeometry,
  ProgressBarProps,
  ProcessingStageContribution,
  RowProps,
  SafelightAPI,
  SelectProps,
  SliderProps,
  StackProps,
  StageTextureData,
  StageTextureProviderOptions,
  StageVariantUse,
  TextProps,
} from "../../src/safelight";
import { EXT_ID } from "../../src/params";

export interface FakePhoto {
  id: string;
  filename: string;
  copyName?: string;
  width: number;
  height: number;
  fileRevision?: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Provider = (
  variant: string,
  signal: AbortSignal,
  bag: Readonly<Record<string, unknown>>,
  use: StageVariantUse,
) => Promise<StageTextureData | null>;

export interface Rig {
  api: SafelightAPI;
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  menuItems: GridMenuItemContribution[];
  /** Textures set, by "{key}/{variant}". */
  textures: Map<string, StageTextureData | null>;
  providers: Map<string, Provider | null>;
  providerOptions: Map<string, StageTextureProviderOptions | undefined>;
  /** Variants let go of, as "{key}/{variant}" ("{key}/*" for every one). */
  dropped: string[];
  notices: NoticeOptions[];
  params(): Readonly<Record<string, unknown>>;
  commits: string[];
  /** The detail each commit gave, in order; undefined for none. */
  details: (string | undefined)[];
  sliders(root: ParentNode): SliderProps[];
  patch(bag: Record<string, unknown>): void;
  openPhoto(id: string | null, bag?: Record<string, unknown>): void;
  setPhotos(photos: FakePhoto[]): void;
  /** Each photo's stored bag, as getLook gives it. */
  looks: Map<string, Record<string, unknown>>;
  /** What renderPhotoFrame answers (what `wait` settles with, while set), and what it was asked. */
  frames: {
    answer: ImageBitmap | null;
    wait?: Promise<ImageBitmap | null>;
    asked: { id: string; bag: Record<string, unknown> | undefined; maxEdge: number | undefined }[];
  };
  broadcast(message: BroadcastMessage): void;
  tool(): CanvasTool | null;
  /** The mask a panel component is drawn in, or null for the photo. */
  setMask(id: string | null): void;
  maskBag(): Readonly<Record<string, unknown>>;
  settle(): Promise<void>;
  setImageRect(rect: Rect | null, imageAspect?: number): void;
  /** What api.develop.geometry answers for the open photo's params. */
  setGeometry(geometry: PhotoGeometry): void;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

/** Core's blend modes (api.develop.blendModes), in its order. */
export const BLEND_MODES = [
  "Normal",
  "Multiply",
  "Screen",
  "Overlay",
  "Darken",
  "Lighten",
  "Colour Dodge",
  "Colour Burn",
  "Hard Light",
  "Soft Light",
  "Difference",
  "Exclusion",
  "Hue",
  "Saturation",
  "Colour",
  "Luminosity",
].map((label) => ({ id: label.toLowerCase(), label }));

export const PHOTOS: FakePhoto[] = [
  { id: "base", filename: "BASE.NEF", width: 6000, height: 4000 },
  { id: "src", filename: "SRC.JPG", width: 4000, height: 4000 },
  { id: "other", filename: "OTHER.JPG", width: 3000, height: 2000 },
];

export function fakeApi(
  initial: Record<string, unknown> = {},
  { language = "en", messages = {} as Record<string, string>, safelight = "3.3.1" } = {},
): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const menuItems: GridMenuItemContribution[] = [];
  const textures = new Map<string, StageTextureData | null>();
  const providers = new Map<string, Provider | null>();
  const providerOptions = new Map<string, StageTextureProviderOptions | undefined>();
  const settings = create<{ developMaxEdge: number }>()(() => ({ developMaxEdge: 2560 }));
  const dropped: string[] = [];
  const notices: NoticeOptions[] = [];
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const looks = new Map<string, Record<string, unknown>>();
  const frames: Rig["frames"] = { answer: null, asked: [] };
  const broadcasts = new Set<(m: BroadcastMessage) => void>();
  const sliderProps = new Map<number, SliderProps>();
  let nextSlider = 0;

  const develop = create<{
    photoId: string | null;
    paramBag: Record<string, unknown>;
    params: DevelopParams;
    sourceSize: { width: number; height: number; fullWidth: number; fullHeight: number; native: boolean };
    setDynParams(patch: Record<string, unknown>): void;
    commitEdit(label: string, options?: { detail?: string }): Promise<void>;
  }>()((set) => ({
    photoId: "base",
    paramBag: { ...initial },
    params: { exposure: 0 } as unknown as DevelopParams,
    sourceSize: { width: 3000, height: 2000, fullWidth: 6000, fullHeight: 4000, native: true },
    setDynParams: (patch) =>
      set((s) => {
        const paramBag = { ...s.paramBag, ...patch };
        for (const [k, v] of Object.entries(patch)) if (v === undefined) delete paramBag[k];
        return { paramBag };
      }),
    commitEdit: async (label, options) => void (commits.push(label), details.push(options?.detail)),
  }));

  const catalog = create<{ photos: FakePhoto[] }>()(() => ({ photos: PHOTOS }));
  const tool = create<{ held: CanvasTool | null }>()(() => ({ held: null }));
  const layout = create<{ rect: Rect | null; aspect: number }>()(() => ({ rect: null, aspect: 1.5 }));
  const mask = create<{ id: string | null; bag: Record<string, unknown> }>()(() => ({ id: null, bag: {} }));
  const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let photoGeometry: PhotoGeometry = { region: { x: 0, y: 0, width: 1, height: 1 }, inverse: identity, forward: identity };

  function useDevelopOverlay(): DevelopOverlayState {
    const { rect, aspect } = layout();
    if (!rect) {
      return { rect: null, imageRect: null, nonce: 0, toScreen: null, toImage: null, radiusToScreen: null, radiusToImage: null, region: null, imageAspect: aspect, zoomScale: 1 };
    }
    return {
      rect,
      imageRect: rect,
      nonce: 0,
      toScreen: (u, v) => ({ x: rect.x + u * rect.w, y: rect.y + v * rect.h }),
      toImage: (x, y) => ({ x: (x - rect.x) / rect.w, y: (y - rect.y) / rect.h }),
      radiusToScreen: (r) => r * rect.h,
      radiusToImage: (px) => px / rect.h,
      region: { x: 0, y: 0, width: 1, height: 1 },
      imageAspect: aspect,
      zoomScale: 1,
    };
  }

  function useParamScope(): ParamScope {
    const id = mask((s) => s.id);
    mask((s) => s.bag);
    develop((s) => s.paramBag);
    if (id === null) {
      return {
        maskId: null,
        getParam: (k) => develop.getState().paramBag[k],
        getParams: () => develop.getState().paramBag,
        setParams: (patch) => develop.getState().setDynParams(patch),
        commit: (label, options) => void develop.getState().commitEdit(label, options),
      };
    }
    return {
      maskId: id,
      getParam: (k) => mask.getState().bag[k],
      getParams: () => mask.getState().bag,
      setParams: (patch) => mask.setState((s) => ({ bag: { ...s.bag, ...patch } })),
      commit: (label, options) => void (commits.push(`mask: ${label}`), details.push(options?.detail)),
    };
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id, title: props.title }, `${props.label} ${props.value}`);
  }

  const e = React.createElement;
  const grab = (kind: string, { hot, selected, cursor, title, ...rest }: Omit<HandleDotProps, "at">) => ({
    props: { "data-handle": kind, "data-hot": String(hot === true), "data-selected": String(selected === true), "data-cursor": cursor ?? "", ...rest },
    title: title ? e("title", null, title) : null,
  });
  const HandleDot = ({ at, ...props }: HandleDotProps) => {
    const g = grab("dot", props);
    return e("circle", { cx: at.x, cy: at.y, ...g.props }, g.title);
  };
  const HandleLine = ({ from, to, ...props }: HandleLineProps) => {
    const g = grab("line", props);
    return e("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y, ...g.props }, g.title);
  };
  const tokens = new Proxy({}, { get: (_t, k) => `var(--${String(k)})` });
  const ui = {
    Stack: ({ children, gap, style }: StackProps) => e("div", { "data-stack-gap": gap, style }, children),
    Row: ({ children, gap, style }: RowProps) => e("div", { "data-row-gap": gap, style }, children),
    Button: ({ active, variant: _variant, size: _size, full: _full, ...rest }: ButtonProps) =>
      e("button", { type: "button", "aria-pressed": active === undefined ? undefined : active, ...rest }),
    Text: ({ children, tone, size }: TextProps) => e("span", { "data-kit": "text", "data-tone": tone, "data-size": size }, children),
    ProgressBar: ({ label }: ProgressBarProps) => e("div", { role: "progressbar", "aria-label": label }),
    Select: ({ value, onChange, options, placeholder, disabled, ariaLabel, title }: SelectProps) =>
      e(
        "select",
        { value, disabled, "aria-label": ariaLabel, title, onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => onChange(ev.target.value) },
        placeholder !== undefined ? e("option", { value: "" }, placeholder) : null,
        ...(options ?? []).map((o) => e("option", { key: o.value, value: o.value, disabled: o.disabled }, o.label)),
      ),
    notify: (n: string | NoticeOptions) => {
      notices.push(typeof n === "string" ? { message: n } : n);
      return { update: () => {}, close: () => {} };
    },
    tokens,
  };

  const textureKey = (key: string, variant?: string) => `${key}/${variant ?? ""}`;

  const members = {
    version: 1,
    extensionId: EXT_ID,
    react: React,
    registerPanel: (c: PanelContribution) => void panels.push(c),
    registerProcessingStage: (c: ProcessingStageContribution) => void stages.push(c),
    registerGridMenuItem: (c: GridMenuItemContribution) => void menuItems.push(c),
    setStageTexture: (_stage: string, key: string, tex: StageTextureData | null, variant?: string) => void textures.set(textureKey(key, variant), tex),
    setStageTextureProvider: (_stage: string, key: string, provide: Provider | null, options?: StageTextureProviderOptions) => {
      providers.set(key, provide);
      providerOptions.set(key, options);
    },
    dropStageTextureVariants: (_stage: string, key: string, variant?: string) => void dropped.push(`${key}/${variant ?? "*"}`),
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: { Slider },
    cursors: { resolve: (token: string) => token },
    develop: {
      useDevelopOverlay,
      useParamScope,
      HandleDot,
      HandleLine,
      framePoint: (el: Element, clientX: number, clientY: number) => {
        const r = el.getBoundingClientRect();
        return { x: clientX - r.left, y: clientY - r.top };
      },
      setCanvasTool: (t: CanvasTool | null) => tool.setState({ held: t }),
      useCanvasToolHeld: () => tool((s) => s.held !== null),
      blendModes: BLEND_MODES,
      geometry: (): PhotoGeometry => photoGeometry,
      renderPhotoFrame: async (id: string, _params: DevelopParams, bag?: Record<string, unknown>, options?: { maxEdge?: number }) => {
        frames.asked.push({ id, bag, maxEdge: options?.maxEdge });
        return frames.wait ?? frames.answer;
      },
    },
    catalog: {
      // As core's, from 3.3.1.
      contentsRevision: safelight === "3.2.11" ? undefined : ({ fileRevision }: FakePhoto) => (fileRevision?.includes(".") ? fileRevision : undefined),
      getLook: async (id: string) => {
        if (!catalog.getState().photos.some((p) => p.id === id)) throw new Error(`no photo ${id}`);
        return { params: { exposure: 0 } as unknown as DevelopParams, paramBag: { ...(looks.get(id) ?? {}) } };
      },
      useVisiblePhotos: () => catalog((s) => s.photos),
      photoDisplayName: (p: FakePhoto) => (p.copyName ? `${p.filename} (${p.copyName})` : p.filename),
    },
    events: {
      onBroadcast: (handler: (m: BroadcastMessage) => void) => {
        broadcasts.add(handler);
        return () => broadcasts.delete(handler);
      },
    },
    ui,
    stores: { create, useDevelopStore: develop, useCatalogStore: catalog, useSettings: settings },
  };

  return {
    // The fake implements only what the extension reads; the strict proxy
    // throws, naming the member, on anything else.
    api: strict(members, "api") as unknown as SafelightAPI,
    panels,
    stages,
    menuItems,
    textures,
    providers,
    providerOptions,
    dropped,
    notices,
    commits,
    details,
    looks,
    frames,
    asked,
    params: () => develop.getState().paramBag,
    patch: (bag) => develop.getState().setDynParams(bag),
    openPhoto: (id, bag = {}) => develop.setState({ photoId: id, paramBag: { ...bag } }),
    setPhotos: (photos) => catalog.setState({ photos }),
    broadcast: (m) => {
      for (const h of broadcasts) h(m);
    },
    tool: () => tool.getState().held,
    setMask: (id) => mask.setState({ id, bag: {} }),
    maskBag: () => mask.getState().bag,
    settle: async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    },
    setImageRect: (rect, aspect = 1.5) => layout.setState({ rect, aspect }),
    setGeometry: (g) => {
      photoGeometry = g;
      develop.setState((s) => ({ params: { ...s.params } }));
    },
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
  };
}

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" && key !== "tokens" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
