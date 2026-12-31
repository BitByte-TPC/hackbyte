import { autoplay } from "./autoplay";
import { resizeBuffers } from "./core/renderer";
import { createFrameMonitor } from "./core/quality";
import { motion } from "./core/motion";
import { pointer } from "./core/viewport";
import { director } from "./director";
import { damp } from "./kit/math";
import { lenis, steps } from "./scroll";
import { prepareNext } from "./warmup";

const MAX_STEP_SECONDS = 0.05;
const monitor = createFrameMonitor();
/** Drives everything that moves by itself, like noise and flicker. It stops with less motion. */
let clock = 0;

function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const quality = monitor.quality;
  const frameMs = monitor.tick(now);
  if (quality !== monitor.quality) resizeBuffers(monitor.quality);
  const dt = Math.min(MAX_STEP_SECONDS, frameMs / 1000);

  autoplay.update(dt);
  steps.settle(now);
  lenis.raf(now);
  pointer.easedX = damp(pointer.easedX, pointer.x, 9, dt);
  pointer.easedY = damp(pointer.easedY, pointer.y, 9, dt);
  if (!motion.isReduced) {
    clock += dt;
  }
  director.draw(clock, dt);
  prepareNext();
}

export function startLoop() {
  document.addEventListener("visibilitychange", () => {
    monitor.reset();
    lenis.time = 0;
    steps.clearPending();
  });
  requestAnimationFrame(frame);
}
