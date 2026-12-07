// Photo geometries as api.develop.geometry hands them out: a crop region of
// the transformed image, and the matrices between it and the source, on image
// coordinates (0 to 1 from the top left), for an image `aspect` wide and 1 high.

import type { CropRect, PhotoGeometry } from "../../src/safelight";

export const WHOLE: CropRect = { x: 0, y: 0, width: 1, height: 1 };

type Mat3 = number[];

const mul = (a: Mat3, b: Mat3): Mat3 =>
  Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    return a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  });

/** A turn by `deg` (clockwise on screen) about the image's centre, in square space. */
function turn(deg: number, aspect: number): Mat3 {
  const a = (deg * Math.PI) / 180;
  const toSquare = [aspect, 0, -0.5 * aspect, 0, 1, -0.5, 0, 0, 1];
  const fromSquare = [1 / aspect, 0, 0.5, 0, 1, 0.5, 0, 0, 1];
  const rot = [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  return mul(fromSquare, mul(rot, toSquare));
}

/** `region` cropped from the image turned `deg` clockwise about its centre. */
export function geometry(region: CropRect = WHOLE, deg = 0, aspect = 1.5): PhotoGeometry {
  return { region, inverse: turn(-deg, aspect), forward: turn(deg, aspect) };
}
