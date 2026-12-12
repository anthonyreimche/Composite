// Composite, a Safelight extension (GPL-3.0-or-later).
// How the panel and the handles change the open photo: a live write, and one
// commit per gesture, one undo step.

import { Refusal, TITLE } from "./controller";
import { PARAM, readPlace, type Place } from "./params";
import { api } from "./rt";
import { controller } from "./store";

const develop = () => api.stores.useDevelopStore.getState();

export function openPlace(): Place {
  return readPlace(develop().paramBag);
}

export function writePlace(patch: Partial<Place>): void {
  develop().setDynParams({ [PARAM.place]: { ...openPlace(), ...patch } });
}

export function write(patch: Record<string, unknown>): void {
  develop().setDynParams(patch);
}

export function commit(what: string, detail?: string): void {
  void develop().commitEdit(`${TITLE}: ${what}`, { detail });
}

/** What a placement gesture set, as the panel shows it: its centre by a move, the size, the rotation. */
export function placementDetail(what: string): string | undefined {
  const place = openPlace();
  if (what === "move") return `Centre ${Math.round(place.x * 100)}%, ${Math.round(place.y * 100)}%`;
  if (what === "size") return `Size ${place.scale}`;
  if (what === "rotate") return `Rotation ${place.angle}`;
  return undefined;
}

/** A refusal in the app's language, its photos listed the language's way. */
function say(refusal: Refusal): string {
  const { key, values, through } = refusal;
  if (through.length === 0) return api.i18n.t(key, values);
  const photos = new Intl.ListFormat(api.i18n.language(), { type: "conjunction" }).format(through);
  return api.i18n.t(key, { ...values, photos });
}

/** Lays photo `id` over the open photo, or says why it can't be. */
export async function chooseSource(id: string): Promise<void> {
  await controller()
    .choose(id)
    .catch((e: unknown) => {
      api.ui.notify({ message: e instanceof Refusal ? say(e) : e instanceof Error ? e.message : String(e), tone: "warning" });
    });
}
