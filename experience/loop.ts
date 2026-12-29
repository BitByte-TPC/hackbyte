import { autoplay } from "./autoplay";
import { lowerQuality } from "./core/renderer";
import { motion } from "./core/motion";
import { pointer } from "./core/viewport";
import { director } from "./director";
import { damp } from "./kit/math";
import { layout } from "./layout";
import { lenis, steps } from "./scroll";

const MAX_STEP_SECONDS = 0.05;
/** A frame that takes longer than this counts as slow. Below 37 frames a second. */
const SLOW_FRAME_MS = 27;
/** Longer gaps mean the tab was in the background, not that the machine is slow. */
const PAUSE_MS = 200;

let lastFrame = 0;
/** Drives everything that moves by itself, like noise and flicker. It stops with less motion. */
let clock = 0;
/** Share of recent frames that were slow. */
let slowness = 0;

/** Draws fewer pixels when the machine cannot keep up. */
function watchFrameRate(frameMs: number, dt: number) {
  const isSlow = frameMs > SLOW_FRAME_MS && frameMs < PAUSE_MS;
  slowness = damp(slowness, isSlow ? 1 : 0, 0.5, dt);
  if (slowness > 0.7) {
    slowness = 0;
    if (lowerQuality()) {
      layout();
    }
  }
}

function frame(now: number) {
  requestAnimationFrame(frame);
  const frameMs = lastFrame ? now - lastFrame : 16;
  const dt = Math.min(MAX_STEP_SECONDS, frameMs / 1000);
  lastFrame = now;

  autoplay.update(dt);
  steps.settle(now);
  lenis.raf(now);
  pointer.easedX = damp(pointer.easedX, pointer.x, 9, dt);
  pointer.easedY = damp(pointer.easedY, pointer.y, 9, dt);
  watchFrameRate(frameMs, dt);
  if (!motion.isReduced) {
    clock += dt;
  }
  director.draw(clock, dt);
}

export const startLoop = () => requestAnimationFrame(frame);
