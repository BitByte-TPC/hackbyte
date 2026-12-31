/** Enamel pins and the ghost badge, extruded from the brand kit's own outlines. */
import * as THREE from "three";
import { loadTexture } from "./assets";
import { COLORS, createEnamel, materials } from "./materials";
import outlines from "./outlines.json";
import previews from "./previews.json";

type Ring = number[][];
/** An outer ring followed by its holes. */
type Outline = Ring[];

export type PinName =
  | "36H-timer"
  | "ai-pilot"
  | "coffee-mug"
  | "coin"
  | "cybersecurity-padlock"
  | "fintech-rupee-coin"
  | "gaming-controller"
  | "hardware-chip"
  | "healthtech-heart"
  | "open-innovation-bulb"
  | "rubber-duck"
  | "sudo-keycap"
  | "terminal-ghost"
  | "web3-chain-coin"
  | "winner-trophy";

const PIN_DEPTH = 0.2;
const inkEnamel = createEnamel(COLORS.ink);

function toShape([outer, ...holes]: Outline) {
  const toVectors = (ring: Ring) => ring.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(toVectors(outer));
  shape.holes.push(...holes.map((hole) => new THREE.Path(toVectors(hole))));
  return shape;
}

interface SlabOptions {
  /** Where the back of the slab sits. */
  back: number;
  depth: number;
  bevel: number;
  bevelSegments?: number;
}

function createSlab(
  shapes: Outline[],
  material: THREE.Material,
  { back, depth, bevel, bevelSegments = 3 }: SlabOptions,
) {
  const geometry = new THREE.ExtrudeGeometry(shapes.map(toShape), {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments,
    curveSegments: 4,
  });
  geometry.translate(0, 0, back + bevel);
  const slab = new THREE.Mesh(geometry, material);
  slab.castShadow = slab.receiveShadow = true;
  return slab;
}

function buildPin(name: PinName) {
  const { aspect, outline, print } = outlines.pins[name];
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(aspect > 1 ? 2 : 2 * aspect, aspect > 1 ? 2 / aspect : 2),
    new THREE.MeshPhysicalMaterial({
      map: loadTexture(`/pins/${name}.webp`, previews[name]),
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    }),
  );
  face.position.z = 0.016;
  const reverse = face.clone();
  reverse.rotation.y = Math.PI;
  reverse.position.z = -PIN_DEPTH - 0.006;

  const pin = new THREE.Group();
  pin.add(
    createSlab(outline, materials.chrome, { back: -PIN_DEPTH, depth: PIN_DEPTH, bevel: 0.02 }),
    createSlab(print, inkEnamel, { back: -0.004, depth: 0.014, bevel: 0.004 }),
    face,
    reverse,
  );
  return pin;
}

const pins = new Map<PinName, THREE.Group>();

/** Extrude the two outlines and start the print download before the cabinet needs it. */
export function preparePin(name: PinName) {
  let pin = pins.get(name);
  if (!pin) {
    pin = buildPin(name);
    pins.set(name, pin);
  }
  return pin;
}

export function createPin(name: PinName) {
  return preparePin(name).clone();
}

export function createGhostBadge() {
  const { chrome, green, face, white } = outlines.ghost;
  const badge = new THREE.Group();
  badge.add(
    createSlab(chrome, materials.chrome, { back: -0.3, depth: 0.3, bevel: 0.02 }),
    createSlab(green, createEnamel(COLORS.mint), { back: -0.012, depth: 0.034, bevel: 0.008 }),
    createSlab(face, inkEnamel, { back: 0.008, depth: 0.034, bevel: 0.006 }),
    createSlab(white, createEnamel(COLORS.white), {
      back: 0.03,
      depth: 0.06,
      bevel: 0.018,
      bevelSegments: 4,
    }),
  );
  return badge;
}
