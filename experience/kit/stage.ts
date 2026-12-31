/** The empty set every scene starts from: background, reflections, camera, lights. */
import * as THREE from "three";
import { renderer } from "../core/renderer";
import { COLORS } from "./materials";

type Vector = [x: number, y: number, z: number];

const environments = new Map<string, THREE.Texture>();
let dynamicSun: THREE.DirectionalLight | undefined;

/**
 * A photographer's black room with strip lights. This is what every glossy thing reflects.
 * `strip` is the colour of the one coloured light.
 */
function getEnvironment(strip: string) {
  const cached = environments.get(strip);
  if (cached) {
    return cached;
  }
  const room = new THREE.Scene();
  const addPanel = (position: Vector, size: Vector, color: string, brightness: number) => {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(brightness),
        side: THREE.DoubleSide,
      }),
    );
    panel.position.set(...position);
    room.add(panel);
  };
  addPanel([0, 0, 0], [20, 14, 20], "#15161c", 1);
  addPanel([-4, 6.4, 3], [6, 0.1, 5], "#f4f7ff", 7);
  addPanel([-9, 2, 3], [0.1, 7, 2.2], "#ffffff", 6);
  addPanel([9, 1, 0], [0.1, 9, 1.6], "#dfe6ff", 6);
  addPanel([6, 0, -9], [1.4, 9, 0.1], strip, 5);
  addPanel([0, 3, 9.5], [7, 1.2, 0.1], "#ffffff", 2.4);
  addPanel([0, -6.9, 0], [20, 0.1, 20], "#050507", 1);

  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.025);
  generator.dispose();
  environments.set(strip, texture);
  return texture;
}

export function createStage(
  background: THREE.ColorRepresentation | null,
  reflections: number,
  strip: string = COLORS.mint,
) {
  const scene = new THREE.Scene();
  scene.background = background === null ? null : new THREE.Color(background);
  scene.environment = getEnvironment(strip);
  scene.environmentIntensity = reflections;
  return scene;
}

export function createCamera(fov: number, position: Vector, target: Vector) {
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 120);
  camera.position.set(...position);
  camera.lookAt(...target);
  return camera;
}

interface SunOptions {
  color: THREE.ColorRepresentation;
  intensity: number;
  from: Vector;
  to?: Vector;
  /** Half the width of the area that gets shadows. No shadows without it. */
  shadowArea?: number;
}

export function addSun(
  scene: THREE.Scene,
  { color, intensity, from, to = [0, 0, 0], shadowArea }: SunOptions,
) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...from);
  light.target.position.set(...to);
  scene.add(light, light.target);
  if (shadowArea) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.radius = 5;
    Object.assign(light.shadow.camera, {
      left: -shadowArea,
      right: shadowArea,
      top: shadowArea,
      bottom: -shadowArea,
      near: 0.1,
      far: 40,
    });
    // Each stage has one shadow-casting sun. Three clears and redraws it before
    // shading that stage, even when two stages are joined. Reuse the first
    // dynamic sun's storage; the monitor's cached shadow must stay separate.
    scene.onBeforeRender = () => {
      if (!light.shadow.autoUpdate || light.shadow.map) return;
      if (dynamicSun?.shadow.map) {
        light.shadow.map = dynamicSun.shadow.map;
        light.shadow.camera.updateProjectionMatrix();
      } else {
        dynamicSun = light;
      }
    };
  }
  return light;
}

export function addPointLight(
  parent: THREE.Object3D,
  color: THREE.ColorRepresentation,
  [intensity, distance, decay]: [number, number, number],
  position: Vector = [0, 0, 0],
) {
  const light = new THREE.PointLight(color, intensity, distance, decay);
  light.position.set(...position);
  parent.add(light);
  return light;
}

/** A flat floor that catches shadows. */
export function createFloor(size: number, material: THREE.Material) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  return floor;
}

const raycaster = new THREE.Raycaster();
const rayOrigin = new THREE.Vector2();

/** The ray under a pointer position. */
export function rayFrom(x: number, y: number, camera: THREE.Camera) {
  raycaster.setFromCamera(rayOrigin.set(x, y), camera);
  return raycaster.ray;
}

/** What is under a pointer position, nearest first. */
export function hitTest(x: number, y: number, camera: THREE.Camera, objects: THREE.Object3D[]) {
  raycaster.setFromCamera(rayOrigin.set(x, y), camera);
  return raycaster.intersectObjects(objects, true);
}

/** Which of `roots` a hit object belongs to. */
export function findRoot<T extends THREE.Object3D>(object: THREE.Object3D | undefined, roots: T[]) {
  let current: THREE.Object3D | null = object ?? null;
  while (current && !roots.includes(current as T)) {
    current = current.parent;
  }
  return current as T | null;
}
