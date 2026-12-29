/** The questions are a spirit board. Ask, and he spells out the answer. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { QUESTIONS, type Question } from "@/content/site";
import { displayFont } from "../core/fonts";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createCanvas, createCanvasTexture } from "../kit/canvasText";
import { createGhost } from "../kit/ghost";
import { COLORS, createEnamel, materials } from "../kit/materials";
import { TAU, clamp, damp } from "../kit/math";
import { addPointLight, addSun, createCamera, createFloor, createStage } from "../kit/stage";
import type { Anchor } from "../types";

const BOARD_WIDTH = 9.4;
const BOARD_HEIGHT = 5.7;
const CANVAS_WIDTH = 2048;
const CANVAS_HEIGHT = Math.round((CANVAS_WIDTH * BOARD_HEIGHT) / BOARD_WIDTH);
/** Answers that have their own spot on the board. The rest is spelled out. */
const WHOLE_WORDS = ["YES", "NO"];
const SLIDE_SECONDS = 0.62;
const PAUSE_SECONDS = 0.12;
/** How long he waits before he answers the first question by himself. */
const FIRST_QUESTION_SECONDS = 0.7;

function traceFrame(context: CanvasRenderingContext2D, inset: number, notch: number) {
  const right = CANVAS_WIDTH - inset;
  const bottom = CANVAS_HEIGHT - inset;
  context.beginPath();
  for (const [x, y] of [
    [inset + notch, inset],
    [right - notch, inset],
    [right - notch, inset + notch],
    [right, inset + notch],
    [right, bottom - notch],
    [right - notch, bottom - notch],
    [right - notch, bottom],
    [inset + notch, bottom],
    [inset + notch, bottom - notch],
    [inset, bottom - notch],
    [inset, inset + notch],
    [inset + notch, inset + notch],
  ]) {
    context.lineTo(x, y);
  }
  context.closePath();
  context.stroke();
}

/** Draws the board and remembers where every letter is, in board units. */
function drawBoard() {
  const spots = new Map<string, { x: number; z: number }>();
  const context = createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  const centre = CANVAS_WIDTH / 2;
  context.fillStyle = "#0c0d11";
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  context.fillStyle = context.strokeStyle = "#ecefec";
  context.lineWidth = 8;
  traceFrame(context, 44, 34);

  const print = (text: string, x: number, y: number, scale: number, angle = 0) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.font = displayFont(scale);
    context.fillText(text, 0, 5 * scale);
    context.restore();
    spots.set(text, {
      x: (x / CANVAS_WIDTH - 0.5) * BOARD_WIDTH,
      z: (y / CANVAS_HEIGHT - 0.5) * BOARD_HEIGHT,
    });
  };
  const printArc = (letters: string, spread: number, y: number, drop: number, tilt: number) =>
    [...letters].forEach((letter, i) => {
      const t = (i - 6) / 6;
      print(letter, centre + t * spread, y + t * t * drop, 12, t * tilt);
    });
  print("YES", 330, 230, 11);
  print("NO", CANVAS_WIDTH - 330, 230, 11);
  printArc("ABCDEFGHIJKLM", 800, 520, 170, 0.36);
  printArc("NOPQRSTUVWXYZ", 760, 745, 165, 0.34);
  [..."1234567890"].forEach((digit, i) => print(digit, centre + (i - 4.5) * 116, 985, 8));
  print("GOODBYE", centre, 1130, 7);

  // His two eyes, between YES and NO.
  context.fillStyle = COLORS.mint;
  const drawEye = (x: number, y: number, width: number, height: number, angle: number) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.beginPath();
    context.roundRect(-width / 2, -height / 2, width, height, 8);
    context.fill();
    context.restore();
  };
  drawEye(centre - 74, 205, 62, 132, 0.1);
  drawEye(centre + 66, 226, 128, 52, 0.14);

  const texture = createCanvasTexture(context);
  texture.anisotropy = 16;
  return { texture, spots };
}

/** The heart shaped pointer with a lens in it. */
function createPlanchette() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.18);
  shape.bezierCurveTo(0.42, 0.75, 0.98, 0.35, 0.98, -0.18);
  shape.bezierCurveTo(0.98, -0.78, 0.5, -0.98, 0, -0.98);
  shape.bezierCurveTo(-0.5, -0.98, -0.98, -0.78, -0.98, -0.18);
  shape.bezierCurveTo(-0.98, 0.35, -0.42, 0.75, 0, 1.18);
  const hole = new THREE.Path();
  hole.absarc(0, -0.12, 0.46, 0, TAU, true);
  shape.holes.push(hole);
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 6,
      curveSegments: 32,
    }),
    createEnamel(COLORS.red, { roughness: 0.28 }),
  );
  body.rotation.x = -Math.PI / 2;
  body.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 16, 60), materials.chrome);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.17, 0.12);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 40, 16, 0, TAU, 0, 0.55).translate(0, -0.36, 0),
    new THREE.MeshPhysicalMaterial({
      color: "#d9ffe4",
      transparent: true,
      opacity: 0.16,
      roughness: 0.02,
      envMapIntensity: 4,
      clearcoat: 1,
    }),
  );
  lens.position.set(0, 0.2, 0.12);
  lens.scale.set(1.8, 1, 1.8);
  const planchette = new THREE.Group();
  planchette.add(body, ring, lens);
  planchette.position.set(0, 0.2, 1.2);
  return planchette;
}

function createCandle(parent: THREE.Object3D, x: number, z: number, height: number) {
  const candle = new THREE.Group();
  const wax = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, height, 32),
    new THREE.MeshPhysicalMaterial({
      color: "#f1efe8",
      roughness: 0.5,
      emissive: "#5a3010",
      emissiveIntensity: 0.35,
    }),
  );
  wax.position.y = height / 2;
  wax.castShadow = true;
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 20, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#b8ffcf").multiplyScalar(1.8) }),
  );
  flame.position.y = height + 0.24;
  candle.add(wax, flame);
  candle.position.set(x, -0.1, z);
  parent.add(candle);
  const light = addPointLight(candle, "#7dffab", [22, 13, 1.7], [0, height + 0.5, 0]);
  return (time: number) => {
    const flicker = 0.82 + 0.12 * Math.sin(time * 11 + x) + 0.08 * Math.sin(time * 23 + x * 3);
    light.intensity = 22 * flicker;
    flame.scale.set(1, 2.3 * flicker, 1);
  };
}

export function createOuija() {
  const scene = createStage("#030304", 0.22);
  const camera = createCamera(30, [0, 9, 9], [0, 0, 0]);
  const board = new THREE.Group();
  scene.add(board);

  const slab = new THREE.Mesh(
    new RoundedBoxGeometry(BOARD_WIDTH + 0.3, 0.22, BOARD_HEIGHT + 0.3, 6, 0.1),
    materials.gloss,
  );
  slab.receiveShadow = slab.castShadow = true;
  const { texture, spots } = drawBoard();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_WIDTH, BOARD_HEIGHT),
    new THREE.MeshPhysicalMaterial({
      map: texture,
      roughness: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.113;
  face.receiveShadow = true;
  const table = createFloor(
    60,
    new THREE.MeshStandardMaterial({ color: "#101116", roughness: 0.55 }),
  );
  table.position.y = -0.12;
  scene.add(table);
  const planchette = createPlanchette();
  const ghost = createGhost();
  ghost.root.scale.setScalar(1.35);
  ghost.root.position.set(0, -0.1, -4.15);
  board.add(slab, face, planchette, ghost.root);
  const flickers = [
    createCandle(board, -5.5, -2.2, 1.5),
    createCandle(board, -6.1, -1.2, 0.8),
    createCandle(board, 5.6, -2, 1.1),
  ];
  addSun(scene, { color: "#eef4ff", intensity: 1.15, from: [-3, 9, 4], shadowArea: 8 });
  const anchor: Anchor = { object: ghost.root, height: 2, standing: true, hide: ghost.root };

  let question: Question | null = null;
  let waiting: string[] = [];
  let spelling: string | null = null;
  let timer = 0;
  let restlessness = 0;
  let arrivedFor = 0;
  const target = { x: 0, z: 1.2 };

  function aimAt(letters: string) {
    const spot = spots.get(letters)!;
    target.x = spot.x;
    target.z = spot.z - 0.12;
  }

  function startLetter() {
    spelling = waiting.shift()!;
    aimAt(spelling);
    // The same letter twice: step aside first, or it looks as if nothing happened.
    const { x, z } = planchette.position;
    if (Math.hypot(x - target.x, z - target.z) < 0.2) {
      target.z += 0.3;
    }
    sound.play("slide");
    timer = SLIDE_SECONDS;
  }

  function finishLetter() {
    hud.spellAnswer(spelling!);
    sound.play("tick");
    spelling = null;
    timer = PAUSE_SECONDS;
    if (!waiting.length) {
      hud.finishAnswer(question!.detail);
      ghost.play("wave", { then: "idle" });
    }
  }

  function spell(dt: number) {
    timer -= dt;
    if (timer < 0) {
      if (spelling) {
        finishLetter();
      } else {
        startLetter();
      }
    }
    if (spelling && timer < 0.16) {
      aimAt(spelling);
    }
  }

  function wander(dt: number) {
    restlessness += dt;
    if (restlessness > 2.4) {
      restlessness = 0;
      target.x = clamp(target.x + (Math.random() - 0.5) * 1.4, -3, 3);
      target.z = clamp(target.z + (Math.random() - 0.5) * 0.9, 0.2, 1.8);
    }
  }

  function ask(next: Question) {
    question = next;
    waiting = WHOLE_WORDS.includes(next.answer) ? [next.answer] : [...next.answer];
    spelling = null;
    timer = 0.15;
    ghost.play("idle");
    hud.startAnswer(QUESTIONS.indexOf(next));
  }

  return {
    scene,
    camera,
    arrival: anchor,
    departure: anchor,
    ask,

    update(_progress: number, time: number, dt: number, presence: number) {
      if (!question && presence > 0.5) {
        arrivedFor += dt;
        if (arrivedFor > FIRST_QUESTION_SECONDS) {
          ask(QUESTIONS[0]);
        }
      }
      const portrait = isPortrait();
      board.position.set(portrait ? 0 : 2.05, 0, portrait ? 1.4 : 0);
      board.scale.setScalar(portrait ? 0.455 : 0.72);
      camera.position.set(pointer.easedX * 0.5, portrait ? 13 : 9.2, portrait ? 11.4 : 11);
      camera.lookAt(0, 0, portrait ? 1.4 : -0.55);

      if (spelling || waiting.length) {
        spell(dt);
      } else {
        wander(dt);
      }
      const { position, rotation } = planchette;
      const lean = clamp((position.x - target.x) * 0.16, -0.4, 0.4);
      position.x = damp(position.x, target.x, 6.5, dt);
      position.z = damp(position.z, target.z, 6.5, dt);
      rotation.y = damp(rotation.y, lean, 6, dt);

      ghost.look(clamp(position.x * 0.16, -0.8, 0.8), 0.42);
      ghost.root.position.x = damp(ghost.root.position.x, position.x * 0.22, 2, dt);
      ghost.root.position.y = -0.1 + Math.sin(time * 1.3) * 0.12;
      ghost.update(dt);
      for (const flicker of flickers) {
        flicker(time);
      }
    },
  };
}
