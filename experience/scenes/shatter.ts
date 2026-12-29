/** The glass of the last scene: cracks that grow with every hit, then shards that fly apart. */
import * as THREE from "three";
import { isPortrait, view } from "../core/viewport";
import { TAU, damp, mix, seededRandom } from "../kit/math";

type Point = [x: number, y: number];

/** Where his fist meets the glass, from -1 to 1. */
const IMPACT = { landscape: [-0.21, -0.2], portrait: [-0.43, -0.12] } as const;
const SPOKES = 17;
const RING_RADII = [0, 0.07, 0.19, 0.36, 0.62, 1, 1.6, 2.9];
/** How far the cracks reach after no hits, one and two. */
const CRACK_REACH = [0, 0.34, 0.95];
const FLIGHT_SECONDS = 2.6;

const SHARD_VERTEX = /* glsl */ `
  attribute vec2 centre;
  attribute float random;
  attribute vec3 corner;
  uniform float flight, aspect;
  uniform vec2 impact;
  varying vec2 vPicture;
  varying vec3 vCorner;
  varying float vFacing;

  mat3 rotateX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
  }

  mat3 rotateY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  }

  void main() {
    vec2 origin = impact * vec2(aspect, 1.0);
    vec2 onScreen = position.xy + origin;
    vPicture = vec2(onScreen.x / aspect, onScreen.y) * 0.5 + 0.5;
    vCorner = corner;

    // Shards near the impact leave first.
    float t = max(0.0, flight - length(centre) * 0.16 - random * 0.06);
    mat3 tumble = rotateX(t * (random * 9.0 - 3.0)) * rotateY(t * (fract(random * 7.0) * 10.0 - 5.0));
    vFacing = abs((tumble * vec3(0.0, 0.0, 1.0)).z);
    vec2 outwards = normalize(centre + 1e-4) * t * (1.1 + random * 1.7);
    vec3 flown = tumble * vec3(position.xy - centre, 0.0)
      + vec3(centre + origin + outwards, t * (2.6 + random * 4.0));
    flown.y -= t * t * 2.6;

    float perspective = 3.2 / max(3.2 - flown.z, 0.05);
    gl_Position = flown.z > 3.0
      ? vec4(9.0, 9.0, 9.0, 1.0)
      : vec4(flown.x * perspective / aspect, flown.y * perspective, 0.5 - flown.z * 0.05, 1.0);
  }
`;

const SHARD_FRAGMENT = /* glsl */ `
  uniform sampler2D picture;
  uniform float flight;
  varying vec2 vPicture;
  varying vec3 vCorner;
  varying float vFacing;

  void main() {
    if (min(vPicture.x, vPicture.y) < 0.0 || max(vPicture.x, vPicture.y) > 1.0) discard;
    float edge = 1.0 - smoothstep(0.0, 0.035, min(vCorner.x, min(vCorner.y, vCorner.z)));
    vec3 colour = texture2D(picture, vPicture).rgb;
    colour += edge * vec3(0.5, 0.8, 0.6) * min(flight * 6.0, 1.0);
    colour += pow(1.0 - vFacing, 3.0) * vec3(0.35, 0.5, 0.42);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const CRACK_VERTEX = /* glsl */ `
  attribute vec2 side;
  attribute float reach;
  uniform float aspect, thickness;
  uniform vec2 impact;
  varying float vReach;

  void main() {
    vReach = reach;
    vec2 onScreen = position.xy
      + side * thickness * (1.4 - min(reach, 1.0))
      + impact * vec2(aspect, 1.0);
    gl_Position = vec4(onScreen.x / aspect, onScreen.y, 0.0, 1.0);
  }
`;

const CRACK_FRAGMENT = /* glsl */ `
  uniform float crackReach;
  varying float vReach;

  void main() {
    float alpha = 1.0 - smoothstep(crackReach - 0.08, crackReach, vReach);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(0.86, 1.0, 0.92, alpha * 0.85);
  }
`;

function createGeometry(attributes: Record<string, [data: number[], size: number]>) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, [data, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  }
  return geometry;
}

/** Cuts the screen into triangles, like a web around the point of impact. */
function breakGlass() {
  const random = seededRandom(9);
  const web = RING_RADII.map((radius) =>
    Array.from({ length: SPOKES }, (_, spoke): Point => {
      const angle = ((spoke + (random() - 0.5) * 0.62) / SPOKES) * TAU;
      const reach = radius * (1 + (random() - 0.5) * 0.34);
      return [Math.cos(angle) * reach, Math.sin(angle) * reach];
    }),
  );
  const shards = {
    position: [] as number[],
    centre: [] as number[],
    random: [] as number[],
    corner: [] as number[],
  };
  const cracks = { position: [] as number[], side: [] as number[], reach: [] as number[] };

  const addShard = (...points: [Point, Point, Point]) => {
    const [a, b, c] = points;
    const centre = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    const shardRandom = random();
    points.forEach(([x, y], i) => {
      shards.position.push(x, y, 0);
      shards.centre.push(...centre);
      shards.random.push(shardRandom);
      shards.corner.push(Number(i === 0), Number(i === 1), Number(i === 2));
    });
  };
  const addCrack = (from: Point, to: Point) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const corners: [Point, number][] = [
      [from, 1],
      [to, 1],
      [to, -1],
      [from, 1],
      [to, -1],
      [from, -1],
    ];
    for (const [[x, y], sign] of corners) {
      cracks.position.push(x, y, 0);
      cracks.side.push((-dy / length) * sign, (dx / length) * sign);
      cracks.reach.push(Math.hypot(x, y));
    }
  };

  for (let ring = 0; ring < web.length - 1; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const nextSpoke = (spoke + 1) % SPOKES;
      const a = web[ring][spoke];
      const b = web[ring][nextSpoke];
      const c = web[ring + 1][nextSpoke];
      const d = web[ring + 1][spoke];
      if (ring === 0) {
        addShard(a, d, c);
      } else {
        if (random() > 0.5) {
          addShard(a, b, c);
          addShard(a, c, d);
        } else {
          addShard(a, b, d);
          addShard(b, c, d);
        }
        if (random() > 0.28) {
          addCrack(a, b);
        }
      }
      addCrack(a, d);
    }
  }
  return {
    shards: createGeometry({
      position: [shards.position, 3],
      centre: [shards.centre, 2],
      random: [shards.random, 1],
      corner: [shards.corner, 3],
    }),
    cracks: createGeometry({
      position: [cracks.position, 3],
      side: [cracks.side, 2],
      reach: [cracks.reach, 1],
    }),
  };
}

/** @param picture the last frame before the glass broke, which the shards carry away */
export function createShatter(picture: THREE.Texture) {
  const geometry = breakGlass();
  const uniforms = {
    picture: { value: picture },
    flight: { value: 0 },
    aspect: { value: 1 },
    impact: { value: new THREE.Vector2() },
    crackReach: { value: 0 },
    thickness: { value: 0.002 },
  };
  const shards = new THREE.Mesh(
    geometry.shards,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      vertexShader: SHARD_VERTEX,
      fragmentShader: SHARD_FRAGMENT,
    }),
  );
  const cracks = new THREE.Mesh(
    geometry.cracks,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
      vertexShader: CRACK_VERTEX,
      fragmentShader: CRACK_FRAGMENT,
    }),
  );
  shards.frustumCulled = cracks.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(shards, cracks);

  return {
    overlay: { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) as THREE.Camera },

    reset() {
      uniforms.crackReach.value = 0;
    },

    /** @param secondsSinceBreak negative while the glass still holds */
    update(hits: number, secondsSinceBreak: number, dt: number) {
      const isBroken = secondsSinceBreak >= 0;
      const target = CRACK_REACH[Math.min(hits, CRACK_REACH.length - 1)];
      uniforms.crackReach.value = damp(uniforms.crackReach.value, target, 16, dt);
      uniforms.aspect.value = view.aspect;
      uniforms.thickness.value = 2.2 / view.height;
      uniforms.impact.value.fromArray(isPortrait() ? IMPACT.portrait : IMPACT.landscape);
      uniforms.flight.value = Math.max(0, secondsSinceBreak) * 1.15;
      cracks.visible = !isBroken && uniforms.crackReach.value > 0.02;
      shards.visible = isBroken && secondsSinceBreak < FLIGHT_SECONDS;
    },
  };
}

/** What is left of the glass, still stuck in the frame of the monitor. */
export function createGlassTeeth() {
  const random = seededRandom(31);
  const slots = 26;
  const centreY = 0.1;
  const onFrame = (angle: number): Point => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const reach = 1 / Math.max(Math.abs(c) / 1.07, Math.abs(s) / 0.81);
    return [c * reach, s * reach + centreY];
  };
  const positions: number[] = [];
  for (let i = 0; i < slots; i++) {
    if (random() < 0.34) {
      continue;
    }
    const start = (i / slots) * TAU;
    const width = (TAU / slots) * (0.6 + random() * 1.1);
    const length = 0.93 - random() ** 2.2 * 0.42;
    const [tipX, tipY] = onFrame(start + width * random());
    positions.push(
      ...onFrame(start),
      0,
      ...onFrame(start + width),
      0,
      tipX * length,
      mix(centreY, tipY, length),
      0.03,
    );
  }
  const geometry = createGeometry({ position: [positions, 3] });
  geometry.computeVertexNormals();
  const teeth = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: "#e6fff1",
      roughness: 0.1,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    }),
  );
  teeth.position.z = 0.16;
  return teeth;
}
