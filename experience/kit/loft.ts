/** Solids made of stacked rounded rectangles: keycaps, the back of a monitor. */
import * as THREE from "three";

export type Point = [x: number, y: number];

const CORNERS: [signX: number, signY: number, quarter: number][] = [
  [1, 1, 0],
  [-1, 1, 1],
  [-1, -1, 2],
  [1, -1, 3],
];

export function roundedRectangle(
  halfWidth: number,
  halfHeight: number,
  radius: number,
  cornerSteps = 6,
): Point[] {
  const r = Math.min(radius, halfWidth, halfHeight);
  return CORNERS.flatMap(([signX, signY, quarter]) =>
    Array.from({ length: cornerSteps + 1 }, (_, i): Point => {
      const angle = ((quarter + i / cornerSteps) * Math.PI) / 2;
      return [
        signX * (halfWidth - r) + Math.cos(angle) * r,
        signY * (halfHeight - r) + Math.sin(angle) * r,
      ];
    }),
  );
}

export interface Level {
  z: number;
  halfWidth: number;
  halfHeight: number;
  radius: number;
  offsetY?: number;
}

const DISH_RINGS = 7;

/** Joins the levels from back to front and closes the last one. `dish` hollows out that face. */
export function createLoft(
  levels: Level[],
  dish = 0,
  { cornerSteps = 6, dishRings = DISH_RINGS } = {},
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringSize = roundedRectangle(1, 1, 0.1, cornerSteps).length;

  const joinRings = (from: number, to: number) => {
    for (let i = 0; i < ringSize; i++) {
      const next = (i + 1) % ringSize;
      indices.push(from + i, from + next, to + next, from + i, to + next, to + i);
    }
  };

  levels.forEach(({ z, halfWidth, halfHeight, radius, offsetY = 0 }, i) => {
    for (const [x, y] of roundedRectangle(halfWidth, halfHeight, radius, cornerSteps)) {
      positions.push(x, y + offsetY, z);
      uvs.push(0.5 + x / 2, 0.5 + y / 2);
    }
    if (i > 0) {
      joinRings((i - 1) * ringSize, i * ringSize);
    }
  });

  const top = levels[levels.length - 1];
  let previous = (levels.length - 1) * ringSize;
  for (let ring = 1; ring < dishRings; ring++) {
    const scale = 1 - ring / dishRings;
    const start = positions.length / 3;
    const points = roundedRectangle(
      top.halfWidth * scale,
      top.halfHeight * scale,
      top.radius * scale,
      cornerSteps,
    );
    for (const [x, y] of points) {
      positions.push(x, y + (top.offsetY ?? 0), top.z - dish * (1 - scale * scale));
      uvs.push(0.5 + x / (2 * top.halfWidth), 0.5 + y / (2 * top.halfHeight));
    }
    joinRings(previous, start);
    previous = start;
  }
  const centre = positions.length / 3;
  positions.push(0, top.offsetY ?? 0, top.z - dish);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < ringSize; i++) {
    indices.push(previous + i, previous + ((i + 1) % ringSize), centre);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
