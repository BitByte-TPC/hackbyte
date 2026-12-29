/** Hit ENTER until the glass gives. Then nothing is behind a screen any more. */
import * as THREE from "three";
import { glass } from "../core/glass";
import { hud } from "../core/hud";
import { frozenFrame, present } from "../core/renderer";
import { sound } from "../core/sound";
import { isPortrait, pointer, view } from "../core/viewport";
import { createPin, type PinName } from "../kit/badges";
import { createGhost } from "../kit/ghost";
import { createKeycap } from "../kit/keycap";
import { createLedText, createLedWall } from "../kit/ledWall";
import { COLORS, materials } from "../kit/materials";
import { clamp, easeOutBack, mix } from "../kit/math";
import { createMonitor } from "../kit/monitor";
import { addSun, createCamera, createFloor, createStage } from "../kit/stage";
import type { Anchor } from "../types";
import { createGlassTeeth, createShatter } from "./shatter";

const HITS_TO_BREAK = 3;
/** What the wall says after no hits, one and two. */
const WALL_TEXT = [["HIT ENTER"], ["AGAIN"], ["ONE MORE"]];
const WALL_TEXT_PORTRAIT = [["HIT ENTER"], ["AGAIN"], ["ONE", "MORE"]];

/** Everything that tumbles out of the monitor behind him. */
const LOOT: { pin: PinName; x: number; z: number; y?: number }[] = [
  { pin: "winner-trophy", x: -2.02, z: 1.05 },
  { pin: "36H-timer", x: -1.16, z: 2.1 },
  { pin: "sudo-keycap", x: 1.16, z: 2.1 },
  { pin: "coffee-mug", x: 2.02, z: 1.05 },
  { pin: "rubber-duck", x: 0.95, z: -0.75, y: 3.5 },
];

function createInside() {
  const scene = createStage("#040506", 0.45);
  const camera = createCamera(30, [0, 1.5, 8], [0, 1.4, 0]);
  const wall = createLedWall(200, 200, 0.07, { pool: [0.5, 0.32, 0.3, 0.16], wallLevel: 0.9 });
  wall.mesh.position.set(0, 4.4, -6.5);
  addSun(scene, {
    color: "#f4f7ff",
    intensity: 1.7,
    from: [-3, 5, 5],
    to: [0, 1, 0],
    shadowArea: 5,
  });
  addSun(scene, { color: COLORS.mint, intensity: 2.4, from: [4, 2, -2] });
  const ghost = createGhost();
  ghost.root.scale.setScalar(0.92);
  const enterKey = createKeycap("ENTER", {
    width: 2,
    color: COLORS.mint,
    textScale: 1.7,
    glow: 0.12,
  });
  enterKey.root.rotation.x = 0.85;
  scene.add(wall.mesh, ghost.root, enterKey.root);
  const anchor: Anchor = { object: ghost.root, height: 2, standing: true, hide: ghost.root };
  return { scene, camera, wall, ghost, enterKey, anchor };
}

function createOutside() {
  const scene = createStage("#eef1f3", 0.62);
  const camera = createCamera(28, [0, 2, 13], [0, 1.7, 0]);
  scene.add(createFloor(80, new THREE.ShadowMaterial({ opacity: 0.2 })));
  addSun(scene, {
    color: "#ffffff",
    intensity: 2.1,
    from: [-6, 9, 7],
    to: [0, 1, 0],
    shadowArea: 9,
  });
  addSun(scene, { color: "#c9ffd9", intensity: 0.7, from: [6, 3, -4] });
  const group = new THREE.Group();
  scene.add(group);
  const ghost = createGhost();
  ghost.root.scale.setScalar(1.22);
  ghost.root.position.set(0, 0.06, 0.95);
  const monitor = createMonitor(materials.gloss);
  monitor.root.scale.setScalar(1.36);
  monitor.root.position.set(0, 1.62, -0.9);
  monitor.root.add(createGlassTeeth());
  monitor.screen.visible = false;
  const loot = LOOT.map(({ pin, x, z, y = 0.35 }, i) => {
    const object = createPin(pin);
    object.scale.setScalar(0.36);
    return { object, x, y, z, delay: 0.1 + i * 0.09 };
  });
  group.add(ghost.root, monitor.root, ...loot.map(({ object }) => object));
  const anchor: Anchor = { object: ghost.root, height: 2, standing: true, hide: ghost.root };
  return { scene, camera, group, ghost, loot, anchor };
}

export function createOut() {
  const inside = createInside();
  const outside = createOutside();
  const shatter = createShatter(frozenFrame.texture);
  const wallTexts = new Map<string, THREE.Texture>();
  const getWallText = (hitCount: number) => {
    const portrait = isPortrait();
    const key = `${hitCount}:${portrait}`;
    let texture = wallTexts.get(key);
    if (!texture) {
      const lines = (portrait ? WALL_TEXT_PORTRAIT : WALL_TEXT)[hitCount];
      const layout = portrait ? { scale: 1, top: 98 } : { scale: 2, top: 107 };
      texture = createLedText(200, 200, lines, layout);
      wallTexts.set(key, texture);
    }
    return texture;
  };

  let hits = 0;
  let isBroken = false;
  let secondsSinceBreak = 0;
  let press = 0;
  let keyRise = 0;
  let nextWave = 0;

  function reset() {
    hits = 0;
    isBroken = false;
    secondsSinceBreak = 0;
    keyRise = 0;
    nextWave = 0;
    shatter.reset();
    hud.setFree(false);
    inside.ghost.play("idle");
  }

  function breakOut() {
    present(inside, null, frozenFrame);
    isBroken = true;
    outside.ghost.play("cheer");
    hud.setFree(true);
  }

  function hit() {
    if (isBroken) {
      return;
    }
    press = 1;
    hits++;
    const breaks = hits >= HITS_TO_BREAK;
    sound.play(breaks ? "shatter" : "crack");
    sound.hitGlass(breaks);
    glass.shake();
    if (isPortrait()) {
      glass.knock(0.285, 0.44);
    } else {
      glass.knock(0.395, 0.4);
    }
    inside.ghost.play("knock", { then: "idle" });
    if (breaks) {
      breakOut();
    } else {
      inside.wall.say(getWallText(hits), 0.2);
    }
  }

  function updateInside(time: number, dt: number, presence: number) {
    const { ghost, enterKey, wall, camera } = inside;
    const portrait = isPortrait();
    press = Math.max(0, press - dt * 5);
    keyRise = presence < 1 ? 0 : Math.min(1, keyRise + dt / 0.55);
    const keyY = (portrait ? 0.28 : 0.73) - (1 - easeOutBack(keyRise)) * 1.3;
    enterKey.root.position.set(0, keyY - press * 0.07, 4.2 - press * 0.1);
    enterKey.root.scale.setScalar(portrait ? 0.5 : 0.54);
    enterKey.material.emissiveIntensity = 0.12 + 0.12 * Math.sin(time * 4) + press * 0.6;
    ghost.root.position.set(0, portrait ? 0.1 : -0.02, portrait ? 0 : 0.3);
    ghost.look(pointer.easedX * 0.3, 0.15);
    ghost.update(dt);
    wall.update(time, dt);
    camera.position.set(pointer.easedX * 0.2, 1.5, portrait ? 11 : 8);
    camera.lookAt(0, 1.4, 0);
  }

  function updateLoot() {
    for (const { object, x, y, z, delay } of outside.loot) {
      const landed = clamp((secondsSinceBreak - delay) / 1.3);
      const travelled = 1 - (1 - landed) ** 2;
      const bounce = Math.abs(Math.cos(landed * Math.PI * 2.5)) * (1 - landed) ** 1.6 * 4;
      object.visible = landed > 0;
      object.position.set(x * travelled, y + bounce, mix(0.4, z, travelled));
      object.rotation.set(-0.16 * landed, x * -0.12 + (1 - landed) * 9, (1 - landed) * 7);
    }
  }

  function updateOutside(dt: number) {
    const { ghost, group, camera } = outside;
    const portrait = isPortrait();
    secondsSinceBreak += dt;
    glass.setAmount(Math.max(0, 1 - secondsSinceBreak * 4));
    if (secondsSinceBreak > 2.6 && ghost.clip === "cheer") {
      ghost.play("idle", { fade: 0.4 });
    }
    if (secondsSinceBreak > 5) {
      nextWave -= dt;
      if (nextWave < 0) {
        nextWave = 7;
        ghost.play("wave", { then: "idle" });
      }
    }
    group.scale.setScalar(portrait ? 0.74 : Math.min(1, view.aspect / 1.6));
    ghost.look(pointer.easedX * 0.6, -pointer.easedY * 0.25);
    ghost.update(dt);
    updateLoot();
    camera.position.set(
      pointer.easedX * 0.5,
      (portrait ? 3.4 : 2) + pointer.easedY * 0.15,
      portrait ? 17 : 13,
    );
    camera.lookAt(0, portrait ? 1.3 : 1.75, 0);
  }

  const current = () => (isBroken ? outside : inside);

  return {
    overlay: shatter.overlay,
    secondSet: { scene: outside.scene, camera: outside.camera },
    hit,
    click: hit,
    isHot: () => !isBroken,

    get scene() {
      return current().scene;
    },
    get camera() {
      return current().camera;
    },
    get arrival() {
      return current().anchor;
    },
    get isBroken() {
      return isBroken;
    },

    enter() {
      reset();
      inside.wall.mesh.position.z = isPortrait() ? -9.5 : -6.5;
      inside.wall.set(getWallText(0));
    },

    update(_progress: number, time: number, dt: number, presence: number) {
      if (isBroken) {
        updateOutside(dt);
      } else {
        updateInside(time, dt, presence);
      }
      shatter.update(hits, isBroken ? secondsSinceBreak : -1, dt);
    },
  };
}
