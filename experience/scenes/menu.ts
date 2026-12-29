/** The menu: every channel, playing at once. */
import * as THREE from "three";
import { CHANNELS, type Channel } from "@/content/site";
import { displayFont } from "../core/fonts";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { UV_VERTEX } from "../core/shaders";
import { isPortrait, pointer, view } from "../core/viewport";
import { createCanvas, createCanvasTexture, drawCentredLines } from "../kit/canvasText";
import { COLORS } from "../kit/materials";
import { damp, mix, smooth } from "../kit/math";
import { createMonitor } from "../kit/monitor";
import { addSun, createCamera, createStage, findRoot, hitTest } from "../kit/stage";
import type { Host } from "../types";

const TONES: Record<Channel["tone"], [background: string, text: string]> = {
  mint: ["#5eea85", "#0b0b10"],
  ink: ["#0a1f12", "#8dffb0"],
  red: ["#d83000", "#ffffff"],
  white: ["#e9ecee", "#0b0b10"],
};
const SCREEN = { width: 512, height: 390 };
const COLUMN_WIDTH = 3.05;
const ROW_HEIGHT = 2.95;
const ZOOM_SECONDS = 0.75;

const FRAGMENT = /* glsl */ `
  uniform sampler2D picture;
  uniform float lit, time, seed;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453);
  }

  void main() {
    vec2 grid = vec2(96.0, 73.0);
    vec2 fromCentre = abs(fract(vUv * grid) - 0.5);
    float noise = hash(floor(vUv * grid) + floor(time * 20.0));
    vec3 colour = texture2D(picture, vUv).rgb;
    colour = mix(colour * 0.86 + noise * 0.012, colour * 1.15, lit);
    colour *= 0.98 + 0.02 * sin((vUv.y + time * 0.15) * 60.0) * (1.0 - lit);
    colour *= 1.0 - 0.10 * smoothstep(0.3, 0.5, max(fromCentre.x, fromCentre.y));
    gl_FragColor = vec4(colour, 1.0);
  }
`;

function drawScreen({ screen, tone }: Channel) {
  const [background, text] = TONES[tone];
  const context = createCanvas(SCREEN.width, SCREEN.height);
  context.fillStyle = background;
  context.fillRect(0, 0, SCREEN.width, SCREEN.height);
  context.fillStyle = text;
  const widthAt = (scale: number) => {
    context.font = displayFont(scale);
    return Math.max(...screen.map((line) => context.measureText(line).width));
  };
  let scale = 12;
  while (scale > 1 && widthAt(scale) > 476) {
    scale--;
  }
  drawCentredLines(context, screen, { x: SCREEN.width / 2, y: SCREEN.height / 2, scale });
  return createCanvasTexture(context);
}

function createSet(channel: Channel, index: number) {
  const uniforms = {
    picture: { value: drawScreen(channel) },
    lit: { value: 0 },
    time: { value: 0 },
    seed: { value: index * 3.7 },
  };
  const { root } = createMonitor(
    new THREE.ShaderMaterial({ uniforms, vertexShader: UV_VERTEX, fragmentShader: FRAGMENT }),
  );
  return { root, uniforms, tilt: (((index * 7) % 5) - 2) * 0.035, focus: 0 };
}

export function createMenu(host: Host) {
  const scene = createStage("#030304", 0.3);
  const camera = createCamera(30, [0, 0, 16], [0, 0, 0]);
  addSun(scene, { color: "#dfe8ff", intensity: 1.2, from: [-5, 7, 8], shadowArea: 9 });
  addSun(scene, { color: COLORS.mint, intensity: 0.8, from: [7, 1, 2] });
  const sets = CHANNELS.map(createSet);
  const roots = sets.map(({ root }) => root);
  scene.add(...roots);

  let hovered = -1;
  let chosen = -1;
  let zoom = 0;

  const setAt = (x: number, y: number) => {
    const root = findRoot(hitTest(x, y, camera, roots)[0]?.object, roots);
    return root ? roots.indexOf(root) : -1;
  };

  function open(index: number) {
    if (chosen >= 0) {
      return;
    }
    sound.play("power");
    if (motion.isReduced) {
      host.openChannel(index);
    } else {
      chosen = index;
      zoom = 0;
    }
  }

  function updateHover() {
    if (!pointer.hasMoved || chosen >= 0) {
      return;
    }
    const next = setAt(pointer.easedX, pointer.easedY);
    if (next !== hovered) {
      hovered = next;
      if (next >= 0) {
        sound.play("tick");
      }
    }
  }

  function moveCamera(dt: number) {
    const distance = isPortrait() ? 38 : Math.max(20.5, 27 / view.aspect);
    let x = 0;
    let y = 0;
    let z = distance;
    let approach = 0;
    if (chosen >= 0) {
      zoom = Math.min(1, zoom + dt / ZOOM_SECONDS);
      approach = smooth(0, 0.8, zoom);
      const { position } = roots[chosen];
      x = position.x;
      y = position.y + 0.1;
      z = mix(distance, 1.6, zoom ** 3);
    }
    camera.position.set(
      mix(pointer.swayX * 0.8, x, approach),
      mix(pointer.swayY * 0.4, y, approach),
      z,
    );
    camera.lookAt(x * approach, y * approach, 0);
  }

  return {
    scene,
    camera,
    open,

    /** For the keyboard: shows which set a focused link belongs to. */
    focus(index: number) {
      hovered = index;
    },

    enter() {
      hovered = chosen = -1;
      zoom = 0;
    },

    click(x: number, y: number) {
      const index = setAt(x, y);
      if (index >= 0) {
        open(index);
      }
    },

    isHot: (x: number, y: number) => setAt(x, y) >= 0,

    update(_progress: number, time: number, dt: number) {
      updateHover();
      const portrait = isPortrait();
      const columns = portrait ? 2 : 4;
      const rows = Math.ceil(sets.length / columns);
      sets.forEach((set, i) => {
        const { root, uniforms, tilt } = set;
        const column = (i % columns) - (columns - 1) / 2;
        const row = (rows - 1) / 2 - Math.floor(i / columns);
        set.focus = damp(set.focus, i === hovered || i === chosen ? 1 : 0, 10, dt);
        root.position.set(
          column * COLUMN_WIDTH,
          row * ROW_HEIGHT + (portrait ? -0.1 : 0.1),
          set.focus * 0.7,
        );
        root.rotation.set(
          set.focus * -pointer.easedY * 0.12,
          mix(column * -0.055, pointer.easedX * 0.2, set.focus),
          tilt * (1 - set.focus),
        );
        uniforms.lit.value = set.focus;
        uniforms.time.value = time;
      });
      moveCamera(dt);
      if (chosen >= 0 && zoom >= 1) {
        const index = chosen;
        chosen = -1;
        host.openChannel(index);
      }
    },
  };
}
