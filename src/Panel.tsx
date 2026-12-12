// Composite, a Safelight extension (GPL-3.0-or-later).
// The panel: the photo laid over this one, chosen from the photos the grid
// shows; Place / Done (hold the handles on the photo or let them go) and
// Remove; while the other photo is drawn, the busy line Sky Replacement
// shows; then the blend mode, Opacity, Size and Rotation. A slider drag
// writes live and commits on release, one undo step. In a mask it is the
// mask's blend mode and opacity alone: the overlay and its placement are the
// photo's.

import { TITLE, type Status } from "./controller";
import { chooseSource, commit, openPlace, placementDetail, write, writePlace } from "./edit";
import { PLACE_TOOL } from "./Handles";
import { DEFAULT_PLACE, PARAM, RANGES, readMode, readOpacity, type Bag } from "./params";
import { React, api } from "./rt";
import type { ParamScope, SafelightAPI } from "./safelight";
import { controller, store } from "./store";

const TIPS = {
  mode: "How the other photo's colours mix with this one's: Screen or Lighten for a double exposure, Overlay or Soft Light for a texture, Normal for a watermark",
  opacity: "How strongly the other photo shows over this one",
  maskOpacity: "How strongly the other photo shows inside this mask. Choose the photo in the Composite panel; set its opacity there to 0 to show it only in masks",
  size: "The other photo's size, in percent of the largest that fits inside this one as it is cropped. Drag a corner on the photo to change it there",
  rotation: "Turns the other photo, in degrees clockwise on this one as it is cropped. Drag the knob above it on the photo to turn it there",
  remove: "Take the other photo off this one",
};

type Translate = SafelightAPI["i18n"]["t"];

function sourceTip(status: Status, t: Translate): string {
  switch (status.kind) {
    case "none":
      return t("Choose a photo to lay over this one, from the photos the Library grid shows. You can also right-click a photo in the grid and choose Composite onto the open photo");
    case "ready":
      return t("{name}, drawn with its own edit. Choose another photo to swap it", { name: status.name });
    case "failed":
      return t("{name} couldn't be drawn, so nothing is drawn: its original may be offline or unreadable, or its frame too large to hold", { name: status.name });
    case "missing":
      return t("{name} isn't in the catalogue any more, so nothing is drawn. Choose another photo, or Remove", { name: status.name });
  }
}

const snap = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed((String(step).split(".")[1] ?? "").length));
const clamp = (v: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, v));

function Blending({ bag, set, done, opacityTip }: { bag: Bag; set: (patch: Record<string, unknown>) => void; done: (what: string) => void; opacityTip: string }) {
  const { Slider } = api.components;
  const { Select } = api.ui;
  const t = api.i18n.useT();
  const options = api.develop.blendModes.map((m, i) => ({ value: String(i), label: t(m.label) }));
  return (
    <>
      <Select
        value={String(readMode(bag))}
        options={options}
        ariaLabel={t("Blend mode")}
        title={t(TIPS.mode)}
        onChange={(v) => {
          set({ [PARAM.mode]: Number(v) });
          done("blend mode");
        }}
      />
      <Slider
        label={t("Opacity")}
        title={t(opacityTip)}
        value={readOpacity(bag)}
        min={RANGES.opacity.min}
        max={RANGES.opacity.max}
        step={RANGES.opacity.step}
        defaultValue={100}
        onChange={(v) => set({ [PARAM.opacity]: clamp(Math.round(v), RANGES.opacity) })}
        onCommit={() => done("opacity")}
      />
    </>
  );
}

function PhotoPanel() {
  const { Slider } = api.components;
  const { Button, ProgressBar, Row, Select, Stack, Text } = api.ui;
  const bag = api.stores.useDevelopStore((s) => s.paramBag);
  const openId = api.stores.useDevelopStore((s) => s.photoId);
  api.stores.useCatalogStore((s) => s.photos);
  const visible = api.catalog.useVisiblePhotos();
  store()((s) => s.tick);
  const held = api.develop.useCanvasToolHeld();
  const t = api.i18n.useT();

  React.useEffect(() => {
    store().getState().panelShown(true);
    return () => store().getState().panelShown(false);
  }, []);

  const status = controller().status(bag);
  const chosen = status.kind === "ready" || status.kind === "failed" ? status.id : "";
  const options = visible.filter((p) => p.id !== openId).map((p) => ({ value: p.id, label: api.catalog.photoDisplayName(p) }));
  if (status.kind === "ready" || status.kind === "failed") {
    if (!options.some((o) => o.value === status.id)) options.unshift({ value: status.id, label: status.name });
  }
  const placeholder = status.kind === "missing" ? t("Missing: {name}", { name: status.name }) : t("Choose a photo");
  const place = openPlace();
  const has = status.kind !== "none";
  const busyLabel = (status.kind === "ready" || status.kind === "failed") && controller().drawing(status.id) ? t("Drawing {name}", { name: status.name }) : null;

  return (
    <Stack gap={6} style={{ padding: 12 }}>
      <Select
        value={chosen}
        options={options}
        placeholder={placeholder}
        ariaLabel={t("Photo laid over this one")}
        title={sourceTip(status, t)}
        onChange={(id) => {
          if (id) void chooseSource(id);
        }}
      />
      {busyLabel && (
        <Stack gap={4}>
          <Text tone="secondary">{busyLabel}</Text>
          <ProgressBar indeterminate label={busyLabel} />
        </Stack>
      )}
      <Row gap={4}>
        <Button
          size="sm"
          active={held}
          disabled={!has}
          title={
            held
              ? t("Stop placing the other photo (Esc)")
              : t("Show handles on the photo: drag to move the other photo, a corner to size it, the knob above it to turn it")
          }
          onClick={() => api.develop.setCanvasTool(held ? null : PLACE_TOOL)}
        >
          {held ? t("Done") : t("Place")}
        </Button>
        <Button size="sm" disabled={!has} title={t(TIPS.remove)} onClick={() => void controller().remove()}>
          {t("Remove")}
        </Button>
      </Row>
      {has && (
        <Stack gap={2}>
          <Blending bag={bag} set={write} done={commit} opacityTip={TIPS.opacity} />
          <Slider
            label={t("Size")}
            title={t(TIPS.size)}
            value={snap(place.scale, RANGES.scale.step)}
            min={RANGES.scale.min}
            max={RANGES.scale.max}
            step={RANGES.scale.step}
            defaultValue={DEFAULT_PLACE.scale}
            onChange={(v) => writePlace({ scale: clamp(snap(v, RANGES.scale.step), RANGES.scale) })}
            onCommit={() => commit("size", placementDetail("size"))}
          />
          <Slider
            label={t("Rotation")}
            title={t(TIPS.rotation)}
            value={snap(place.angle, RANGES.angle.step)}
            min={RANGES.angle.min}
            max={RANGES.angle.max}
            step={RANGES.angle.step}
            defaultValue={DEFAULT_PLACE.angle}
            onChange={(v) => writePlace({ angle: clamp(snap(v, RANGES.angle.step), RANGES.angle) })}
            onCommit={() => commit("rotate", placementDetail("rotate"))}
          />
        </Stack>
      )}
    </Stack>
  );
}

function MaskPanel({ scope }: { scope: ParamScope }) {
  const { Stack } = api.ui;
  return (
    <Stack gap={2}>
      <Blending bag={scope.getParams()} set={(patch) => scope.setParams(patch)} done={(what) => scope.commit(`${TITLE}: ${what}`)} opacityTip={TIPS.maskOpacity} />
    </Stack>
  );
}

export function CompositePanel() {
  const scope = api.develop.useParamScope();
  return scope.maskId === null ? <PhotoPanel /> : <MaskPanel scope={scope} />;
}
