/** The name badge of one person: a card with a photo and a name, without its strap. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PHOTO_SHEETS, type Person } from "@/content/people";
import { UV_VERTEX } from "../core/shaders";
import { loadTexture } from "./assets";
import {
  createCanvas,
  createCanvasTexture,
  drawCentredLines,
  fitScale,
  splitEvenly,
} from "./canvasText";
import { COLORS } from "./materials";

export const CARD = { width: 1, height: 1.36, depth: 0.05 };
const PHOTO_SIZE = 0.84;

const PHOTO_FRAGMENT = /* glsl */ `
  uniform sampler2D sheet;
  uniform vec2 cellOrigin, cellSize;
  uniform vec3 ink;
  uniform float reveal;
  varying vec2 vUv;

  vec3 photoAt(vec2 uv) {
    return texture2D(sheet, cellOrigin + clamp(uv, 0.004, 0.996) * cellSize).rgb;
  }

  void main() {
    // One colour of ink on white, until a circle of the real photo opens up over it.
    vec3 photo = photoAt(vUv);
    float light = smoothstep(0.01, 0.62, dot(photo, vec3(0.3, 0.59, 0.11)));
    vec3 print = mix(ink, vec3(0.93), pow(light, 0.62));
    float radius = length(vUv - vec2(0.5, 0.55));
    float covered = smoothstep(reveal - 0.1, reveal + 0.001, radius);
    gl_FragColor = vec4(mix(photo, print, covered), 1.0);
  }
`;

const cardGeometry = new RoundedBoxGeometry(CARD.width, CARD.height, CARD.depth, 3, 0.024);
const photoGeometry = new THREE.PlaneGeometry(PHOTO_SIZE, PHOTO_SIZE);
const nameGeometry = new THREE.PlaneGeometry(0.84, 0.315);
const cardMaterial = new THREE.MeshPhysicalMaterial({
  color: COLORS.white,
  roughness: 0.42,
  clearcoat: 0.6,
  clearcoatRoughness: 0.2,
});

function drawName(name: string) {
  const context = createCanvas(352, 132);
  const lines = splitEvenly(name);
  const scale = fitScale(context, lines, { width: context.canvas.width, from: 6 });
  context.fillStyle = COLORS.ink;
  drawCentredLines(context, lines, { x: 176, y: 66, scale, lineGap: 2.5 });
  return createCanvasTexture(context);
}

export function createNameBadge(person: Person) {
  const { file, columns, rows } = PHOTO_SHEETS[person.group];
  const uniforms = {
    sheet: { value: loadTexture(`/people/${file}.webp`, `/people/small/${file}.webp`) },
    cellOrigin: {
      value: new THREE.Vector2(
        (person.cell % columns) / columns,
        1 - (Math.floor(person.cell / columns) + 1) / rows,
      ),
    },
    cellSize: { value: new THREE.Vector2(1 / columns, 1 / rows) },
    ink: { value: new THREE.Color("#141a8c") },
    reveal: { value: 0 },
  };
  const card = new THREE.Mesh(cardGeometry, cardMaterial);
  card.castShadow = card.receiveShadow = true;
  const photo = new THREE.Mesh(
    photoGeometry,
    new THREE.ShaderMaterial({ uniforms, vertexShader: UV_VERTEX, fragmentShader: PHOTO_FRAGMENT }),
  );
  photo.position.set(0, 0.17, CARD.depth / 2 + 0.002);
  const name = new THREE.Mesh(
    nameGeometry,
    new THREE.MeshStandardMaterial({
      map: drawName(person.name),
      transparent: true,
      roughness: 0.6,
      depthWrite: false,
    }),
  );
  name.position.set(0, -0.455, CARD.depth / 2 + 0.003);
  const face = new THREE.Group();
  face.add(card, photo, name);
  return { face, uniforms };
}
