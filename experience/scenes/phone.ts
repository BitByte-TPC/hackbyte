/** The contact page: an old desk phone. Each key is one way to reach the team. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CONTACT_KEYS, type ContactKey } from "@/content/site";
import { displayFont } from "../core/fonts";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createCanvas, createCanvasTexture, drawCentredLines } from "../kit/canvasText";
import { createKeycap } from "../kit/keycap";
import { materials } from "../kit/materials";
import { TAU, damp, mix } from "../kit/math";
import { addSun, createCamera, createStage, findRoot, hitTest } from "../kit/stage";
import type { Host } from "../types";

const DESK_COLOR = "#f2ff59";
const GREETING = "Say hi";
const RING_DELAY = 0.5;
const RING_SECONDS = 0.9;
const COLUMNS = 2;
const FACE_Y = 0.45;

const shell = new THREE.MeshPhysicalMaterial({
  color: "#f4f5f2",
  roughness: 0.34,
  clearcoat: 0.7,
  clearcoatRoughness: 0.18,
});

type Vector = [x: number, y: number, z: number];

function createBox(size: Vector, radius: number, material: THREE.Material, position: Vector) {
  const box = new THREE.Mesh(new RoundedBoxGeometry(...size, 6, radius), material);
  box.position.set(...position);
  box.castShadow = box.receiveShadow = true;
  return box;
}

function createHandset() {
  const handset = new THREE.Group();
  handset.add(
    createBox([0.84, 0.5, 4], 0.24, materials.gloss, [0, 0.42, 0]),
    createBox([1.3, 0.72, 1.24], 0.3, materials.gloss, [0, 0.1, -1.62]),
    createBox([1.3, 0.72, 1.24], 0.3, materials.gloss, [0, 0.1, 1.62]),
  );
  return handset;
}

/** The curly cord, from the end of the handset around to the back of the phone. */
function createCord() {
  const path = new THREE.CatmullRomCurve3(
    [
      [-2.1, 0.75, 2.2],
      [-2.5, 0.2, 3.1],
      [-3.9, -0.2, 2.9],
      [-4.5, -0.25, 1],
      [-3.9, -0.2, -0.8],
      [-2.9, 0, -1.4],
    ].map((point) => new THREE.Vector3(...point)),
  );
  const turns = 34;
  const steps = turns * 12;
  const frames = path.computeFrenetFrames(steps, false);
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * turns * TAU;
    return path
      .getPointAt(i / steps)
      .addScaledVector(frames.normals[i], Math.cos(angle) * 0.15)
      .addScaledVector(frames.binormals[i], Math.sin(angle) * 0.15);
  });
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, 0.048, 6),
    materials.gloss,
  );
  cord.castShadow = true;
  return cord;
}

/** A small green display that says what a key does. */
function createDisplay() {
  const context = createCanvas(620, 176);
  const texture = createCanvasTexture(context);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.86, 0.81),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  screen.rotation.x = -Math.PI / 2;
  const { width, height } = context.canvas;
  let shown = "";

  return {
    screen,
    say(text: string) {
      if (text === shown) {
        return;
      }
      shown = text;
      const line = text.toUpperCase();
      context.fillStyle = "#0a1f12";
      context.fillRect(0, 0, width, height);
      context.fillStyle = "#8dffb0";
      let scale = 11;
      const isTooWide = () => {
        context.font = displayFont(scale);
        return context.measureText(line).width > width - 50;
      };
      while (scale > 3 && isTooWide()) {
        scale--;
      }
      drawCentredLines(context, [line], { x: width / 2, y: height / 2, scale });
      texture.needsUpdate = true;
    },
  };
}

function createPhoneKey({ key, color, ink, ...contact }: ContactKey, index: number) {
  const { root, material } = createKeycap(key, { width: 1.5, color, ink, textScale: 2.2 });
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  root.position.set(0.42 + column * 1.6, FACE_Y - 0.12, -0.42 + row * 1.12);
  return { ...contact, root, material, rise: 0, press: 0 };
}

export function createPhone(host: Host) {
  const scene = createStage(DESK_COLOR, 0.8);
  const camera = createCamera(30, [0, 0, 13], [0, 0, 0]);
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ opacity: 0.24 }),
  );
  desk.position.z = -1.7;
  desk.receiveShadow = true;
  addSun(scene, { color: "#ffffff", intensity: 2.5, from: [-5, 8, 11], shadowArea: 9 });

  const phone = new THREE.Group();
  const handset = createHandset();
  const display = createDisplay();
  const keys = CONTACT_KEYS.map(createPhoneKey);
  const roots = keys.map(({ root }) => root);
  display.screen.position.set(1.22, FACE_Y + 0.125, -1.66);
  phone.add(
    createBox([6.4, 0.9, 4.9], 0.34, shell, [0, 0, 0]),
    createBox([3.2, 0.24, 1.15], 0.08, materials.plastic, [1.22, FACE_Y, -1.66]),
    createBox([1.5, 0.3, 4.3], 0.14, shell, [-2.1, FACE_Y + 0.02, 0]),
    display.screen,
    handset,
    createCord(),
    ...roots,
  );
  scene.add(desk, phone);

  let hovered = -1;
  let underPointer = -1;
  let sinceEnter = 0;

  const keyAt = (x: number, y: number) => {
    const root = findRoot(hitTest(x, y, camera, roots)[0]?.object, roots);
    return root ? roots.indexOf(root) : -1;
  };

  function updateHover() {
    const next = pointer.hasMoved ? keyAt(pointer.easedX, pointer.easedY) : -1;
    // Only when it changes, so a resting mouse does not fight the keyboard.
    if (next !== underPointer) {
      underPointer = hovered = next;
      if (next >= 0) {
        sound.play("tick");
      }
    }
  }

  /** It rings once when the page opens. */
  function ring(dt: number) {
    const before = sinceEnter;
    sinceEnter += dt;
    for (const moment of [RING_DELAY, RING_DELAY + RING_SECONDS / 2]) {
      if (before < moment && sinceEnter >= moment) {
        sound.play("ping");
      }
    }
    const progress = (sinceEnter - RING_DELAY) / RING_SECONDS;
    const isRinging = progress > 0 && progress < 1 && !motion.isReduced;
    const force = isRinging ? Math.abs(Math.sin(progress * TAU)) : 0;
    handset.position.set(-2.1, FACE_Y + 0.4 + force * 0.16, 0);
    handset.rotation.set(0, Math.sin(sinceEnter * 74) * 0.03 * force, 0);
  }

  return {
    scene,
    camera,

    /** For the keyboard: raises the key a focused link belongs to. */
    focus(index: number) {
      hovered = index;
    },

    enter() {
      hovered = underPointer = -1;
      sinceEnter = 0;
    },

    click(x: number, y: number) {
      const key = keys[keyAt(x, y)];
      if (key) {
        key.press = 1;
        sound.play("key");
        host.visit(key.href);
      }
    },

    isHot: () => hovered >= 0,

    update(_progress: number, _time: number, dt: number) {
      updateHover();
      ring(dt);
      display.say(keys[hovered]?.name ?? GREETING);
      keys.forEach((key, i) => {
        key.rise = damp(key.rise, i === hovered ? 1 : 0, 13, dt);
        key.press = Math.max(0, key.press - dt * 4);
        key.root.position.y = FACE_Y - 0.12 + key.rise * 0.16 - key.press * 0.34;
        key.material.emissiveIntensity = key.rise * 0.18;
      });
      const portrait = isPortrait();
      phone.scale.setScalar(portrait ? 0.44 : 0.76);
      phone.position.set(portrait ? 0.08 : 2.25, portrait ? 1.25 : -0.1, 0);
      phone.rotation.set(
        mix(0.92, 0.86, portrait ? 1 : 0) - pointer.swayY * 0.1,
        (portrait ? -0.08 : -0.2) + pointer.swayX * 0.14,
        0.06,
      );
    },
  };
}
