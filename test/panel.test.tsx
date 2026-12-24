// The panel: the photo laid over this one (chosen from the grid's photos),
// Place / Done for the handles, Remove, then the blend mode and the sliders.
// In a mask, only the mask's blend mode and opacity.

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { CompositePanel } from "../src/Panel";
import { OWN, PARAM } from "../src/params";
import { React } from "../src/rt";
import { BLEND_MODES, PHOTOS, fakeApi } from "./support/fake-api";

afterEach(() => {
  cleanup();
  deactivate();
});

function setup(bag: Record<string, unknown> = {}) {
  const rig = fakeApi(bag);
  activate(rig.api);
  const view = render(<CompositePanel />);
  const source = () => view.getByRole("combobox", { name: "Photo laid over this one" }) as HTMLSelectElement;
  const button = (name: string) => view.getByRole("button", { name }) as HTMLButtonElement;
  return { rig, view, source, button };
}

const WITH_SOURCE = { [PARAM.overlay]: "src", [PARAM.name]: "SRC.JPG", [PARAM.opacity]: 100 };

describe("choosing the photo", () => {
  it("lists the open photo as This photo, then the grid's others by name", () => {
    const { source } = setup();
    const options = [...source().querySelectorAll("option")].map((o) => [o.value, o.text]);
    expect(options).toEqual([
      ["", "Choose a photo"],
      [OWN, "This photo"],
      ["src", "SRC.JPG"],
      ["other", "OTHER.JPG"],
    ]);
    expect(source().title).toMatch(/right-click/i);
  });

  it("lays the chosen photo over this one", async () => {
    const { rig, source } = setup();
    fireEvent.change(source(), { target: { value: "src" } });
    await act(() => rig.settle());
    expect(rig.params()[PARAM.overlay]).toBe("src");
    expect(rig.commits).toEqual(["Composite: choose photo"]);
  });

  it("says why it refuses a photo, and writes nothing", async () => {
    const { rig, source } = setup();
    rig.looks.set("other", { [PARAM.overlay]: "base" });
    fireEvent.change(source(), { target: { value: "other" } });
    await act(() => rig.settle());
    expect(rig.notices[0]).toMatchObject({ tone: "warning" });
    expect(rig.params()[PARAM.overlay]).toBeUndefined();
  });

  it("names the source by its name now, not the one stored when it was chosen", () => {
    const rig = fakeApi(WITH_SOURCE);
    rig.setPhotos(PHOTOS.map((p) => (p.id === "src" ? { ...p, filename: "RENAMED.JPG" } : p)));
    activate(rig.api);
    const view = render(<CompositePanel />);
    const source = view.getByRole("combobox", { name: "Photo laid over this one" }) as HTMLSelectElement;
    expect(source.selectedOptions[0].text).toBe("RENAMED.JPG");
    act(() => rig.setPhotos(PHOTOS.filter((p) => p.id !== "src")));
    expect(source.querySelectorAll("option")[0].text).toBe("Missing: RENAMED.JPG");
  });

  it("names a source that left the catalogue, and says nothing is drawn", () => {
    const rig = fakeApi(WITH_SOURCE);
    rig.setPhotos(PHOTOS.filter((p) => p.id !== "src"));
    activate(rig.api);
    const view = render(<CompositePanel />);
    const source = view.getByRole("combobox", { name: "Photo laid over this one" }) as HTMLSelectElement;
    expect(source.value).toBe("");
    expect(source.querySelectorAll("option")[0].text).toBe("Missing: SRC.JPG");
    expect(source.title).toMatch(/isn't in the catalogue any more, so nothing is drawn/);
  });
});

describe("with a photo laid over", () => {
  it("shows it chosen, with its blending and placement", () => {
    const { source, view } = setup(WITH_SOURCE);
    expect(source().value).toBe("src");
    expect((view.getByRole("combobox", { name: "Blend mode" }) as HTMLSelectElement).value).toBe("0");
  });

  it("holds the handles on the photo with Place, and lets them go with Done", () => {
    const { rig, button } = setup(WITH_SOURCE);
    fireEvent.click(button("Place"));
    expect(rig.tool()).not.toBeNull();
    fireEvent.click(button("Done"));
    expect(rig.tool()).toBeNull();
  });

  it("can't place or remove without a photo laid over", () => {
    const { button } = setup();
    expect(button("Place").disabled).toBe(true);
    expect(button("Remove").disabled).toBe(true);
  });

  it("removes the overlay as one step", async () => {
    const { rig, button } = setup(WITH_SOURCE);
    fireEvent.click(button("Remove"));
    await act(() => rig.settle());
    expect(rig.params()[PARAM.overlay]).toBeUndefined();
    expect(rig.commits).toEqual(["Composite: remove"]);
  });

  it("offers core's blend modes by their numbers", () => {
    const { view } = setup(WITH_SOURCE);
    const select = view.getByRole("combobox", { name: "Blend mode" });
    expect([...select.querySelectorAll("option")].map((o) => [o.value, o.text])).toEqual(BLEND_MODES.map((m, i) => [String(i), m.label]));
  });

  it("changes the blend mode as one step", () => {
    const { rig, view } = setup(WITH_SOURCE);
    fireEvent.change(view.getByRole("combobox", { name: "Blend mode" }), { target: { value: "9" } });
    expect(rig.params()[PARAM.mode]).toBe(9);
    expect(rig.commits).toEqual(["Composite: blend mode"]);
  });

  it("drags opacity, size and rotation live and commits each on release", () => {
    const { rig, view } = setup(WITH_SOURCE);
    const [opacity, size, rotation] = rig.sliders(view.container);
    expect([opacity.label, size.label, rotation.label]).toEqual(["Opacity", "Size", "Rotation"]);
    act(() => opacity.onChange(40.4));
    expect(rig.params()[PARAM.opacity]).toBe(40);
    act(() => size.onChange(55));
    act(() => rotation.onChange(-12.34));
    expect(rig.params()[PARAM.place]).toEqual({ x: 0.5, y: 0.5, scale: 55, angle: -12.3 });
    expect(rig.commits).toEqual([]);
    act(() => size.onCommit?.());
    expect(rig.commits).toEqual(["Composite: size"]);
    expect(rig.details).toEqual(["Size 55"]);
  });
});

describe("blended with itself", () => {
  const WITH_OWN = { [PARAM.overlay]: OWN, [PARAM.opacity]: 100, [PARAM.place]: { x: 0.2, y: 0.5, scale: 40, angle: 5 } };

  it("shows This photo chosen, with its blending and nothing to place", () => {
    const { rig, source, button, view } = setup(WITH_OWN);
    expect(source().value).toBe(OWN);
    expect(source().selectedOptions[0].text).toBe("This photo");
    expect(source().title).toMatch(/blended with itself/);
    expect(button("Place").disabled).toBe(true);
    expect(button("Remove").disabled).toBe(false);
    expect(rig.sliders(view.container).map((s) => s.label)).toEqual(["Opacity"]);
    expect(view.getByRole("combobox", { name: "Blend mode" }).title).toMatch(/Normal leaves it as it is/);
  });

  it("is chosen from the list, letting the handles go", async () => {
    const { rig, source, button } = setup(WITH_SOURCE);
    fireEvent.click(button("Place"));
    fireEvent.change(source(), { target: { value: OWN } });
    await act(() => rig.settle());
    expect(rig.params()[PARAM.overlay]).toBe(OWN);
    expect(rig.tool()).toBeNull();
    expect(rig.notices).toEqual([]);
  });
});

describe("the values shown", () => {
  it("shows a handle-dragged size and rotation to the sliders' steps", () => {
    const { rig, view } = setup({ ...WITH_SOURCE, [PARAM.place]: { x: 0.5, y: 0.5, scale: 63.508422074185376, angle: 41.25893231102327 } });
    const [, size, rotation] = rig.sliders(view.container);
    expect(size.value).toBe(64);
    expect(rotation.value).toBe(41.3);
  });
});

describe("turned off with the panel open", () => {
  it("lets the panel go without an error", () => {
    const { view } = setup(WITH_SOURCE);
    deactivate();
    expect(() => view.unmount()).not.toThrow();
  });
});

describe("while the other photo is drawn", () => {
  it("shows the panel's busy state until its render is done", async () => {
    const { rig, view } = setup(WITH_SOURCE);
    let done: (b: ImageBitmap | null) => void = () => {};
    rig.frames.wait = new Promise((resolve) => (done = resolve));
    expect(view.queryByRole("progressbar")).toBeNull();
    const provide = rig.providers.get("overlay");
    const run = provide?.("src", new AbortController().signal, {}, { export: false });
    await act(() => rig.settle());
    expect(view.getByRole("progressbar", { name: "Drawing SRC.JPG" })).toBeTruthy();
    const label = view.getByText("Drawing SRC.JPG");
    expect(label.getAttribute("data-kit")).toBe("text");
    expect(label.getAttribute("data-tone")).toBe("secondary");
    expect(label.getAttribute("data-size")).toBeNull();
    done(null);
    await act(async () => {
      await run;
    });
    expect(view.queryByRole("progressbar")).toBeNull();
  });
});

describe("in a mask", () => {
  it("edits only the mask's blend mode and opacity", () => {
    const rig = fakeApi(WITH_SOURCE);
    activate(rig.api);
    rig.setMask("m1");
    const view = render(<CompositePanel />);
    expect(view.queryByRole("combobox", { name: "Photo laid over this one" })).toBeNull();
    const [opacity] = rig.sliders(view.container);
    expect(rig.sliders(view.container)).toHaveLength(1);
    act(() => opacity.onChange(60));
    fireEvent.change(view.getByRole("combobox", { name: "Blend mode" }), { target: { value: "2" } });
    expect(rig.maskBag()).toEqual({ [PARAM.opacity]: 60, [PARAM.mode]: 2 });
    expect(rig.params()[PARAM.opacity]).toBe(100);
  });
});
