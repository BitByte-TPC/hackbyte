/** Plays the story like a film. Any wheel, touch, click or key gives control back. */
import { PRIZES } from "@/content/site";
import { hud } from "./core/hud";
import { view } from "./core/viewport";
import { getScene } from "./scenes";
import { lenis, steps } from "./scroll";
import { state } from "./state";
import { rests } from "./story";
import type { ChapterId } from "./types";

/**
 * Seconds of rest at each stop, counted from the moment the page stands still. Long enough to read
 * the text and see the scene finish, no longer.
 */
const REST_SECONDS: Record<ChapterId, number> = {
  hero: 0.9,
  swarm: 0.7,
  hours: 0.7,
  prizes: 5,
  sponsors: 1.3,
  mentors: 2,
  ask: 4.4,
  out: 2.6,
};
/** The first step comes almost at once, as an answer to the button. */
const FIRST_REST_SECONDS = 0.2;

/** What happens by itself, this many seconds into the rest. */
const CUES: Partial<Record<ChapterId, [seconds: number, action: () => void][]>> = {
  prizes: [[0.15, () => getScene("claw").pick(Math.floor(Math.random() * PRIZES.length))]],
  out: [0.4, 1.1, 1.8].map((seconds) => [seconds, () => getScene("out").hit()]),
};

/** Screens per second on the pages that scroll freely. Some fit on one screen. */
const PAGE_SPEED = { photos: 0.4, schedule: 0.16, shelf: 0.24, sponsor: 0.16, crew: 0, contact: 0 };

let isPlaying = false;
let rested = 0;

function playStory(dt: number) {
  if (steps.isMoving) {
    rested = 0;
    return;
  }
  const current = steps.getCurrent();
  const { id } = rests[current].chapter;
  const before = rested;
  rested += dt;
  for (const [seconds, action] of CUES[id] ?? []) {
    if (before < seconds && rested >= seconds) {
      action();
    }
  }
  if (rested < REST_SECONDS[id]) {
    return;
  }
  if (current < rests.length - 1) {
    steps.go(1);
    // With less motion a step is over before the next frame could notice it.
    rested = 0;
  } else {
    autoplay.stop();
  }
}

function playPage(speed: number, dt: number) {
  const { limit } = lenis;
  const target = Math.min(limit, lenis.scroll + speed * view.height * dt);
  lenis.scrollTo(target, { immediate: true, force: true });
  if (target >= limit) {
    autoplay.stop();
  }
}

export const autoplay = {
  get isPlaying() {
    return isPlaying;
  },

  start() {
    isPlaying = true;
    const isAtStart = state.page === "home" && steps.getCurrent() === 0;
    rested = isAtStart ? REST_SECONDS.hero - FIRST_REST_SECONDS : 0;
    hud.setAutoplay(true);
  },

  stop() {
    if (isPlaying) {
      isPlaying = false;
      hud.setAutoplay(false);
    }
  },

  update(dt: number) {
    if (!isPlaying) {
      return;
    }
    if (state.page === "home") {
      playStory(dt);
    } else {
      playPage(PAGE_SPEED[state.page], dt);
    }
  },
};
