import * as THREE from "three";
import { createCanvas, createCanvasTexture, drawCentredLines } from "./canvasText";
import { createLoft } from "./loft";
import { COLORS } from "./materials";

/** Canvas pixels per key unit on the printed face. */
const PRINT_SIZE = 256;
const FACE_INSET = 0.13;

const geometries = new Map<number, THREE.BufferGeometry>();

/** `width` is in key units, so ENTER is 2. */
function getKeycapGeometry(width: number) {
  const cached = geometries.get(width);
  if (cached) {
    return cached;
  }
  const w = width / 2 - 0.03;
  const h = 0.47;
  const level = (inset: number, radius: number, z: number) => ({
    halfWidth: w - inset,
    halfHeight: h - inset,
    radius,
    z,
  });
  const geometry = createLoft(
    [
      level(0, 0.07, 0),
      level(0, 0.07, 0.04),
      level(0.05, 0.09, 0.26),
      level(FACE_INSET - 0.02, 0.12, 0.53),
      level(FACE_INSET, 0.12, 0.57),
      level(FACE_INSET + 0.025, 0.11, 0.59),
    ],
    0.035,
  );
  geometry.rotateX(-Math.PI / 2);
  geometries.set(width, geometry);
  return geometry;
}

function createPrint(text: string, width: number, ink: string, scale: number) {
  const context = createCanvas(PRINT_SIZE * width, PRINT_SIZE);
  context.fillStyle = ink;
  drawCentredLines(context, [text], {
    x: context.canvas.width / 2,
    y: context.canvas.height / 2,
    scale: scale * 4,
  });
  const print = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 2 * (FACE_INSET + 0.06), 1 - 2 * (FACE_INSET + 0.06)),
    new THREE.MeshPhysicalMaterial({
      map: createCanvasTexture(context),
      transparent: true,
      roughness: 0.5,
      depthWrite: false,
    }),
  );
  print.rotation.x = -Math.PI / 2;
  print.position.y = 0.592;
  print.renderOrder = 2;
  return print;
}

interface KeycapOptions {
  width?: number;
  color?: string;
  ink?: string;
  textScale?: number;
  glow?: number;
}

export function createKeycap(
  text: string,
  { width = 1, color = COLORS.white, ink = COLORS.ink, textScale = 2, glow = 0 }: KeycapOptions,
) {
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    emissive: color,
    emissiveIntensity: glow,
  });
  const cap = new THREE.Mesh(getKeycapGeometry(width), material);
  cap.castShadow = cap.receiveShadow = true;
  const root = new THREE.Group();
  root.add(cap, createPrint(text, width, ink, textScale));
  return { root, material };
}
