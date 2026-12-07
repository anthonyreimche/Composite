// Composite, a Safelight extension (GPL-3.0-or-later).
// The panel's own state, never stored with the photo: how many panels show
// (the handles leave the photo with the last), and a tick the controller
// bumps when what it knows of a source changes. The running controller is
// held here for the panel, the handles and the menu item.

import type { CompositeController } from "./controller";
import { api } from "./rt";
import type { AppStore } from "./safelight";

export interface CompositeUi {
  panels: number;
  tick: number;
  panelShown(shown: boolean): void;
  bump(): void;
}

let instance: AppStore<CompositeUi> | null = null;
let running: CompositeController | null = null;

export function initStore(c: CompositeController): void {
  running = c;
  instance = api.stores.create<CompositeUi>()((set) => ({
    panels: 0,
    tick: 0,
    panelShown: (shown) => set((s) => ({ panels: Math.max(0, s.panels + (shown ? 1 : -1)) })),
    bump: () => set((s) => ({ tick: s.tick + 1 })),
  }));
}

export function resetStore(): void {
  running = null;
  instance = null;
}

export function store(): AppStore<CompositeUi> {
  if (!instance) throw new Error("Composite's store is used before activate()");
  return instance;
}

export function controller(): CompositeController {
  if (!running) throw new Error("Composite is used before activate()");
  return running;
}
