/**
 * One canvas, one renderer. Scenes draw into a linear HDR target, then the CRT pass puts them
 * behind the glass of the tube.
 */
import * as THREE from "three";
import { blurPass, brightPass, crtPass, seamPass } from "./postprocessing";
import { isCoarsePointer, view } from "./viewport";

const MAX_PIXEL_RATIO = isCoarsePointer ? 1.5 : 1.75;
const MIN_QUALITY = 0.5;

export interface Shot {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
}

export const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById("stage") as HTMLCanvasElement,
  antialias: false,
  powerPreference: "high-performance",
  stencil: false,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;

const createTarget = (samples = 0) =>
  new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples,
    generateMipmaps: false,
  });

const targets = {
  current: createTarget(4),
  next: createTarget(4),
  joined: createTarget(4),
  glowNear: createTarget(),
  glowNearSwap: createTarget(),
  glowFar: createTarget(),
  glowFarSwap: createTarget(),
};

/** Holds the last frame before the glass breaks, so the shards can carry it away. */
export const frozenFrame = new THREE.WebGLRenderTarget(4, 4);

seamPass.uniforms.current.value = targets.current.texture;
seamPass.uniforms.next.value = targets.next.texture;
crtPass.uniforms.glowNear.value = targets.glowNear.texture;
crtPass.uniforms.glowFar.value = targets.glowFar.texture;

// One triangle that covers the screen.
const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const passMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(
  new THREE.BufferGeometry(),
);
passMesh.geometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
);
passMesh.frustumCulled = false;
const passScene = new THREE.Scene();
passScene.add(passMesh);

function runPass(pass: { material: THREE.ShaderMaterial }, target: THREE.WebGLRenderTarget | null) {
  passMesh.material = pass.material;
  renderer.setRenderTarget(target);
  renderer.render(passScene, passCamera);
}

function matchAspect(camera: THREE.PerspectiveCamera) {
  if (camera.aspect !== view.aspect) {
    camera.aspect = view.aspect;
    camera.updateProjectionMatrix();
  }
}

function drawShot({ scene, camera }: Shot, target: THREE.WebGLRenderTarget) {
  matchAspect(camera);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
}

let quality = 1;

/** Drops the internal resolution one step. Returns false once there is nothing left to drop. */
export function lowerQuality() {
  if (quality <= MIN_QUALITY) {
    return false;
  }
  quality *= 0.8;
  return true;
}

export function resizeRenderer() {
  const width = innerWidth;
  const height = innerHeight;
  const pixelRatio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO) * quality;
  Object.assign(view, { width, height, pixelRatio, aspect: width / height });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);

  const pixelWidth = Math.round(width * pixelRatio);
  const pixelHeight = Math.round(height * pixelRatio);
  for (const target of [targets.current, targets.next, targets.joined, frozenFrame]) {
    target.setSize(pixelWidth, pixelHeight);
  }
  const setFraction = (target: THREE.WebGLRenderTarget, divisor: number) =>
    target.setSize(
      Math.max(2, Math.floor(pixelWidth / divisor)),
      Math.max(2, Math.floor(pixelHeight / divisor)),
    );
  setFraction(targets.glowNear, 4);
  setFraction(targets.glowNearSwap, 4);
  setFraction(targets.glowFar, 16);
  setFraction(targets.glowFarSwap, 16);

  crtPass.uniforms.resolution.value.set(pixelWidth, pixelHeight);
  crtPass.uniforms.cell.value = Math.max(2, Math.round(3 * pixelRatio));
}

/** Compiles a scene's shaders without blocking the page, where the browser can do that. */
export function compile({ scene, camera }: Shot) {
  matchAspect(camera);
  renderer.setRenderTarget(targets.next);
  const compiled = renderer.compileAsync(scene, camera);
  // While nothing is being drawn, the browser may sit on this work for a second before it starts.
  renderer.getContext().flush();
  return compiled;
}

/**
 * Draws a scene once, off screen, with everything visible. The first draw uploads textures, so it
 * should happen before anyone scrolls there.
 */
export function prewarm(shot: Shot) {
  const saved: [THREE.Object3D, boolean, boolean][] = [];
  shot.scene.traverse((object) => {
    if (object instanceof THREE.Light) {
      return;
    }
    saved.push([object, object.visible, object.frustumCulled]);
    object.visible = true;
    object.frustumCulled = false;
  });
  drawShot(shot, targets.next);
  for (const [object, visible, frustumCulled] of saved) {
    object.visible = visible;
    object.frustumCulled = frustumCulled;
  }
}

function drawOverSeam({ scene, camera }: Shot) {
  matchAspect(camera);
  renderer.setRenderTarget(targets.joined);
  renderer.clearDepth();
  renderer.render(scene, camera);
}

export function prewarmSeam(handover: Shot) {
  runPass(seamPass, targets.joined);
  drawOverSeam(handover);
}

function blur(target: THREE.WebGLRenderTarget, swap: THREE.WebGLRenderTarget, source = target) {
  const { source: input, direction } = blurPass.uniforms;
  input.value = source.texture;
  direction.value.set(1 / target.width, 0);
  runPass(blurPass, swap);
  input.value = swap.texture;
  direction.value.set(0, 1 / target.height);
  runPass(blurPass, target);
}

export interface Transition {
  /** The chapter that is scrolling in. */
  next: Shot;
  /** How far it has come, 0 to 1. */
  progress: number;
  /** The object that falls from one chapter into the other, drawn over the seam. */
  handover: Shot | null;
}

/** Draws one finished frame to the screen, or into `target`. */
export function present(
  shot: Shot,
  transition: Transition | null = null,
  target: THREE.WebGLRenderTarget | null = null,
) {
  drawShot(shot, targets.current);
  let film = targets.current;
  if (transition) {
    drawShot(transition.next, targets.next);
    seamPass.uniforms.progress.value = transition.progress;
    seamPass.uniforms.grid.value.set(Math.round(view.width / 14), Math.round(view.height / 14));
    runPass(seamPass, targets.joined);
    if (transition.handover) {
      drawOverSeam(transition.handover);
    }
    film = targets.joined;
  }

  brightPass.uniforms.source.value = film.texture;
  brightPass.uniforms.texel.value.set(1.3 / targets.glowNear.width, 1.3 / targets.glowNear.height);
  runPass(brightPass, targets.glowNear);
  blur(targets.glowNear, targets.glowNearSwap);
  blur(targets.glowFar, targets.glowFarSwap, targets.glowNear);

  crtPass.uniforms.source.value = film.texture;
  runPass(crtPass, target);
}
