/** Models and outlines. Everything here is loaded once, before the first scene is built. */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { loadDisplayFont } from "../core/fonts";

type Ring = [number, number][];
/** An outer ring followed by its holes. */
export type Outline = Ring[];

interface Outlines {
  ghost: Record<"chrome" | "green" | "face" | "white", Outline[]>;
  pins: Record<string, { aspect: number; outline: Outline[]; print: Outline[] }>;
}

interface Assets {
  ghost: GLTF;
  /** A light, unrigged ghost for the team photo. */
  /** Clone the whole mesh: the compressed vertices only make sense together with its scale. */
  crowdGhost: THREE.Mesh;
  outlines: Outlines;
}

export const assets = {} as Assets;

const textureLoader = new THREE.TextureLoader();
const textures = new Map<string, THREE.Texture>();

export function loadTexture(url: string) {
  let texture = textures.get(url);
  if (!texture) {
    texture = textureLoader.load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    textures.set(url, texture);
  }
  return texture;
}

async function loadOutlines(): Promise<Outlines> {
  const response = await fetch("/models/outlines.json");
  if (!response.ok) {
    throw new Error(`outlines.json answered ${response.status}`);
  }
  return response.json();
}

function findMesh(gltf: GLTF, name: string) {
  const mesh = gltf.scene.getObjectByName(name);
  if (!(mesh instanceof THREE.Mesh)) {
    throw new Error(`Model has no mesh called "${name}"`);
  }
  return mesh;
}

export async function loadAssets(onProgress: (share: number) => void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let done = 0;
  const track = async <T>(job: Promise<T>) => {
    const result = await job;
    done += 1;
    onProgress(done / 4);
    return result;
  };
  const [ghost, crowd, outlines] = await Promise.all([
    track(loader.loadAsync("/models/ghost.glb")),
    track(loader.loadAsync("/models/crowd.glb")),
    track(loadOutlines()),
    track(loadDisplayFont()),
  ]);
  Object.assign(assets, { ghost, crowdGhost: findMesh(crowd, "mid"), outlines });
}
