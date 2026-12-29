/** Sponsors, the way hackers actually see them: stickers on a laptop. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SPONSORS, type Sponsor, type StickerShape, type StickerTone } from "@/content/site";
import { displayFont } from "../core/fonts";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createGhostBadge } from "../kit/badges";
import { createCanvas, createCanvasTexture, drawCentredLines } from "../kit/canvasText";
import { TAU, clamp, damp, easeOutBack } from "../kit/math";
import { addSun, createCamera, createStage, hitTest } from "../kit/stage";
import type { Anchor } from "../types";

const TONES: Record<StickerTone, [background: string, text: string]> = {
  mint: ["#5eea85", "#0b0b10"],
  ink: ["#0b0b10", "#fcfcfc"],
  white: ["#fcfcfc", "#0b0b10"],
  red: ["#d83000", "#fcfcfc"],
  blue: ["#2732e5", "#fcfcfc"],
  violet: ["#8341f9", "#fcfcfc"],
  acid: ["#f2ff59", "#0b0b10"],
  peach: ["#fec3b5", "#0b0b10"],
};
/** Everything is stuck on after this many seconds: one sticker on every sixteenth note of the music. */
const STICK_SECONDS = 2.72;
/** How far into its flight a sticker touches the lid. */
const TOUCHDOWN = 0.87;
const TEXT_SCALE = 8;
const LINE_GAP = 3.5;
/** The white rim around a sticker, in canvas pixels. */
const RIM = 15;
/** Room for the shape's own edge. */
const MARGIN = 18;
const LID_COLOR = "#e6e9ec";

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
  const [background, text] = TONES[tone];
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

function createSticker(sponsor: Sponsor, index: number) {
  const drawing = drawSticker(sponsor);
  const map = createCanvasTexture(drawing);
  const { width, height } = drawing.canvas;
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
  // The top right corner curls up while the pointer is on the sticker.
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
  const [x, y, angle] = sponsor.at;
  const layer = 0.13 + index * 0.004;
  mesh.position.set(x, y, layer);
  mesh.rotation.z = angle;
  mesh.visible = false;
  return { sponsor, mesh, peel, layer, stuck: 0 };
}

export function createLid() {
  const scene = createStage(LID_COLOR, 0.75);
  const camera = createCamera(30, [0, 0, 13], [0, 0, 0]);
  const laptop = new THREE.Group();
  scene.add(laptop);

  const lid = new THREE.Mesh(
    new RoundedBoxGeometry(8.7, 5.9, 0.24, 8, 0.2),
    new THREE.MeshPhysicalMaterial({
      color: "#24262d",
      metalness: 0.75,
      roughness: 0.42,
      clearcoat: 0.15,
    }),
  );
  lid.receiveShadow = lid.castShadow = true;
  const base = new THREE.Mesh(
    new RoundedBoxGeometry(8.7, 5.9, 0.3, 6, 0.2),
    new THREE.MeshPhysicalMaterial({ color: "#15161a", metalness: 0.7, roughness: 0.45 }),
  );
  base.position.set(0, -0.04, -0.32);
  base.castShadow = true;
  laptop.add(lid, base);

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: LID_COLOR, roughness: 1 }),
  );
  table.position.z = -1.1;
  table.receiveShadow = true;
  scene.add(table);
  addSun(scene, { color: "#ffffff", intensity: 2.6, from: [-5, 7, 11], shadowArea: 9 });

  const stickers = SPONSORS.map(createSticker);
  laptop.add(...stickers.map(({ mesh }) => mesh));

  const badge = createGhostBadge();
  badge.scale.setScalar(0.62);
  badge.position.set(0.15, -0.45, 0.22);
  const feet = new THREE.Object3D();
  feet.position.y = -1;
  badge.add(feet);
  laptop.add(badge);
  const anchor: Anchor = { object: feet, height: 2, standing: true, hide: badge };

  let elapsed = 0;
  let bump = 0;
  let hovered: (typeof stickers)[number] | null = null;

  function updateHover() {
    const visible = stickers.filter(({ mesh }) => mesh.visible);
    const hits = hitTest(
      pointer.easedX,
      pointer.easedY,
      camera,
      visible.map(({ mesh }) => mesh),
    ).map(({ object }) => object);
    // Stickers overlap, so the one stuck on last wins.
    const next = visible.findLast(({ mesh }) => hits.includes(mesh)) ?? null;
    if (next !== hovered) {
      hovered = next;
      hud.toast(next?.sponsor.name ?? null);
      // While they are still landing, the one on top changes without anyone touching it.
      if (next && elapsed > STICK_SECONDS) {
        sound.play("peel", { pan: next.mesh.position.x * 0.2 });
      }
    }
  }

  function updateSticker(sticker: (typeof stickers)[number], index: number, dt: number) {
    const { mesh, peel, layer } = sticker;
    if (elapsed / STICK_SECONDS < 0.02 + index * 0.046) {
      mesh.visible = false;
      sticker.stuck = 0;
      return;
    }
    mesh.visible = true;
    const before = sticker.stuck;
    sticker.stuck = clamp(before + dt / 0.34);
    if (before < TOUCHDOWN && sticker.stuck >= TOUCHDOWN) {
      bump = 1;
      // Each one lands a little higher than the last, so a full lid sounds like a run and not a volley.
      const pitch = 0.88 + (index / stickers.length) * 0.5;
      sound.play("slap", { pitch, pan: mesh.position.x * 0.2 });
    }
    peel.value = damp(peel.value, sticker === hovered ? 1 : 0, 9, dt);
    mesh.scale.setScalar(2.6 - 1.6 * easeOutBack(sticker.stuck));
    mesh.position.z = layer + (1 - Math.min(1, sticker.stuck / TOUCHDOWN)) * 3 + peel.value * 0.05;
    mesh.material.opacity = Math.min(1, sticker.stuck * 4);
  }

  return {
    scene,
    camera,
    arrival: anchor,
    departure: anchor,

    enter() {
      elapsed = 0;
    },

    isHot: () => hovered !== null,

    update(_progress: number, _time: number, dt: number, presence: number) {
      // Nothing sticks until most of the laptop is on screen.
      if (presence > 0.5) {
        elapsed += dt;
      }
      const portrait = isPortrait();
      bump = Math.max(0, bump - dt * 7);
      laptop.scale.setScalar(portrait ? 0.4 : 0.74);
      laptop.position.set(portrait ? 0 : 2.05, portrait ? 0.9 : 0, -bump * 0.12);
      laptop.rotation.set(
        -0.32 - pointer.easedY * 0.1,
        0.16 + pointer.easedX * 0.16,
        portrait ? 0.12 : -0.1,
      );
      badge.rotation.set(pointer.easedY * -0.25, pointer.easedX * 0.4, 0);
      updateHover();
      stickers.forEach((sticker, i) => updateSticker(sticker, i, dt));
    },
  };
}
