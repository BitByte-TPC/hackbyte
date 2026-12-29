import * as THREE from "three";
import { COLORS, createEnamel, materials } from "../kit/materials";
import { TAU, pickRandom } from "../kit/math";

const HAT_COLORS = [
  COLORS.red,
  COLORS.ink,
  COLORS.mint,
  "#2732e5",
  "#f2ff59",
  "#8341f9",
  "#fec3b5",
];

type Position = [x: number, y: number, z: number];

const createPart = (
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: Position = [0, 0, 0],
) => {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(...position);
  part.castShadow = true;
  return part;
};

const group = (...parts: THREE.Object3D[]) => new THREE.Group().add(...parts);
const createWool = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const createDome = () => new THREE.SphereGeometry(0.36, 32, 16, 0, TAU, 0, Math.PI / 2);

function createCap(color: string) {
  const enamel = createEnamel(color);
  const peak = createPart(
    new THREE.CylinderGeometry(0.34, 0.34, 0.035, 32, 1, false, -Math.PI / 2, Math.PI),
    enamel,
    [0, 0.02, 0.2],
  );
  peak.scale.z = 1.1;
  const button = createPart(new THREE.SphereGeometry(0.045, 12, 8), enamel, [0, 0.37, 0]);
  return group(createPart(createDome(), enamel), peak, button);
}

function createBeanie(color: string) {
  const wool = createWool(color);
  const dome = createPart(createDome(), wool);
  dome.scale.set(1.04, 1.15, 1.04);
  const brim = createPart(new THREE.TorusGeometry(0.355, 0.065, 14, 40).rotateX(Math.PI / 2), wool);
  const bobble = createPart(
    new THREE.IcosahedronGeometry(0.12, 2),
    createWool(COLORS.white),
    [0, 0.47, 0],
  );
  return group(dome, brim, bobble);
}

function createHeadphones(color: string) {
  const enamel = createEnamel(color);
  const band = createPart(
    new THREE.TorusGeometry(0.56, 0.045, 14, 40, Math.PI),
    materials.gloss,
    [0, -0.32, 0],
  );
  const cups = [-0.57, 0.57].map((x) =>
    createPart(new THREE.CylinderGeometry(0.17, 0.17, 0.13, 28).rotateZ(Math.PI / 2), enamel, [
      x,
      -0.36,
      0,
    ]),
  );
  return group(band, ...cups);
}

function createPartyHat(color: string) {
  return group(
    createPart(new THREE.ConeGeometry(0.24, 0.56, 32), createEnamel(color), [0, 0.24, 0]),
    createPart(new THREE.IcosahedronGeometry(0.08, 1), createEnamel(COLORS.white), [0, 0.54, 0]),
  );
}

function createCrown() {
  const gold = new THREE.MeshStandardMaterial({
    color: "#ffc21a",
    metalness: 1,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const band = createPart(
    new THREE.CylinderGeometry(0.3, 0.28, 0.16, 32, 1, true),
    gold,
    [0, 0.1, 0],
  );
  const spikes = Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * TAU;
    return createPart(new THREE.ConeGeometry(0.09, 0.2, 12), gold, [
      Math.cos(angle) * 0.29,
      0.26,
      Math.sin(angle) * 0.29,
    ]);
  });
  return group(band, ...spikes);
}

function createGlasses(color: string) {
  const enamel = createEnamel(color);
  const rims = [-0.2, 0.2].map((x) =>
    createPart(new THREE.TorusGeometry(0.155, 0.032, 10, 32), enamel, [x, -0.62, 0.53]),
  );
  const bridge = createPart(
    new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8).rotateZ(Math.PI / 2),
    enamel,
    [0, -0.62, 0.55],
  );
  return group(...rims, bridge);
}

const HATS = [
  createCap,
  createBeanie,
  createHeadphones,
  createPartyHat,
  createCrown,
  createGlasses,
  () => null,
];

/** The same index always gives the same kind of hat. One in seven people gets none. */
export const createHat = (index: number) => HATS[index % HATS.length](pickRandom(HAT_COLORS));
