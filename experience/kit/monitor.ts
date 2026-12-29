import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createLoft, roundedRectangle, type Level, type Point } from "./loft";
import { materials } from "./materials";

const toVectors = (points: Point[]) => points.map(([x, y]) => new THREE.Vector2(x, y));

function createFrame() {
  const shape = new THREE.Shape(toVectors(roundedRectangle(1.36, 1.12, 0.2, 8)));
  const opening = roundedRectangle(1.06, 0.8, 0.16, 8)
    .reverse()
    .map(([x, y]): Point => [x, y + 0.1]);
  shape.holes.push(new THREE.Path(toVectors(opening)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelSize: 0.045,
    bevelThickness: 0.05,
    bevelSegments: 5,
    curveSegments: 6,
  });
}

/** The glass bulges towards the viewer. */
function createScreen() {
  const geometry = new THREE.PlaneGeometry(2.2, 1.68, 28, 22);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / 1.1;
    const y = position.getY(i) / 0.84;
    position.setZ(i, 0.12 * (1 - (x * x + y * y) * 0.5));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createBack() {
  const level = (
    z: number,
    halfWidth: number,
    halfHeight: number,
    radius: number,
    offsetY = 0,
  ): Level => ({ z, halfWidth, halfHeight, radius, offsetY });
  return createLoft([
    level(0, 1.34, 1.1, 0.2),
    level(0.35, 1.32, 1.08, 0.22),
    level(0.7, 1.2, 0.98, 0.24, -0.02),
    level(1.35, 0.86, 0.72, 0.2, -0.08),
    level(1.7, 0.78, 0.64, 0.18, -0.1),
    level(1.76, 0.72, 0.58, 0.16, -0.1),
  ]).rotateY(Math.PI);
}

function createParts() {
  return {
    frame: createFrame(),
    screen: createScreen(),
    back: createBack(),
    knob: new THREE.CylinderGeometry(0.06, 0.065, 0.08, 24).rotateX(Math.PI / 2),
    button: new RoundedBoxGeometry(0.26, 0.1, 0.09, 4, 0.03),
    foot: new RoundedBoxGeometry(1.7, 0.14, 1.1, 4, 0.05),
    vent: new RoundedBoxGeometry(0.03, 0.14, 0.04, 2, 0.012),
  };
}

let parts: ReturnType<typeof createParts> | null = null;

export function createMonitor(
  screenMaterial: THREE.Material,
  bodyMaterial: THREE.Material = materials.plastic,
) {
  parts ??= createParts();
  const root = new THREE.Group();
  const add = <M extends THREE.Material>(
    geometry: THREE.BufferGeometry,
    material: M,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  add(parts.frame, bodyMaterial, 0, 0, 0);
  add(parts.back, bodyMaterial, 0, 0, 0.02);
  add(parts.screen, materials.gloss, 0, 0.1, -0.02).scale.set(1.03, 1.03, 0.5);
  const screen = add(parts.screen, screenMaterial, 0, 0.1, 0.1);
  screen.castShadow = false;
  add(parts.foot, bodyMaterial, 0, -1.22, -0.55);
  add(parts.knob, materials.gloss, -1.02, -0.92, 0.35);
  add(parts.knob, materials.gloss, -0.82, -0.92, 0.35);
  for (let i = 0; i < 9; i++) {
    add(parts.vent, materials.gloss, -0.36 + i * 0.06, -0.92, 0.33);
  }
  const powerButton = add(parts.button, materials.red.clone(), 0.98, -0.92, 0.34);
  return { root, screen, powerButton };
}
