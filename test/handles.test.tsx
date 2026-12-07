// The overlay's handles on the photo while Place is held: drag anywhere to
// move it, a corner to size it, the knob above it to turn it; one undo step
// per gesture.

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlaceOverlay } from "../src/Handles";
import { activate, deactivate } from "../src/index";
import { PARAM, readPlace } from "../src/params";
import { React } from "../src/rt";
import type { CropRect } from "../src/safelight";
import { fakeApi } from "./support/fake-api";
import { geometry } from "./support/geometry";

// A 3:2 photo; the source is square (4000 × 4000), so at 100 % it is the
// photo's height high and as wide, centred.
const RECT = { x: 100, y: 50, w: 600, h: 400 };
const at = (u: number, v: number) => ({ x: RECT.x + u * RECT.w, y: RECT.y + v * RECT.h });

const captured = new Set<number>();
Object.assign(Element.prototype, {
  setPointerCapture: (id: number) => void captured.add(id),
  releasePointerCapture: (id: number) => void captured.delete(id),
  hasPointerCapture: (id: number) => captured.has(id),
});

afterEach(() => {
  cleanup();
  deactivate();
});

function setup(place = { x: 0.5, y: 0.5, scale: 100, angle: 0 }, crop?: CropRect) {
  const rig = fakeApi({ [PARAM.overlay]: "src", [PARAM.opacity]: 100, [PARAM.place]: place });
  if (crop) rig.setGeometry(geometry(crop));
  activate(rig.api);
  act(() => rig.setImageRect(RECT));
  const view = render(<PlaceOverlay />);
  const q = (sel: string) => {
    const el = view.container.querySelector(sel);
    if (!el) throw new Error(`nothing at ${sel}`);
    return el;
  };
  return { rig, view, q, place: () => readPlace(rig.params()) };
}

type Kind = "pointerDown" | "pointerMove" | "pointerUp";
const press = (el: Element, pt: { x: number; y: number }, type: Kind) =>
  fireEvent[type](el, { clientX: pt.x, clientY: pt.y, pointerId: 1, button: 0, buttons: type === "pointerUp" ? 0 : 1 });
const drag = (el: Element, from: { x: number; y: number }, to: { x: number; y: number }) => {
  press(el, from, "pointerDown");
  press(el, to, "pointerMove");
  press(el, to, "pointerUp");
};

describe("drawing", () => {
  it("marks the overlay's corners with core's handles, and its outline", () => {
    const { view } = setup();
    const dots = [...view.container.querySelectorAll('[data-cm-corner]')];
    expect(dots).toHaveLength(4);
    // Square overlay fitted to the height of a 3:2 photo: u from 1/6 to 5/6.
    expect(Number(dots[0].getAttribute("cx"))).toBeCloseTo(at(1 / 6, 0).x, 6);
    expect(Number(dots[0].getAttribute("cy"))).toBeCloseTo(at(1 / 6, 0).y, 6);
    expect(Number(dots[2].getAttribute("cx"))).toBeCloseTo(at(5 / 6, 1).x, 6);
    expect(dots[0].getAttribute("data-handle")).toBe("dot");
    expect(dots[0].getAttribute("data-cursor")).toBe("crop-resize-nwse");
    expect(dots[1].getAttribute("data-cursor")).toBe("crop-resize-nesw");
    expect(view.container.querySelectorAll('[data-handle="line"]').length).toBeGreaterThanOrEqual(4);
  });

  it("puts the rotate knob 24 px above the top edge", () => {
    const { q } = setup({ x: 0.5, y: 0.5, scale: 50, angle: 0 });
    const knob = q("[data-cm-rotate]");
    expect(Number(knob.getAttribute("cx"))).toBeCloseTo(at(0.5, 0).x, 6);
    expect(Number(knob.getAttribute("cy"))).toBeCloseTo(at(0.5, 0.25).y - 24, 6);
    expect(knob.getAttribute("data-cursor")).toBe("crop-rotate");
  });

  it("puts the corners inside the crop, at 100 % the largest the cropped frame holds", () => {
    // The middle half of the 3:2 photo's width: a 3:4 frame, so the square
    // overlay is as wide as the crop and three quarters as high, centred.
    const { view } = setup(undefined, { x: 0.25, y: 0, width: 0.5, height: 1 });
    const dots = [...view.container.querySelectorAll("[data-cm-corner]")];
    expect(Number(dots[0].getAttribute("cx"))).toBeCloseTo(at(0.25, 0).x, 6);
    expect(Number(dots[0].getAttribute("cy"))).toBeCloseTo(at(0, 0.125).y, 6);
    expect(Number(dots[2].getAttribute("cx"))).toBeCloseTo(at(0.75, 0).x, 6);
    expect(Number(dots[2].getAttribute("cy"))).toBeCloseTo(at(0, 0.875).y, 6);
  });

  it("draws nothing before the canvas lays out", () => {
    const rig = fakeApi({ [PARAM.overlay]: "src" });
    activate(rig.api);
    const view = render(<PlaceOverlay />);
    expect(view.container.querySelector("[data-cm-corner]")).toBeNull();
  });
});

describe("dragging", () => {
  it("moves the overlay by a drag anywhere, as one step", () => {
    const { rig, q, place } = setup();
    drag(q("[data-cm-surface]"), at(0.5, 0.5), at(0.6, 0.4));
    expect(place().x).toBeCloseTo(0.6, 9);
    expect(place().y).toBeCloseTo(0.4, 9);
    expect(rig.commits).toEqual(["Composite: move"]);
    expect(rig.details).toEqual(["Centre 60%, 40%"]);
  });

  it("moves the overlay through the crop's frame on a cropped photo", () => {
    const { q, place } = setup(undefined, { x: 0.25, y: 0, width: 0.5, height: 1 });
    drag(q("[data-cm-surface]"), at(0.5, 0.5), at(0.6, 0.4));
    expect(place().x).toBeCloseTo(0.7, 9);
    expect(place().y).toBeCloseTo(0.4, 9);
  });

  it("makes no step for a press that doesn't move", () => {
    const { rig, q } = setup();
    const s = q("[data-cm-surface]");
    press(s, at(0.5, 0.5), "pointerDown");
    press(s, at(0.5, 0.5), "pointerUp");
    expect(rig.commits).toEqual([]);
  });

  it("sizes the overlay from a corner, about its centre", () => {
    const { rig, q, place } = setup({ x: 0.5, y: 0.5, scale: 50, angle: 0 });
    // The bottom-right corner at 50 %: half the photo's height, square, so a
    // quarter height (1/6 of the 3:2 width) right of the centre.
    drag(q('[data-cm-corner="2"]'), at(0.5 + 1 / 6, 0.75), at(0.5 + 2 / 6, 1));
    expect(place().scale).toBeCloseTo(100, 6);
    expect(rig.commits).toEqual(["Composite: size"]);
  });

  it("writes the size and the angle to a hundredth, as Crop stores its angle", () => {
    const { q, place } = setup({ x: 0.5, y: 0.5, scale: 50, angle: 0 });
    drag(q('[data-cm-corner="2"]'), at(0.5 + 1 / 6, 0.75), at(0.7123457, 0.9234567));
    expect(place().scale).not.toBe(50);
    expect(place().scale).toBe(Math.round(place().scale * 100) / 100);
    const knob = q("[data-cm-rotate]");
    drag(knob, { x: Number(knob.getAttribute("cx")), y: Number(knob.getAttribute("cy")) }, at(0.8123457, 0.3234567));
    expect(place().angle).not.toBe(0);
    expect(place().angle).toBe(Math.round(place().angle * 100) / 100);
  });

  it("turns the overlay by the knob", () => {
    const { rig, q, place } = setup({ x: 0.5, y: 0.5, scale: 50, angle: 0 });
    const knob = q("[data-cm-rotate]");
    const from = { x: Number(knob.getAttribute("cx")), y: Number(knob.getAttribute("cy")) };
    drag(knob, from, at(0.9, 0.5));
    expect(place().angle).toBeCloseTo(90, 6);
    expect(rig.commits).toEqual(["Composite: rotate"]);
    expect(rig.details).toHaveLength(1);
    expect(rig.details[0]).toMatch(/^Rotation -?[\d.]+$/);
  });
});
