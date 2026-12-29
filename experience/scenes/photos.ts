/** Last year, floating in the dark. Point at a photo to bring its colour back. */
import * as THREE from "three";
import { PHOTO_COUNT } from "@/content/site";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { loadTexture } from "../kit/assets";
import { clamp, damp } from "../kit/math";
import { createCamera, createStage, hitTest } from "../kit/stage";

const SPACING = 3.1;
const START = 5.6;

const VERTEX = /* glsl */ `
  uniform float time, reveal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += (1.0 - reveal) * sin(p.x * 0.9 + time * 0.7) * 0.10 - p.x * p.x * 0.035;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D photo;
  uniform float reveal, visibility;
  varying vec2 vUv;

  void main() {
    // Green halftone dots, until a circle of the real photo opens up over them.
    vec2 grid = vec2(150.0, 84.5);
    vec2 cell = (floor(vUv * grid) + 0.5) / grid;
    float light = dot(texture2D(photo, cell).rgb, vec3(0.3, 0.59, 0.11));
    light = smoothstep(0.02, 0.55, light);
    float fromCentre = length(fract(vUv * grid) - 0.5);
    float dot_ = 1.0 - smoothstep(light * 0.62, light * 0.62 + 0.12, fromCentre);
    vec3 halftone = mix(vec3(0.012, 0.045, 0.024), vec3(0.16, 0.92, 0.32), dot_);

    float radius = length((vUv - 0.5) * vec2(1.77, 1.0));
    float covered = smoothstep(reveal * 1.5 - 0.12, reveal * 1.5 + 0.001, radius);
    vec3 colour = mix(texture2D(photo, vUv).rgb, halftone, covered);
    gl_FragColor = vec4(colour * visibility, visibility);
  }
`;

function createPhoto(index: number) {
  const file = String(index + 1).padStart(2, "0");
  const uniforms = {
    photo: { value: loadTexture(`/photos/${file}.webp`, `/photos/small/${file}.webp`) },
    reveal: { value: 0 },
    visibility: { value: 1 },
    time: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 1.97, 24, 1),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    }),
  );
  const side = index % 2 ? 1 : -1;
  const wobble = Math.sin(index * 2.1);
  const x = side * (1.62 + 0.55 * Math.abs(wobble));
  mesh.position.set(x, 0.3 + wobble * 0.5, -index * SPACING);
  mesh.rotation.y = -side * 0.34;
  return { mesh, uniforms, x };
}

export function createPhotos() {
  const scene = createStage("#030405", 0.3);
  const camera = createCamera(38, [0, 0, 6], [0, 0, 0]);
  const photos = Array.from({ length: PHOTO_COUNT }, (_, i) => createPhoto(i));
  const meshes = photos.map(({ mesh }) => mesh);
  scene.add(...meshes);
  let hovered: THREE.Object3D | null = null;
  let z = START;

  return {
    scene,
    camera,

    enter() {
      z = START;
    },

    isHot: () => hovered !== null,

    click() {
      if (hovered) {
        sound.play("shutter");
      }
    },

    update(progress: number, time: number, dt: number) {
      z = damp(z, START - progress * ((PHOTO_COUNT - 1) * SPACING + 0.2), 6, dt);
      camera.position.set(pointer.easedX * 0.5, pointer.easedY * 0.3, z);
      camera.rotation.set(0, -pointer.easedX * 0.05, 0);

      const next = hitTest(pointer.easedX, pointer.easedY, camera, meshes)[0]?.object ?? null;
      if (next !== hovered) {
        hovered = next;
        if (next) {
          sound.play("tick");
        }
      }
      photos.forEach(({ mesh, uniforms, x }, i) => {
        const distance = z - mesh.position.z;
        const isClose = distance > 2.4 && distance < 6.2;
        mesh.visible = distance > 0.3;
        mesh.position.x = x * (isPortrait() ? 0.38 : 1);
        uniforms.time.value = time + i;
        uniforms.visibility.value = clamp(1.2 - distance / 22) * clamp((distance - 1.7) * 0.9);
        const reveal = mesh === hovered || isClose ? 1 : 0;
        uniforms.reveal.value = damp(uniforms.reveal.value, reveal, 3.2, dt);
      });
    },
  };
}
