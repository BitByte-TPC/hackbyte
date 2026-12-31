/** The sponsor stickers: vinyl with a white rim, printed in the pixel font. */
import * as THREE from "three";
import type { Sponsor, StickerShape, StickerTone } from "@/content/sponsors";
import { displayFont } from "../core/fonts";
import { view } from "../core/viewport";
import { createCanvas, createCanvasTexture, drawCentredLines } from "./canvasText";
import { TAU } from "./math";
import { createCamera } from "./stage";

export const STICKER_TONES: Record<StickerTone, [background: string, text: string]> = {
  mint: ["#5eea85", "#0b0b10"],
  ink: ["#0b0b10", "#fcfcfc"],
  white: ["#fcfcfc", "#0b0b10"],
  red: ["#d83000", "#fcfcfc"],
  blue: ["#2732e5", "#fcfcfc"],
  violet: ["#8341f9", "#fcfcfc"],
  acid: ["#f2ff59", "#0b0b10"],
  peach: ["#fec3b5", "#0b0b10"],
};
const TEXT_SCALE = 8;
const LINE_GAP = 3.5;
/** The white rim around a sticker, in canvas pixels. */
const RIM = 15;
/** Room for the shape's own edge. */
const MARGIN = 18;

function splitName(name: string) {
  const words = name.toUpperCase().split(" ");
  return name.length > 11 && words.length > 1
    ? [words.slice(0, -1).join(" "), words[words.length - 1]]
    : [name.toUpperCase()];
}

function traceShape(
  context: CanvasRenderingContext2D,
  shape: StickerShape,
  halfWidth: number,
  halfHeight: number,
) {
  context.beginPath();
  if (shape === "pill") {
    context.roundRect(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2, halfHeight);
  } else if (shape === "round") {
    context.arc(0, 0, halfWidth, 0, TAU);
  } else if (shape === "burst") {
    const bulge = (value: number) => Math.sign(value) * Math.abs(value) ** 0.62;
    for (let i = 0; i <= 44; i++) {
      const angle = (i / 44) * TAU;
      const reach = i % 2 ? 0.9 : 1;
      context.lineTo(
        bulge(Math.cos(angle)) * halfWidth * reach,
        bulge(Math.sin(angle)) * halfHeight * reach,
      );
    }
  } else {
    traceNotched(context, halfWidth, halfHeight);
  }
  context.closePath();
}

/** A rectangle with one pixel missing in each corner. */
function traceNotched(context: CanvasRenderingContext2D, halfWidth: number, halfHeight: number) {
  const notch = 16;
  const corners: [signX: number, signY: number, alongX: boolean][] = [
    [-1, -1, false],
    [1, -1, true],
    [1, 1, false],
    [-1, 1, true],
  ];
  for (const [signX, signY, alongX] of corners) {
    const x = signX * halfWidth;
    const y = signY * halfHeight;
    const innerX = x - signX * notch;
    const innerY = y - signY * notch;
    const steps: [number, number][] = [
      [x, innerY],
      [innerX, innerY],
      [innerX, y],
    ];
    for (const [stepX, stepY] of alongX ? steps.reverse() : steps) {
      context.lineTo(stepX, stepY);
    }
  }
}

function drawSticker({ name, tone, shape }: Sponsor) {
  const [background, text] = STICKER_TONES[tone];
  const lines = splitName(name);
  const measure = createCanvas(1, 1);
  measure.font = displayFont(TEXT_SCALE);
  const textWidth = Math.max(...lines.map((line) => measure.measureText(line).width));
  const textHeight = (lines.length * (10 + LINE_GAP) - LINE_GAP) * TEXT_SCALE;

  let width = textWidth + (shape === "burst" ? 300 : 164);
  let height = textHeight + (shape === "burst" ? 280 : 144);
  if (shape === "round") {
    width = height = Math.hypot(textWidth, textHeight) + 128;
  }
  const context = createCanvas(width, height);
  context.translate(width / 2, height / 2);
  traceShape(context, shape, width / 2 - MARGIN, height / 2 - MARGIN);
  context.fillStyle = "#ffffff";
  context.fill();
  traceShape(context, shape, width / 2 - MARGIN - RIM, height / 2 - MARGIN - RIM);
  context.fillStyle = background;
  context.fill();
  if (tone === "white") {
    context.strokeStyle = "#0b0b10";
    context.lineWidth = 5;
    context.stroke();
  }
  context.fillStyle = text;
  drawCentredLines(context, lines, { x: 0, y: 0, scale: TEXT_SCALE, lineGap: LINE_GAP });
  return context;
}

const FOV = 30;
const CAMERA_Z = 13;

/** The laptop and the page of a sponsor share this view, so a sticker can fly from one to the other. */
export const createStickerCamera = () => createCamera(FOV, [0, 0, CAMERA_Z], [0, 0, 0]);

export type Sticker = ReturnType<typeof createSticker>;

// The print is identical on the lid and the sponsor page. Only the mesh and
// peel uniforms animate independently.
const prints = new Map<string, THREE.CanvasTexture>();

export function createSticker(sponsor: Sponsor) {
  let map = prints.get(sponsor.slug);
  if (!map) {
    map = createCanvasTexture(drawSticker(sponsor));
    prints.set(sponsor.slug, map);
  }
  const { width, height } = map.image;
  const scale = (sponsor.size * 0.63) / Math.sqrt(width * height);
  const size = new THREE.Vector2(width * scale, height * scale);

  const peel = { value: 0 };
  const material = new THREE.MeshPhysicalMaterial({
    map,
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.34,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });
  // The top right corner curls up by `peel`. Above 1 the curl reaches the other side.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { peel, stickerSize: { value: size } });
    shader.vertexShader = /* glsl */ `
      uniform float peel;
      uniform vec2 stickerSize;
      ${shader.vertexShader}
    `.replace(
      "#include <begin_vertex>",
      /* glsl */ `
      vec3 transformed = position;
      float diagonal = position.x / stickerSize.x + position.y / stickerSize.y;
      float curl = max(0.0, diagonal - mix(1.05, -0.15, peel));
      transformed.z += curl * curl * 1.1 * peel * min(stickerSize.x, 1.6);
      transformed.xy -= curl * curl * vec2(0.16, 0.12) * peel;
    `,
    );
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y, 18, 10), material);
  mesh.castShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: 0.4,
  });
  return { sponsor, mesh, peel, size };
}

const HELD_Z = 5;
/** Half the height of the view, per unit of distance from the camera. */
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/** Large in the middle of the view. A sticker is here at the moment the laptop becomes its page. */
export function getHeldPose({ size }: Sticker) {
  const viewHeight = 2 * HALF_VIEW * (CAMERA_Z - HELD_Z);
  const scale = Math.min((0.66 * viewHeight * view.aspect) / size.x, (0.5 * viewHeight) / size.y);
  return { position: new THREE.Vector3(0, 0, HELD_Z), scale };
}
