/** The room behind the glass: LED wall, wet floor, one ghost. The schedule page uses it too. */
import type * as THREE from "three";
import type { ScheduleDay } from "@/content/site";
import { displayFont } from "../core/fonts";
import { glass } from "../core/glass";
import { sound } from "../core/sound";
import { motion } from "../core/motion";
import { isPortrait, pointer, view } from "../core/viewport";
import { createCanvas } from "../kit/canvasText";
import { createGhost } from "../kit/ghost";
import { createLedText, createLedWall } from "../kit/ledWall";
import { COLORS } from "../kit/materials";
import { clamp, damp, mix, pickRandom, smooth } from "../kit/math";
import { addPointLight, addSun, createCamera, createStage, hitTest } from "../kit/stage";
import { createWetFloor } from "../kit/wetFloor";

const COLUMNS = 380;
const ROWS = 260;
/**
 * Frames of the knock clip where his fist hits the glass, at 24 frames a second. The small dip at
 * frame 14 is not one of them: his fist is already there, so it looks like he is raising his hand.
 */
const KNOCK_FRAMES = [22, 30];
const REACTIONS = ["cheer", "hop", "scared"] as const;
const FIDGETS = ["wave", "hop", "wave"] as const;

const measure = createCanvas(1, 1);

export function createRoom() {
  const scene = createStage("#050607", 0.5);
  const camera = createCamera(30, [0, 1.5, 9], [0, 1.75, 0]);
  const wall = createLedWall(COLUMNS, ROWS, 1, { pool: [0.5, 0.05, 0.2, 0.11] });
  wall.mesh.position.z = -3;
  scene.add(wall.mesh, createWetFloor(26));
  addSun(scene, {
    color: "#f4f7ff",
    intensity: 1.5,
    from: [-3, 5, 5],
    to: [0, 0.8, 0],
    shadowArea: 4,
  });
  addSun(scene, { color: COLORS.mint, intensity: 2.6, from: [4, 2.4, -2.4] });
  addSun(scene, { color: "#ff4a12", intensity: 0.8, from: [-4, 0.8, -2] });
  addPointLight(scene, COLORS.mint, [5, 5, 1.6], [0, 0.5, -1]);
  const ghost = createGhost();
  ghost.root.scale.setScalar(0.86);
  scene.add(ghost.root);

  let ledSize = 0.056;
  /** How many LEDs of the wall are on screen, side to side. */
  let columnsInView = 186;
  let purpose: "hero" | "schedule" = "hero";
  let day: ScheduleDay["id"] = "FRI";
  let shownText = "";
  let nextFidget = 4;
  let lastKnockFrame = 0;
  const texts = new Map<string, THREE.Texture>();

  function layout() {
    const visibleHeight = 2 * 12 * Math.tan(Math.PI / 12);
    columnsInView = isPortrait() ? 90 : 186;
    ledSize = (visibleHeight * view.aspect * (isPortrait() ? 0.86 : 0.9)) / columnsInView;
    wall.mesh.scale.setScalar(ledSize);
    wall.mesh.position.y = (ROWS * ledSize) / 2 - 0.02;
  }

  function createText(text: string) {
    const words = text === "HACKBYTE" ? ["HACK", "BYTE"] : text.split(" ");
    const lines = isPortrait() ? words : [text];
    const fits = (scale: number) => {
      measure.font = displayFont(scale);
      const width = Math.max(...lines.map((line) => measure.measureText(line).width));
      return width <= columnsInView + 3 && lines.length * 13 * scale <= 80;
    };
    let scale = 3;
    while (scale > 1 && !fits(scale)) {
      scale--;
    }
    const height = (lines.length * 13 - 3) * scale;
    const middle = Math.round((isPortrait() ? 3.45 : 2.85) / ledSize);
    return createLedText(COLUMNS, ROWS, lines, {
      scale,
      top: ROWS - middle - Math.round(height / 2),
    });
  }

  function say(text: string, seconds: number) {
    if (shownText === text) {
      return;
    }
    shownText = text;
    let texture = texts.get(text);
    if (!texture) {
      texture = createText(text);
      texts.set(text, texture);
    }
    wall.say(texture, seconds);
  }

  function knockOnGlass() {
    if (ghost.clip !== "knock") {
      lastKnockFrame = 0;
      ghost.play("knock");
    }
    const frame = ghost.clipTime * 24;
    if (KNOCK_FRAMES.some((hit) => lastKnockFrame < hit && frame >= hit)) {
      if (isPortrait()) {
        glass.knock(0.3, 0.3);
      } else {
        glass.knock(0.44, 0.22);
      }
      sound.play("knock");
    }
    lastKnockFrame = frame;
  }

  /** He walks up to the glass and knocks on it. */
  function updateHero(progress: number, dt: number) {
    const portrait = isPortrait();
    const walk = smooth(0.12, 0.36, progress);
    const isKnocking = progress > 0.3;
    say(isKnocking ? "LET HIM OUT" : "HACKBYTE", 0.45);

    const { root } = ghost;
    root.visible = true;
    root.scale.setScalar(portrait ? 0.7 : 0.86);
    root.position.set(
      mix(0, portrait ? 0 : 0.3, walk),
      0.06 + mix(0, portrait ? 0.12 : -0.13, walk ** 3),
      mix(portrait ? -2 : 0, portrait ? 3.6 : 4.4, walk),
    );
    root.rotation.y = pointer.swayX * 0.12 * (1 - walk);

    if (isKnocking) {
      knockOnGlass();
    } else if (ghost.clip === "knock") {
      ghost.play("idle");
    } else if (!motion.isReduced && walk < 0.05) {
      nextFidget -= dt;
      if (nextFidget < 0) {
        ghost.play(pickRandom(FIDGETS), { then: "idle" });
        nextFidget = 4 + Math.random() * 4;
      }
    }
    ghost.look(
      clamp(pointer.easedX * 0.75, -0.75, 0.75) * (1 - walk * 0.6),
      clamp(-pointer.easedY * 0.35, -0.3, 0.35) * (1 - walk),
    );
    wall.uniforms.textLevel.value = 1.3;
    wall.uniforms.wallLevel.value = 1;
  }

  /** A quiet backdrop: he stands to the left and looks at the times. */
  function updateSchedule() {
    const portrait = isPortrait();
    say(day, 0.4);
    const { root } = ghost;
    root.visible = !portrait;
    root.scale.setScalar(0.86);
    root.position.set(0.12, 0.06, 0.4);
    ghost.look(0.35 + pointer.easedX * 0.5, -0.05);
    if (!portrait) {
      camera.position.x += 2.75;
    }
    wall.uniforms.textLevel.value = portrait ? 0.35 : 1;
    wall.uniforms.wallLevel.value = portrait ? 0.4 : 0.7;
  }

  return {
    scene,
    camera,

    setPurpose(value: typeof purpose) {
      purpose = value;
    },

    setDay(value: ScheduleDay["id"]) {
      day = value;
    },

    enter() {
      layout();
      shownText = "";
      say(purpose === "hero" ? "HACKBYTE" : day, 0.9);
      ghost.play("idle");
      ghost.root.position.set(0, 0.06, 0);
      nextFidget = 3.5;
    },

    resize() {
      for (const texture of texts.values()) {
        texture.dispose();
      }
      texts.clear();
      layout();
      shownText = "";
    },

    click(x: number, y: number) {
      const [wallHit] = hitTest(x, y, camera, [wall.mesh]);
      if (wallHit?.uv) {
        wall.ping(wallHit.uv);
        sound.play("ping");
      }
      if (purpose === "hero" && hitTest(x, y, camera, [ghost.root]).length) {
        sound.play("boop");
        ghost.play(pickRandom(REACTIONS), { then: "idle" });
        nextFidget = 4;
      }
    },

    update(progress: number, time: number, dt: number) {
      const [wallHit] = hitTest(pointer.easedX, pointer.easedY, camera, [wall.mesh]);
      const { hover, hoverLevel } = wall.uniforms;
      hoverLevel.value = damp(hoverLevel.value, wallHit && pointer.hasMoved ? 1 : 0, 5, dt);
      if (wallHit?.uv) {
        hover.value.copy(wallHit.uv);
      }
      camera.position.x = pointer.swayX * 0.35;
      camera.position.y = 1.5 + pointer.swayY * 0.12;
      camera.rotation.set(0.03, 0, 0);
      if (purpose === "hero") {
        updateHero(progress, dt);
      } else {
        updateSchedule();
      }
      wall.update(time, dt);
      ghost.update(dt);
    },
  };
}
