/** 36 hours as a keyboard. Every scroll makes him jump to the next key. */
import * as THREE from "three";
import { STOPS } from "@/content/site";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createGhost } from "../kit/ghost";
import { createKeycap } from "../kit/keycap";
import { createLedText, createLedWall } from "../kit/ledWall";
import { createLoft } from "../kit/loft";
import { COLORS } from "../kit/materials";
import { clamp, damp, smooth } from "../kit/math";
import { addPointLight, addSun, createCamera, createStage } from "../kit/stage";
import type { Anchor } from "../types";

const KEY_SPACING = 1.04;
const ROWS_BETWEEN_STOPS = 3;
/** Which column each stop sits in, so the path wanders left and right. */
const PATH = [0, 1, 0, -1];
const KEY_COLOR = "#16171c";
const DEFAULT_WALL_LEVEL = 0.45;
const WAVE_SECONDS = 1.6;
/** Share of a step that he spends standing still before he jumps. */
const JUMP_START = 0.42;
const LAST = STOPS.length - 1;

/** Rows are shifted like on a real keyboard. */
const rowShift = (row: number) => 0.25 * (((row % 3) + 3) % 3);
const toPosition = (column: number, row: number) =>
  new THREE.Vector3((column + rowShift(row)) * KEY_SPACING, 0, row * KEY_SPACING);

const stopCells = STOPS.map((_, i) => ({
  column: PATH[i % PATH.length],
  row: i * ROWS_BETWEEN_STOPS,
}));

function createFieldPositions() {
  const taken = new Set(stopCells.map(({ column, row }) => `${column}:${row}`));
  const positions: THREE.Vector3[] = [];
  for (let row = -12; row < STOPS.length * ROWS_BETWEEN_STOPS + 6; row++) {
    for (let column = -13; column <= 13; column++) {
      if (!taken.has(`${column}:${row}`)) {
        positions.push(toPosition(column, row));
      }
    }
  }
  return positions;
}

function createFieldGeometry() {
  const level = (half: number, radius: number, z: number) => ({
    halfWidth: half,
    halfHeight: half,
    radius,
    z,
  });
  return createLoft(
    [
      level(0.47, 0.07, 0),
      level(0.42, 0.09, 0.26),
      level(0.36, 0.12, 0.53),
      level(0.335, 0.11, 0.59),
    ],
    0.03,
    // Only the unlabelled background keys use this mesh. Keep the five stops at full detail.
    { cornerSteps: 2, dishRings: 3 },
  ).rotateX(-Math.PI / 2);
}

interface Wave {
  x: number;
  z: number;
  age: number;
}

/** The dark keys around the path. They dip as a wave passes. */
function createField() {
  const positions = createFieldPositions();
  const mesh = new THREE.InstancedMesh(
    createFieldGeometry(),
    new THREE.MeshPhysicalMaterial({
      color: KEY_COLOR,
      roughness: 0.36,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    }),
    positions.length,
  );
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  let waves: Wave[] = [];

  function place() {
    positions.forEach(({ x, z }, i) => {
      let y = 0;
      for (const wave of waves) {
        const distance = Math.hypot(x - wave.x, z - wave.z);
        const fromCrest = distance - wave.age * 9;
        y -= 0.2 * Math.exp(-fromCrest * fromCrest * 1.1 - distance * 0.24);
      }
      mesh.setMatrixAt(i, matrix.makeTranslation(x, y, z));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  place();

  return {
    mesh,
    startWave({ x, z }: THREE.Vector3) {
      waves.push({ x, z, age: 0 });
    },
    /** Costs nothing while the keyboard is still. */
    update(dt: number) {
      if (!waves.length) {
        return;
      }
      for (const wave of waves) {
        wave.age += dt;
      }
      waves = waves.filter(({ age }) => age <= WAVE_SECONDS);
      place();
    },
  };
}

/**
 * Hue, saturation and lightness of each stop. Hues only ever go up, so moving between two stops
 * turns around the colour wheel. A straight blend would go grey in the middle.
 */
function createHueSteps() {
  const steps = STOPS.map(({ hue }) => new THREE.Color(hue).getHSL({ h: 0, s: 0, l: 0 }));
  for (let i = 1; i < steps.length; i++) {
    if (steps[i].h < steps[i - 1].h) {
      steps[i].h += 1;
    }
  }
  return steps;
}

export function createHours() {
  const scene = createStage("#040506", 0.4, "#3a3d46");
  scene.fog = new THREE.Fog("#040506", 9, 26);
  const camera = createCamera(32, [0, 3, 7], [0, 1, 0]);
  const field = createField();
  scene.add(field.mesh);
  const ghost = createGhost();
  ghost.root.scale.setScalar(0.62);
  scene.add(ghost.root);

  const positions = stopCells.map(({ column, row }) => toPosition(column, row));
  const hues = STOPS.map(({ hue }) => new THREE.Color(hue));
  const keys = STOPS.map(({ key, hue, isDeadline }, i) => {
    const keycap = createKeycap(key, {
      color: hue,
      ink: isDeadline ? COLORS.white : COLORS.ink,
      textScale: key.length > 3 ? 1.5 : 2,
    });
    keycap.root.position.copy(positions[i]);
    scene.add(keycap.root);
    return keycap;
  });
  const sun = addSun(scene, {
    color: "#f4f7ff",
    intensity: 2,
    from: [-4, 8, 5],
    shadowArea: 7,
  });
  const rimLight = addSun(scene, { color: COLORS.mint, intensity: 1.7, from: [5, 3, -6] });
  const footLight = addPointLight(scene, COLORS.mint, [8, 5, 1.5]);

  const wall = createLedWall(300, 110, 0.14, { wallLevel: 0.55, pool: [0.5, 0.1, 0.5, 0.4] });
  scene.add(wall.mesh);
  const numbers = new Map<string, THREE.Texture>();
  const getNumber = (value: number) => {
    const portrait = isPortrait();
    const key = `${value}:${portrait}`;
    let texture = numbers.get(key);
    if (!texture) {
      const layout = portrait ? { scale: 2, top: 81 } : { scale: 3, top: 74 };
      texture = createLedText(300, 110, [String(value)], layout);
      numbers.set(key, texture);
    }
    return texture;
  };

  const focus = positions[0].clone();
  const secondsSinceLanding = STOPS.map(() => 0);
  const hueSteps = createHueSteps();
  const mood = { ...hueSteps[0], wallLevel: DEFAULT_WALL_LEVEL, textWhiteness: 0.1 };
  const moodColor = new THREE.Color();
  const white = new THREE.Color("#fff");
  const unlit = new THREE.Color(KEY_COLOR);
  let current = -1;

  const anchorTo = ({ root }: (typeof keys)[number]): Anchor => ({
    object: root,
    height: 0.6,
    hide: root,
  });

  function landOn(index: number) {
    const stop = STOPS[index];
    if (current >= 0) {
      secondsSinceLanding[index] = 0;
      field.startWave(positions[index]);
      sound.play(stop.isDeadline ? "alarm" : "key");
    }
    current = index;
    hud.showStop(stop);
    wall.say(getNumber(stop.hoursLeft), 0.35);
  }

  /** Moves him along the path. Returns how far the key under him is pressed down. */
  function moveGhost(progress: number, dt: number) {
    const step = clamp(progress * LAST, 0, LAST - 0.0001);
    const from = Math.floor(step);
    const jump = clamp((step - from - JUMP_START) / (1 - JUMP_START));
    const target = progress >= 0.9999 ? LAST : jump > 0.5 ? from + 1 : from;
    if (target !== current) {
      landOn(target);
    }

    const start = positions[from];
    const end = positions[from + 1];
    const airborne = clamp((jump - 0.16) / 0.7);
    const isStanding = airborne === 0 || airborne === 1;
    const press = Math.exp(-secondsSinceLanding[target] * 6) * 0.14;
    const { root } = ghost;
    root.position.lerpVectors(start, end, smooth(0, 1, airborne));
    root.position.y = 0.58 + Math.sin(airborne * Math.PI) * 1.15 - (isStanding ? press : 0);

    const isJumping = jump > 0 && jump < 1;
    const heading = isJumping ? Math.atan2(end.x - start.x, end.z - start.z) * 0.8 : 0;
    root.rotation.y = damp(root.rotation.y, heading, 8, dt);
    if (isJumping) {
      ghost.scrub("hop", jump * 0.92 + 0.04);
    } else if (ghost.clip === "hop") {
      ghost.play(STOPS[target].isDeadline ? "scared" : "idle", { fade: 0.2 });
    }
    return jump < 0.16 ? press : 0;
  }

  function lightKeys(press: number, dt: number) {
    keys.forEach(({ root, material }, i) => {
      secondsSinceLanding[i] += dt;
      const isCurrent = i === current;
      // The second key is lit from the start: it is the one that falls in from the last chapter.
      const isLit = i <= current || i === 1;
      material.color.lerp(isLit ? hues[i] : unlit, 1 - Math.exp(-9 * dt));
      const glow = isCurrent ? 1 : i < current ? 0.22 : 0;
      const strength = STOPS[i].isDeadline ? 1.1 : 0.5;
      material.emissiveIntensity = damp(material.emissiveIntensity, glow * strength, 8, dt);
      root.position.y = isCurrent ? -press : 0;
    });
  }

  /** Every stop owns a hue. The wall, the number and the lights all follow it. */
  function updateMood(dt: number) {
    const stop = STOPS[current];
    for (const channel of ["h", "s", "l"] as const) {
      mood[channel] = damp(mood[channel], hueSteps[current][channel], 6, dt);
    }
    mood.wallLevel = damp(mood.wallLevel, stop.wallLevel ?? DEFAULT_WALL_LEVEL, 6, dt);
    mood.textWhiteness = damp(mood.textWhiteness, stop.isDeadline ? 0 : 0.1, 6, dt);
    moodColor.setHSL(mood.h % 1, mood.s, mood.l);
    rimLight.color.copy(moodColor);
    footLight.color.copy(moodColor);
    wall.uniforms.textColor.value.copy(moodColor).lerp(white, mood.textWhiteness);
    wall.uniforms.wallColor.value.copy(moodColor).multiplyScalar(mood.wallLevel);
  }

  return {
    scene,
    camera,
    arrival: anchorTo(keys[1]),
    departure: anchorTo(keys[LAST - 1]),

    enter() {
      current = -1;
      focus.copy(ghost.root.position);
    },

    update(progress: number, time: number, dt: number) {
      const press = moveGhost(progress, dt);
      lightKeys(press, dt);
      field.update(dt);
      updateMood(dt);

      const portrait = isPortrait();
      const { position } = ghost.root;
      focus.x = damp(focus.x, position.x, 14, dt);
      focus.z = damp(focus.z, position.z, 14, dt);
      camera.position.set(
        focus.x + pointer.swayX * 0.5 + (portrait ? 0 : -1.5),
        (portrait ? 4.4 : 3.3) + pointer.swayY * 0.3,
        focus.z + (portrait ? 10.5 : 7.4),
      );
      camera.lookAt(focus.x + (portrait ? 0 : -1.7), portrait ? 0.75 : 1.64, focus.z - 3);
      footLight.position.set(position.x, 0.8, position.z - 0.5);
      wall.mesh.position.set(focus.x + (portrait ? 0 : 3.4), 7.2, focus.z - 16);
      sun.position.set(focus.x - 4, 8, focus.z + 5);
      sun.target.position.copy(focus);

      wall.update(time, dt);
      ghost.look(pointer.easedX * 0.6, -pointer.easedY * 0.2);
      ghost.update(dt);
    },
  };
}
