// Composite in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel, the handles and the notices read it
// through api.i18n, and what it registers (the panel's title, the grid's menu
// item) Safelight translates under the same keys. Every locale file
// translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { chooseSource } from "../src/edit";
import { PlaceOverlay } from "../src/Handles";
import { activate, deactivate } from "../src/index";
import { CompositePanel } from "../src/Panel";
import { OWN, PARAM } from "../src/params";
import { React } from "../src/rt";
import manifest from "../safelight.json";
import { PHOTOS, fakeApi, type Rig } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const WITH_SOURCE = { [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG", [PARAM.opacity]: 100 };

afterEach(() => {
  cleanup();
  deactivate();
});

function started(bag: Record<string, unknown> = {}, options: { language?: string; messages?: Record<string, string> } = {}): Rig {
  deactivate();
  const rig = fakeApi(bag, options);
  activate(rig.api);
  return rig;
}

/** Every key Composite shows: what it registers, what its panel and handles
 *  ask for in every state they have, and every refusal it can notify. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>([manifest.name]);
  const rigs: Rig[] = [];
  const use = (rig: Rig) => (rigs.push(rig), rig);

  const none = use(started());
  for (const p of none.panels) keys.add(p.title);
  for (const m of none.menuItems) if (typeof m.label === "string") keys.add(m.label);
  render(<CompositePanel />);
  cleanup();

  const ready = use(started(WITH_SOURCE));
  const view = render(<CompositePanel />);
  act(() => view.getByRole("button", { name: "Place" }).click());
  let release: (b: ImageBitmap | null) => void = () => {};
  ready.frames.wait = new Promise((resolve) => (release = resolve));
  const run = ready.providers.get("overlay")?.("src", new AbortController().signal, {}, { export: false });
  await act(() => ready.settle());
  release(null);
  await act(async () => {
    await run;
  });
  cleanup();

  const missing = use(started(WITH_SOURCE));
  missing.setPhotos(PHOTOS.filter((p) => p.id !== "src"));
  render(<CompositePanel />);
  cleanup();

  use(started({ [PARAM.overlay]: OWN, [PARAM.opacity]: 100 }));
  render(<CompositePanel />);
  cleanup();

  const masked = use(started(WITH_SOURCE));
  masked.setMask("m1");
  render(<CompositePanel />);
  cleanup();

  const handles = use(started({ ...WITH_SOURCE, [PARAM.place]: { x: 0.5, y: 0.5, scale: 100, angle: 0 } }));
  act(() => handles.setImageRect({ x: 0, y: 0, w: 300, h: 200 }));
  render(<PlaceOverlay />);
  cleanup();

  const refused = use(started());
  refused.looks.set("src", { [PARAM.overlay]: "base" });
  refused.looks.set("other", { [PARAM.overlay]: "src" });
  for (const id of ["src", "other", "gone"]) await chooseSource(id);
  refused.openPhoto(null);
  await chooseSource("src");

  for (const rig of rigs) for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Composite in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels the panel and its blend modes in the language in use, and keeps Undo's step names in English", async () => {
    const fr = locale("fr");
    const rig = started(WITH_SOURCE, { language: "fr", messages: fr });
    const view = render(<CompositePanel />);
    expect(view.getByRole("combobox", { name: fr["Photo laid over this one"] })).toBeTruthy();
    expect(view.getByRole("button", { name: fr.Remove })).toBeTruthy();
    const mode = view.getByRole("combobox", { name: fr["Blend mode"] }) as HTMLSelectElement;
    expect([...mode.options].map((o) => o.text)).toContain(fr.Multiply);
    expect(rig.sliders(view.container).map((s) => s.label)).toEqual([fr.Opacity, fr.Size, fr.Rotation]);
    act(() => view.getByRole("button", { name: fr.Remove }).click());
    await act(() => rig.settle());
    expect(rig.commits).toEqual(["Composite: remove"]);
    expect(rig.details).toEqual(["Overlay removed"]);
  });

  it("says why it refuses a photo in the language in use, listing the photos the language's way", async () => {
    const de = locale("de");
    const rig = started({}, { language: "de", messages: de });
    rig.looks.set("src", { [PARAM.overlay]: "other" });
    rig.looks.set("other", { [PARAM.overlay]: "base" });
    await chooseSource("gone");
    await chooseSource("src");
    expect(rig.notices.map((n) => n.message)).toEqual([
      de["That photo isn't in the catalogue any more."],
      de["{name} already has this photo laid over it, through {photos}: take that off first, or a photo would be drawn inside itself."]
        .replace("{name}", "SRC.JPG")
        .replace("{photos}", "OTHER.JPG"),
    ]);
  });
});
