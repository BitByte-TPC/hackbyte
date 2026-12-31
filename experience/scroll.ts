/** Smooth scrolling, and the steps that carry the visitor through the story. */
import Lenis from "lenis";
import { createGestureDetector, createStepBuffer } from "./core/gesture";
import { motion } from "./core/motion";
import { easeInOutCubic } from "./kit/math";
import { getScene } from "./scenes";
import { scrollsInSteps } from "./state";
import { findNearestRest, rests } from "./story";

/** Seconds one step takes. Automatic scrolling moves at the same speed as a hand does. */
const STEP_SECONDS = { betweenKeys: 0.95, insideChapter: 1.05, betweenChapters: 1.5, settle: 0.6 };
/** Lets the last events of a gesture die out before the next step may start. */
const COOLDOWN_MS = 90;
/** Time between two hits on the glass when someone keeps scrolling at the end. */
const HIT_COOLDOWN_MS = 520;
const SETTLE_AFTER_MS = 260;

export const lenis = new Lenis({
  autoRaf: false,
  virtualScroll: () => !scrollsInSteps(),
});
motion.onChange((isReduced) => {
  lenis.options.lerp = isReduced ? 1 : 0.11;
});
lenis.stop();
history.scrollRestoration = "manual";

let isNewGesture = createGestureDetector();
const buffer = createStepBuffer();
let isMoving = false;
let movesUntil = 0;
let readyAt = 0;
/** Set by a jump to a point that is not a resting place, so nothing pulls the page away from it. */
let isParked = false;
let stillAt = 0;
let stillSince = 0;

export function jumpTo(y: number, { park = false } = {}) {
  steps.cancel();
  isParked = park;
  lenis.scrollTo(y, { immediate: true, force: true });
  scrollTo(0, y);
}

function moveTo(index: number, seconds: number) {
  isMoving = true;
  isParked = false;
  const duration = motion.isReduced ? 0.01 : seconds;
  movesUntil = performance.now() + duration * 1000;
  lenis.scrollTo(rests[index].y, {
    duration,
    easing: easeInOutCubic,
    lock: true,
    force: true,
    onComplete: () => {
      isMoving = false;
      readyAt = performance.now() + COOLDOWN_MS;
    },
  });
}

function getStepSeconds(from: number, to: number) {
  const chapter = rests[from].chapter;
  if (chapter !== rests[to].chapter) {
    return STEP_SECONDS.betweenChapters;
  }
  return chapter.id === "hours" ? STEP_SECONDS.betweenKeys : STEP_SECONDS.insideChapter;
}

export const steps = {
  get isMoving() {
    return isMoving;
  },

  getCurrent: () => findNearestRest(lenis.scroll),

  clearPending() {
    buffer.clear();
    isNewGesture = createGestureDetector();
  },

  cancel() {
    steps.clearPending();
    isMoving = false;
    movesUntil = readyAt = 0;
  },

  go(direction: 1 | -1, allowQueue = true) {
    const now = performance.now();
    if (isMoving || now < readyAt) {
      // The longer glass-hit cooldown never buffers another hit.
      if (allowQueue && movesUntil > 0) {
        buffer.offer(direction, now, movesUntil);
      }
      return;
    }
    buffer.clear();
    const from = steps.getCurrent();
    const to = from + direction;
    if (rests[to]) {
      moveTo(to, getStepSeconds(from, to));
    } else if (direction > 0) {
      // There is nothing below the last chapter, so scrolling on hits the glass.
      getScene("out").hit();
      movesUntil = 0;
      readyAt = now + HIT_COOLDOWN_MS;
    }
  },

  pushWheel(delta: number, stamp: number) {
    const canStep = !isMoving || buffer.canQueue(performance.now(), movesUntil);
    if (isNewGesture(delta, stamp, canStep)) {
      steps.go(delta > 0 ? 1 : -1);
    }
  },

  /** After the scrollbar was dragged to somewhere in between: ease to the nearest resting place. */
  settle(now: number) {
    if (isMoving && !lenis.isLocked) {
      steps.cancel();
    }
    if (!isMoving && scrollsInSteps() && now >= readyAt) {
      const queued = buffer.take(now);
      if (queued) steps.go(queued);
    }
    const { scroll } = lenis;
    if (isMoving || isParked || !scrollsInSteps() || Math.abs(scroll - stillAt) > 0.5) {
      stillAt = scroll;
      stillSince = now;
      return;
    }
    const nearest = steps.getCurrent();
    if (now - stillSince > SETTLE_AFTER_MS && Math.abs(rests[nearest].y - scroll) > 2) {
      moveTo(nearest, STEP_SECONDS.settle);
    }
  },
};
