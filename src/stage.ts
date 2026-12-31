// Composite, a Safelight extension (GPL-3.0-or-later).
// The processing stage. The overlay is blended with core's blend modes, as
// Paint Layers blends paint, on display-encoded colour in the effects phase, after the tone tools and
// Sharpening, so a blend mode reads as it does in any layered editor. It
// declares a perceptual space so it adds no clip of its own: a display stage
// without one has `c` clipped to [0, 1] for it and everything after it. Mask
// copies run with the mask's opacity and mode, and share the overlay and the
// photo's placement, which live in textures.

import { HELPERS, inlineGlsl } from "./glsl";
import { MODE_COUNT, NAME_KEY, OVERLAY_TEXTURE, PLACE_KEY, PLACE_TEXTURE, RANGES, STAGE_ID } from "./params";
import type { ProcessingStageContribution } from "./safelight";

/** `modeLabels` names the blend modes, as core's list (api.develop.blendModes) gives them.
 *  `places`: whether Safelight tells a stage where a pixel past the photo's edge
 *  lies (slPlaceUv, 3.3.1). A stage naming it doesn't build on one that doesn't. */
export function compositeStage(modeLabels: readonly string[], places: boolean): ProcessingStageContribution {
  return {
    id: STAGE_ID,
    name: "Composite",
    phase: "effects",
    space: { encoding: "perceptual" },
    glsl: inlineGlsl(places ? "slPlaceUv" : "srcUv"),
    helpers: HELPERS,
    uniforms: [
      {
        key: "opacity",
        glslType: "float",
        default: 0,
        range: { min: RANGES.opacity.min, max: RANGES.opacity.max, step: RANGES.opacity.step },
        label: "Composite opacity",
      },
      {
        key: "mode",
        glslType: "int",
        default: 0,
        range: { min: 0, max: MODE_COUNT - 1, step: 1 },
        label: "Composite blend mode",
        display: { options: [...modeLabels] },
      },
    ],
    textures: [
      { key: OVERLAY_TEXTURE, kind: "dynamic" },
      { key: PLACE_TEXTURE, kind: "dynamic", perPhoto: true, format: "rgba16f" },
    ],
    mask: { maskable: true },
    dormantWhen: { opacity: 0 },
    presetScope: "per-image",
    dataKeys: [OVERLAY_TEXTURE, PLACE_KEY, NAME_KEY],
  };
}
