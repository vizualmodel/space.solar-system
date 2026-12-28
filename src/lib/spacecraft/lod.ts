export type CraftId = 'jwst' | 'roman' | 'hubble' | 'iss';
export type MeshLevel = 0 | 1 | 2;
export type Level = MeshLevel | 'marker';
export type Vec3m = [number, number, number];
export const METRES_PER_AU = 149597870700;
export const LOD_BOUNDARIES = [500, 150, 10] as const;
const rank = (level: Level) => level === 'marker' ? 3 : level;
export function selectLevel(pixels: number, previous?: Level): Level {
  if (Number.isNaN(pixels) || pixels <= 0) return 'marker';
  let index = previous === undefined ? 3 : rank(previous);
  if (previous === undefined) {
    index = LOD_BOUNDARIES.findIndex(boundary => pixels >= boundary);
    if (index < 0) index = 3;
  } else {
    while (index > 0 && pixels > LOD_BOUNDARIES[index - 1] * 1.1) index--;
    while (index < 3 && pixels < LOD_BOUNDARIES[index] * .9) index++;
  }
  return index === 3 ? 'marker' : index as MeshLevel;
}
/** All lengths in metres, all viewport dimensions in CSS pixels. */
export function projectedDiameter(input: {
  radius: number; depth: number; height: number; distance: number; near: number;
  fovDegrees?: number; visibleWorldHeight?: number;
}): number {
  const { radius, depth, height, distance, near } = input;
  if (![radius, depth, height, distance, near].every(Number.isFinite) || radius <= 0 || height <= 0 || depth < -radius) return 0;
  if (distance <= radius || depth <= near + radius) return Infinity;
  if (input.visibleWorldHeight !== undefined) return input.visibleWorldHeight > 0 ? 2 * radius * height / input.visibleWorldHeight : 0;
  const fov = input.fovDegrees ?? 45;
  return fov > 0 && fov < 180 ? height * radius / (depth * Math.tan(fov * Math.PI / 360)) : 0;
}
/** Subtraction happens in JS double precision BEFORE the AU -> metre conversion. */
export function relativeMetres(positionAu: Vec3m, originAu: Vec3m): Vec3m {
  return positionAu.map((v, i) => (v - originAu[i]) * METRES_PER_AU) as Vec3m;
}
