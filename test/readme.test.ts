import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const howTo = readFileSync(resolve(__dirname, "../README.md"), "utf8").split("## How to use it")[1]?.split("## Things to know")[0] ?? "";

describe("the README's How to use it", () => {
  it("names every control the panel shows", () => {
    for (const control of ["Composite onto the open photo", "This photo", "Place", "Done", "Remove", "Blend mode", "Opacity", "Size", "Rotation"]) {
      expect(howTo, control).toContain(`**${control}**`);
    }
  });
});
