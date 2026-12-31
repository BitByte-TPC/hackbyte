import { PRIZES } from "@/content/site";
import { SPONSORS } from "@/content/sponsors";
import { compile, prewarm } from "./core/renderer";
import { getHandover, isOnScreen, isTransitioning } from "./director";
import { preparePin } from "./kit/badges";
import { getScene } from "./scenes";
import { lenis, steps } from "./scroll";
import { state } from "./state";
import { CHAPTERS } from "./story";
import type { SceneId } from "./types";

type Job = SceneId | "seam" | "outside";
const progress = new Map<Job, "built" | "compiled" | "ready">();
let destination = "";
let queue: Job[] = [];
let busy = false;
let idleAfter = 0;
let menuAfter = 0;
let nextPrize = 0;

export function pauseWarmup() {
  idleAfter = performance.now() + 180;
}

function likelyScenes(id: SceneId): Job[] {
  if (id === "menu") return ["photos", "shelf", "lanyards", "room", "phone"];
  if (id === "shelf") return ["sponsor", "menu"];
  if (id === "sponsor") return ["shelf", "lid", "menu"];
  if (state.page !== "home") return ["menu"];
  const index = id === "boot" ? 0 : CHAPTERS.findIndex((chapter) => chapter.scene === id);
  const jobs: Job[] = [];
  if (CHAPTERS[index + 1]) jobs.push(CHAPTERS[index + 1].scene);
  if (id === "out" || id === "ouija") jobs.push("outside");
  jobs.push("seam");
  if (index > 0) jobs.push(CHAPTERS[index - 1].scene);
  if (id === "lid") jobs.push("shelf", "sponsor");
  jobs.push("menu");
  return jobs;
}

function canPrepare() {
  const now = performance.now();
  return (
    !document.hidden &&
    !isTransitioning() &&
    !steps.isMoving &&
    !lenis.isScrolling &&
    now >= idleAfter &&
    (queue[0] !== "menu" || now >= menuAfter) &&
    (state.scene !== "boot" || !getScene("boot").isOn)
  );
}

/** One build, compile or upload per idle slot. Recheck the route and visibility
 * before each stage, including after asynchronous shader compilation. */
async function advance(id: Job) {
  if (id === "outside" ? getScene("out").isBroken : id !== "seam" && isOnScreen(id)) {
    progress.set(id, "ready");
    return;
  }
  // A cabinet builds ten extruded pins. Spread those over separate idle slots.
  if (id === "claw" && nextPrize < PRIZES.length) {
    preparePin(PRIZES[nextPrize++].pin);
    return;
  }
  const shot =
    id === "seam" ? getHandover() : id === "outside" ? getScene("out").secondSet : getScene(id);
  const stage = progress.get(id);
  if (!stage) {
    if (id === "lanyards") getScene(id).showGroup("Mentors", "chapter");
    // An empty sponsor page only compiles the wall. Include the sticker and
    // a pin to start linking their materials before the landing animation.
    if (id === "sponsor") {
      const sample = SPONSORS.find((s) => PRIZES.some((prize) => prize.sponsor === s.name));
      if (sample) getScene(id).show(sample);
    }
    progress.set(id, "built");
  } else if (stage === "built") {
    await compile(shot);
    progress.set(id, "compiled");
  } else {
    prewarm(shot, id === "seam");
    progress.set(id, "ready");
  }
}

const route = () => `${state.page}:${state.scene}`;

export function prepareNext() {
  if (!state.isReady || busy) return;
  if (destination !== route()) {
    destination = route();
    menuAfter = performance.now() + 1500;
    progress.set(state.scene, "ready");
    queue = likelyScenes(state.scene);
  }
  if (steps.isMoving || isTransitioning()) {
    // Leave room for the first landing frames, including the end of the rain.
    pauseWarmup();
    return;
  }
  while (queue.length && progress.get(queue[0]) === "ready") queue.shift();
  if (!queue.length || !canPrepare()) return;

  busy = true;
  const run = (deadline?: IdleDeadline) => {
    const id = queue[0];
    if (destination !== route() || !canPrepare() || (deadline && deadline.timeRemaining() < 4)) {
      busy = false;
      return;
    }
    advance(id)
      .catch((error) => {
        progress.set(id, "ready");
        console.error(`Could not prepare ${id}.`, error);
      })
      .finally(() => {
        busy = false;
      });
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run);
  else setTimeout(run, 0);
}
