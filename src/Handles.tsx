// Composite, a Safelight extension (GPL-3.0-or-later).
// The other photo's handles on this one, while Place holds the canvas tool:
// a drag anywhere moves it, a corner sizes it about its centre, the knob
// above its top edge turns it. Each gesture writes live and commits once, one
// undo step. Ctrl, Cmd and Space pan and zoom as always (the tool is
// zoomable).
//
// The placement lives in the photo's frame (placement.ts): a pointer reaches
// it from the canvas's own mapping to source UV and the photo's geometry, and
// the outline is drawn where the stage draws the overlay on the source, so it
// sits right through zoom, pan, crop and straighten.

import type { PointerEvent } from "react";
import { commit, openPlace, placementDetail, writePlace } from "./edit";
import { OWN, RANGES, readSource, type Place } from "./params";
import { angleAfterDrag, corners, onSource, rotateHandle, scaleAfterDrag, toFrame, type Pt } from "./placement";
import { React, api } from "./rt";
import type { CanvasTool } from "./safelight";
import { controller } from "./store";

/** How far above the top edge the rotate knob sits, in screen px. */
const KNOB_GAP = 24;

const CORNER_CURSORS = ["crop-resize-nwse", "crop-resize-nesw", "crop-resize-nwse", "crop-resize-nesw"] as const;

interface Drag {
  kind: "move" | "size" | "rotate";
  pointerId: number;
  /** The pointer at the press, in the frame's UV. */
  start: Pt;
  /** The placement at the press. */
  place: Place;
  /** What the commit calls the gesture; null until it has changed something. */
  label: string | null;
}

const LABELS: Readonly<Record<Drag["kind"], string>> = { move: "move", size: "size", rotate: "rotate" };

const clampCentre = (v: number) => Math.min(RANGES.centre.max, Math.max(RANGES.centre.min, v));

export const PLACE_TOOL: CanvasTool = {
  overlay: PlaceOverlay,
  zoomable: true,
};

export function PlaceOverlay() {
  const overlay = api.develop.useDevelopOverlay();
  const t = api.i18n.useT();
  const bag = api.stores.useDevelopStore((s) => s.paramBag);
  const photoId = api.stores.useDevelopStore((s) => s.photoId);
  api.stores.useDevelopStore((s) => s.params);
  const root = React.useRef<HTMLDivElement | null>(null);
  const drag = React.useRef<Drag | null>(null);
  const [, redraw] = React.useState(0);

  const finish = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    redraw((n) => n + 1);
    if (d.label) commit(d.label, placementDetail(d.label));
  };

  React.useEffect(() => finish, [photoId]);
  React.useEffect(() => () => finish(), []);

  const { toScreen, toImage, radiusToImage } = overlay;
  const source = readSource(bag);
  const frame = controller().openFrame();
  if (!toScreen || !toImage || !radiusToImage || !photoId || !source || source === OWN || !frame) return null;
  const overlayAspect = controller().overlayAspect(source) ?? 1;
  const place = openPlace();

  const pointerUv = (e: PointerEvent<Element>): Pt | null => {
    if (!root.current) return null;
    const p = api.develop.framePoint(root.current, e.clientX, e.clientY);
    return toFrame(frame, toImage(p.x, p.y));
  };

  const begin = (kind: Drag["kind"]) => (e: PointerEvent<Element>) => {
    if (e.button !== 0) return;
    const start = pointerUv(e);
    if (!start) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, pointerId: e.pointerId, start, place: openPlace(), label: null };
    redraw((n) => n + 1);
  };

  const onMove = (e: PointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId || e.buttons === 0) return;
    const now = pointerUv(e);
    if (!now || (d.label === null && now.x === d.start.x && now.y === d.start.y)) return;
    const centre = { x: d.place.x, y: d.place.y };
    if (d.kind === "move") writePlace({ x: clampCentre(d.place.x + now.x - d.start.x), y: clampCentre(d.place.y + now.y - d.start.y) });
    else if (d.kind === "size") writePlace({ scale: scaleAfterDrag(d.place, centre, d.start, now, frame.aspect) });
    else writePlace({ angle: angleAfterDrag(d.place, centre, d.start, now, frame.aspect) });
    d.label = LABELS[d.kind];
  };

  const onUp = (e: PointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    finish();
  };

  const tracking = { onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp, onLostPointerCapture: onUp };
  const held = drag.current;
  const onPhoto = onSource(place, frame);
  const [tl, tr, br, bl] = corners(onPhoto, frame.photoAspect, overlayAspect).map((c) => toScreen(c.x, c.y));
  const topMiddle = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
  const knobUv = rotateHandle(onPhoto, frame.photoAspect, overlayAspect, radiusToImage(KNOB_GAP));
  const knob = toScreen(knobUv.x, knobUv.y);
  const { HandleDot, HandleLine } = api.develop;
  const outline = [tl, tr, br, bl];

  return (
    <div ref={root} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div
        data-cm-surface=""
        style={{ position: "absolute", inset: 0, cursor: api.cursors.resolve("crop-move"), touchAction: "none" }}
        onPointerDown={begin("move")}
        {...tracking}
      />
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
        {outline.map((from, i) => (
          <HandleLine key={`edge${i}`} from={from} to={outline[(i + 1) % 4]} hot={held?.kind === "move"} />
        ))}
        <HandleLine from={topMiddle} to={knob} hot={held?.kind === "rotate"} />
        {outline.map((pt, i) => (
          <HandleDot
            key={`corner${i}`}
            data-cm-corner={i}
            at={pt}
            cursor={CORNER_CURSORS[i]}
            hot={held?.kind === "size"}
            title={t("Drag to size the photo laid over this one")}
            onPointerDown={begin("size")}
            {...tracking}
          />
        ))}
        <HandleDot
          data-cm-rotate=""
          at={knob}
          cursor="crop-rotate"
          hot={held?.kind === "rotate"}
          title={t("Drag to turn the photo laid over this one")}
          onPointerDown={begin("rotate")}
          {...tracking}
        />
      </svg>
    </div>
  );
}
