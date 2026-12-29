/** Models and textures. The models are loaded once, before the first scene that has a ghost. */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { download } from "../core/download";
import { loadDisplayFont } from "../core/fonts";
import { renderer } from "../core/renderer";

interface Assets {
  ghost: GLTF;
  /**
   * A light, unrigged ghost for the team photo. Clone the whole mesh: the compressed vertices only
   * make sense together with its scale.
   */
  crowdGhost: THREE.Mesh;
}

export const assets = {} as Assets;

const textures = new Map<string, THREE.Texture>();

async function showImage(texture: THREE.Texture, src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  URL.revokeObjectURL(src);
  // The preview was smaller, and a texture cannot change its size once it is on the graphics card.
  texture.dispose();
  texture.image = image;
  texture.needsUpdate = true;
  renderer.initTexture(texture);
}

/** Shows the small preview until the real picture is there. */
async function fillTexture(texture: THREE.Texture, url: string, preview: string) {
  let isComplete = false;
  const showPreview = async () => {
    const isBuiltIn = preview.startsWith("data:");
    const src = isBuiltIn ? preview : URL.createObjectURL(await download(preview, "preview"));
    if (!isComplete) {
      await showImage(texture, src);
    }
  };
  const previewed = showPreview();
  const file = await download(url, "picture");
  isComplete = true;
  await previewed;
  await showImage(texture, URL.createObjectURL(file));
}

export function loadTexture(url: string, preview: string) {
  let texture = textures.get(url);
  if (!texture) {
    texture = new THREE.Texture();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    textures.set(url, texture);
    fillTexture(texture, url, preview).catch((error) =>
      console.error(`The picture ${url} is missing.`, error),
    );
  }
  return texture;
}

/**
 * The ghost comes zipped, because not every host compresses models on the way. A server may unzip
 * it by itself, and an old browser may not be able to.
 */
async function downloadGhost(onProgress: (share: number) => void) {
  if (!("DecompressionStream" in window)) {
    return (await download("/models/ghost.glb", "model", onProgress)).arrayBuffer();
  }
  const file = await download("/models/ghost.glb.gz", "model", onProgress);
  const [first, second] = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const isZipped = first === 0x1f && second === 0x8b;
  if (!isZipped) {
    return file.arrayBuffer();
  }
  const unzipped = file.stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(unzipped).arrayBuffer();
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
  const parse = (data: ArrayBuffer) => loader.parseAsync(data, "");
  const [ghost, crowd] = await Promise.all([
    downloadGhost(onProgress).then(parse),
    download("/models/crowd.glb", "model")
      .then((file) => file.arrayBuffer())
      .then(parse),
    loadDisplayFont(),
  ]);
  Object.assign(assets, { ghost, crowdGhost: findMesh(crowd, "mid") });
}
