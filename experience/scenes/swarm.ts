/**
 * One keycap per sign-up: 6,329 signed up, 450 got in, 90 things got built. The ghost is away here
 * on purpose.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { STATS } from "@/content/site";
import { displayFont } from "../core/fonts";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isCoarsePointer, isPortrait, pointer, view } from "../core/viewport";
import { createCanvas } from "../kit/canvasText";
import { createLedWall } from "../kit/ledWall";
import { damp, smooth } from "../kit/math";
import { addSun, createCamera, createStage, hitTest, rayFrom } from "../kit/stage";
import type { Anchor } from "../types";
import { swarmCount } from "./swarmCount";

type Point = [x: number, y: number];

const [SIGNED_UP, GOT_IN, BUILT] = STATS.map(({ value }) => Number(value.replace(",", "")));
/** Phones draw fewer keycaps. The shape of the number stays the same. */
const COUNT = isCoarsePointer ? 2600 : SIGNED_UP;
const SECONDS_BETWEEN_STATS = 1.15;

/** Finds which pixels of a text are filled in, around its own centre. */
function getGlyphPixels(text: string) {
  const { canvas } = createCanvas(200, 40);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.textAlign = "left";
  context.font = displayFont(1);
  context.fillText(text, 4, 20);
  const { data, width } = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels: Point[] = [];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 127) {
      const index = (i - 3) / 4;
      pixels.push([index % width, Math.floor(index / width)]);
    }
  }
  const xs = pixels.map(([x]) => x);
  const ys = pixels.map(([, y]) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return {
    width: right - left + 1,
    pixels: pixels.map(([x, y]): Point => [x - (left + right) / 2, y - (top + bottom) / 2]),
  };
}

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Places for at least `count` keycaps that together spell `text`, in random order. */
function spellOut(text: string, count: number, width: number) {
  const glyph = getGlyphPixels(text);
  const unit = width / glyph.width;
  const perSide = Math.max(1, Math.ceil(Math.sqrt(count / glyph.pixels.length)));
  const places: Point[] = [];
  for (const [x, y] of glyph.pixels) {
    for (let i = 0; i < perSide; i++) {
      for (let j = 0; j < perSide; j++) {
        places.push([
          (x + (i + 0.5) / perSide - 0.5) * unit,
          (y + (j + 0.5) / perSide - 0.5) * unit,
        ]);
      }
    }
  }
  return shuffle(places);
}

/** Three places per keycap, one for each number. The third value is 1 while the keycap is in it. */
function createPlaces() {
  const width = isPortrait() ? 8.4 : 16.5;
  const all = spellOut(STATS[0].value, COUNT, width);
  const accepted = spellOut(STATS[1].value, GOT_IN, width * (isPortrait() ? 0.8 : 0.62));
  const projects = spellOut(STATS[2].value, BUILT, width * (isPortrait() ? 0.62 : 0.42));
  const first = new Float32Array(COUNT * 3);
  const second = new Float32Array(COUNT * 3);
  const third = new Float32Array(COUNT * 3);
  const random = new Float32Array(COUNT);
  const jitter = () => (Math.random() - 0.5) * 0.03;
  for (let i = 0; i < COUNT; i++) {
    const [x, y] = all[i % all.length];
    const angle = Math.atan2(y, x) + (Math.random() - 0.5) * 0.8;
    const distance = 19 + Math.random() * 7;
    const away = [Math.cos(angle) * distance * 1.3, Math.sin(angle) * distance, 0];
    const secondPlace = i < GOT_IN ? [...accepted[i], 1] : away;
    first.set([x + jitter(), y + jitter(), 1], i * 3);
    second.set(secondPlace, i * 3);
    third.set(i < BUILT ? [...projects[i], 1] : away, i * 3);
    random[i] = Math.random();
  }
  return { first, second, third, random };
}

/** Works out where a keycap is, how large, and which way it faces. All on the GPU. */
const PLACE = /* glsl */ `
  attribute vec3 firstPlace, secondPlace, thirdPlace;
  attribute float random;
  uniform float stat, rain, time, size, push;
  uniform vec2 finger;

  vec4 place(out float grow, out float turn) {
    float toSecond = smoothstep(random * 0.5, random * 0.5 + 0.5, stat);
    float toThird = smoothstep(random * 0.5, random * 0.5 + 0.5, stat - 1.0);
    vec2 ground = mix(mix(firstPlace.xy, secondPlace.xy, toSecond), thirdPlace.xy, toThird);
    float moving = min(sin(toSecond * 3.1416) + sin(toThird * 3.1416), 1.0);

    // Standing still they hop now and then. On the way they bounce along.
    float hop = abs(sin(time * (5.0 + random * 3.0) + random * 40.0)) * 0.10
      * (1.0 - moving) * step(0.8, fract(random * 17.0 + time * 0.09));
    float bounce = abs(sin((toSecond + toThird) * 3.1416 * 5.0)) * 0.5 * moving;
    float y = hop + bounce;

    // They make room for the pointer.
    vec2 fromFinger = ground - finger;
    float gap = length(fromFinger);
    ground += normalize(fromFinger + 1e-4) * (1.0 - smoothstep(0.0, 1.7, gap)) * 0.9 * push;
    y += (1.0 - smoothstep(0.4, 2.0, gap)) * 0.35 * push;

    // They rain in when the chapter starts.
    float landed = clamp(rain * 1.9 - random * 0.9, 0.0, 1.0);
    y += (1.0 - landed) * (1.0 - landed) * 16.0;

    grow = mix(1.0, mix(1.0, 1.85, step(0.5, secondPlace.z)), toSecond);
    grow *= mix(1.0, mix(1.0, 1.55, step(0.5, thirdPlace.z)), toThird) * step(0.001, landed);

    vec2 heading = mix(
      secondPlace.xy - firstPlace.xy,
      thirdPlace.xy - secondPlace.xy,
      step(1.0, stat)
    );
    turn = moving > 0.05 ? atan(heading.x, heading.y) : (random - 0.5) * 0.5;
    return vec4(ground.x, y, ground.y, 1.0);
  }
`;

function createCapGeometry() {
  const geometry = new RoundedBoxGeometry(1.42, 0.86, 1.42, 1, 0.14).translate(0, 0.43, 0);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0.43) {
      position.setX(i, position.getX(i) * 0.76);
      position.setZ(i, position.getZ(i) * 0.76);
    }
  }
  return geometry;
}

export function createSwarm() {
  const scene = createStage("#2f9a58", 0.7);
  const camera = createCamera(26, [0, 19, 15], [0, 0, 0]);
  const floor = createLedWall(300, 300, 0.16, {
    wallColor: "#5ce08a",
    wallLevel: 0.82,
    pool: [0.5, 0.5, 0.42, 0.42],
  });
  floor.mesh.rotation.x = -Math.PI / 2;
  scene.add(floor.mesh);
  addSun(scene, { color: "#ffffff", intensity: 2.4, from: [-6, 12, 7] });
  addSun(scene, { color: "#b9ffd0", intensity: 0.8, from: [6, 4, -6] });

  const uniforms = {
    /** Which number is on screen: 0, 1, 2, or somewhere in between. */
    stat: { value: 0 },
    rain: { value: 0 },
    time: { value: 0 },
    finger: { value: new THREE.Vector2(99, 99) },
    push: { value: 0 },
    size: { value: isPortrait() ? 0.105 : 0.15 },
  };
  const places = createPlaces();
  const identity = new THREE.Matrix4();

  function addInstances(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    patch: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
  ) {
    const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
    for (let i = 0; i < COUNT; i++) {
      mesh.setMatrixAt(i, identity);
    }
    const setAttribute = (name: string, data: Float32Array, size: number) =>
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
    setAttribute("firstPlace", places.first, 3);
    setAttribute("secondPlace", places.second, 3);
    setAttribute("thirdPlace", places.third, 3);
    setAttribute("random", places.random, 1);
    mesh.frustumCulled = false;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      patch(shader);
    };
    scene.add(mesh);
    return mesh;
  }

  const caps = addInstances(
    createCapGeometry(),
    new THREE.MeshStandardMaterial({ color: "#f4f6f8", roughness: 0.38 }),
    (shader) => {
      shader.vertexShader = /* glsl */ `
        varying vec3 vCap;
        ${PLACE}
        ${shader.vertexShader}
      `
        .replace(
          "#include <beginnormal_vertex>",
          /* glsl */ `
          float grow, turn;
          vec4 placed = place(grow, turn);
          float cosTurn = cos(turn);
          float sinTurn = sin(turn);
          mat3 facing = mat3(cosTurn, 0.0, -sinTurn, 0.0, 1.0, 0.0, sinTurn, 0.0, cosTurn);
          vec3 objectNormal = facing * normal;
          vCap = position;
        `,
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed = facing * position * size * grow + placed.xyz;",
        );
      shader.fragmentShader = /* glsl */ `
        varying vec3 vCap;
        ${shader.fragmentShader}
      `.replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float rim = max(abs(vCap.x), abs(vCap.z));
        diffuseColor.rgb *= vCap.y > 0.8
          ? mix(0.74, 1.0, smoothstep(0.36, 0.44, rim))
          : mix(0.34, 0.62, vCap.y);
      `,
      );
    },
  );

  // Real shadows for this many caps cost too much, so each one gets a dark disc.
  const shadows = addInstances(
    new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: "#0c3a1d",
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    (shader) => {
      shader.vertexShader = /* glsl */ `
        ${PLACE}
        ${shader.vertexShader}
      `.replace(
        "#include <begin_vertex>",
        /* glsl */ `
        float grow, turn;
        vec4 placed = place(grow, turn);
        vec3 transformed = position * size * grow * (0.82 / (1.0 + placed.y))
          + vec3(placed.x + 0.05, 0.015, placed.z + 0.03);
      `,
      );
    },
  );
  shadows.renderOrder = 1;

  const middle = new THREE.Object3D();
  middle.scale.setScalar(0.5);
  scene.add(middle);
  const departure: Anchor = { object: middle, height: 0.6 };
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();
  let rain = 0;
  let shownStat = -1;
  let lastX = 0;
  let lastY = 0;

  function followPointer(dt: number) {
    rayFrom(pointer.easedX, pointer.easedY, camera).intersectPlane(ground, groundHit);
    uniforms.finger.value.set(pointer.hasMoved ? groundHit.x : 99, groundHit.z);
    const speed = Math.hypot(pointer.x - lastX, pointer.y - lastY) / Math.max(dt, 0.004);
    lastX = pointer.x;
    lastY = pointer.y;
    const isMoving = speed > 0.15;
    uniforms.push.value = damp(
      uniforms.push.value,
      pointer.hasMoved && isMoving ? 1 : 0,
      isMoving ? 9 : 2.2,
      dt,
    );
  }

  return {
    scene,
    camera,
    departure,

    enter() {
      rain = 0;
    },

    click(x: number, y: number) {
      const [hit] = hitTest(x, y, camera, [floor.mesh]);
      if (hit?.uv) {
        floor.ping(hit.uv);
        sound.play("ping");
      }
    },

    update(progress: number, time: number, dt: number, presence: number) {
      rain = presence < 1 ? smooth(0.25, 1, presence) : Math.min(1, rain + dt / 1.5);
      uniforms.rain.value = rain;
      uniforms.time.value = time;

      const target = progress < 0.3 ? 0 : progress < 0.66 ? 1 : 2;
      const { stat } = uniforms;
      const step = dt / SECONDS_BETWEEN_STATS;
      stat.value += THREE.MathUtils.clamp(target - stat.value, -step, step);
      caps.count = shadows.count = swarmCount(stat.value, view.aspect, COUNT, GOT_IN, BUILT);

      if (target !== shownStat) {
        shownStat = target;
        hud.showStat(target);
        if (rain >= 1) {
          sound.play("swarm");
        }
      }
      followPointer(dt);

      const zoom =
        (1 - 0.16 * smooth(0, 1, stat.value) - 0.12 * smooth(1, 2, stat.value)) *
        (isPortrait() ? 1.72 : 1);
      camera.position.set(pointer.swayX * 1.2, 20.6 * zoom, 16.3 * zoom);
      camera.lookAt(0, 0, isPortrait() ? 1.2 : 0.7);
      floor.update(time, dt);
    },
  };
}
