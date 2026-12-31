/**
 * One canvas, one renderer. Scenes draw into a linear HDR target, then the CRT pass puts them
 * behind the glass of the tube.
 */
import * as THREE from "three";
import { blurPass, brightPass, crtPass, seamPass } from "./postprocessing";
import { seamRows } from "./seam";
import { isCoarsePointer, view } from "./viewport";

const MAX_PIXEL_RATIO = isCoarsePointer ? 1.5 : 1.75;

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

const createTarget = (samples = 0, depthBuffer = true) =>
  new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples,
    depthBuffer,
    resolveDepthBuffer: false,
    generateMipmaps: false,
  });

const targets = {
  current: createTarget(4),
  next: createTarget(4),
  // The two inputs are already antialiased. The falling object still needs depth.
  joined: createTarget(),
  glowNear: createTarget(0, false),
  glowNearSwap: createTarget(0, false),
  glowFar: createTarget(0, false),
  glowFarSwap: createTarget(0, false),
};

/** Holds the last frame before the glass breaks, so the shards can carry it away. */
export const frozenFrame = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });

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

function drawShot(
  { scene, camera }: Shot,
  target: THREE.WebGLRenderTarget,
  start = 0,
  end = target.height,
) {
  matchAspect(camera);
  target.scissorTest = start > 0 || end < target.height;
  target.scissor.set(0, start, target.width, end - start);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
}

let quality = 1;

export function resizeRenderer() {
  const width = innerWidth;
  const height = innerHeight;
  const pixelRatio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
  if (width === view.width && height === view.height && pixelRatio === view.pixelRatio)
    return false;
  Object.assign(view, { width, height, pixelRatio, aspect: width / height });
  renderer.setDrawingBufferSize(width, height, pixelRatio);
  const canvas = renderer.domElement;
  crtPass.uniforms.resolution.value.set(canvas.width, canvas.height);
  crtPass.uniforms.cell.value = Math.max(2, Math.round(3 * pixelRatio));
  resizeBuffers(quality);
  return true;
}

/** Keep the output grid, HTML, scroll track and any in-flight shards intact. */
export function resizeBuffers(nextQuality: number) {
  quality = nextQuality;
  const { width, height, pixelRatio } = view;
  // Only apply the scene budget after sustained overload at native quality.
  const ratio =
    quality === 1
      ? pixelRatio
      : Math.min(pixelRatio, Math.sqrt(2_100_000 / (width * height))) * quality;
  const pixelWidth = Math.max(1, Math.round(width * ratio));
  const pixelHeight = Math.max(1, Math.round(height * ratio));
  for (const target of [targets.current, targets.next, targets.joined]) {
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
}

// Match the HDR scene format without allocating the second full-size scene at startup.
const warmup = createTarget(4);
warmup.setSize(32, 32);

/** Three's compileAsync also handles browsers without KHR_parallel_shader_compile. */
export function compile({ scene, camera }: Shot) {
  matchAspect(camera);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(warmup);
  try {
    const compiled = renderer.compileAsync(scene, camera);
    renderer.getContext().flush();
    return compiled;
  } finally {
    renderer.setRenderTarget(previous);
  }
}

function drawOverSeam({ scene, camera }: Shot) {
  matchAspect(camera);
  renderer.setRenderTarget(targets.joined);
  renderer.clearDepth();
  renderer.render(scene, camera);
}

/** Upload visible geometry and textures only. Leave the scene's visibility rules intact. */
export function prewarm(shot: Shot, seam = false) {
  const previous = renderer.getRenderTarget();
  try {
    if (seam) {
      // The second full-size target may not have been allocated yet.
      seamPass.uniforms.next.value = targets.current.texture;
      runPass(seamPass, warmup);
    }
    drawShot(shot, warmup);
  } finally {
    if (seam) seamPass.uniforms.next.value = targets.next.texture;
    renderer.setRenderTarget(previous);
  }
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
  let film = targets.current;
  if (transition) {
    const { rows, currentEnd, nextStart } = seamRows(
      view.height,
      targets.current.height,
      transition.progress,
    );
    drawShot(shot, targets.current, 0, currentEnd);
    drawShot(transition.next, targets.next, nextStart);
    seamPass.uniforms.progress.value = transition.progress;
    seamPass.uniforms.grid.value.set(Math.round(view.width / 14), rows);
    runPass(seamPass, targets.joined);
    if (transition.handover) {
      drawOverSeam(transition.handover);
    }
    film = targets.joined;
  } else {
    drawShot(shot, targets.current);
  }

  if (crtPass.uniforms.glow.value > 0) {
    brightPass.uniforms.source.value = film.texture;
    brightPass.uniforms.texel.value.set(
      1.3 / targets.glowNear.width,
      1.3 / targets.glowNear.height,
    );
    runPass(brightPass, targets.glowNear);
    blur(targets.glowNear, targets.glowNearSwap);
    blur(targets.glowFar, targets.glowFarSwap, targets.glowNear);
  }

  crtPass.uniforms.source.value = film.texture;
  // Size the capture only when taking a new one. Resizing erases the old texture.
  if (target === frozenFrame) {
    target.setSize(renderer.domElement.width, renderer.domElement.height);
  }
  runPass(crtPass, target);
}
