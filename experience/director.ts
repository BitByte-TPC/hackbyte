/** Decides which scenes are on screen, moves them along with the scroll, and draws them. */
import { glass } from "./core/glass";
import { hud } from "./core/hud";
import { present, renderer, type Shot } from "./core/renderer";
import { beat, sound } from "./core/sound";
import { pointer, view } from "./core/viewport";
import { clamp } from "./kit/math";
import { getScene } from "./scenes";
import { createHandover } from "./scenes/handover";
import { lenis } from "./scroll";
import { state } from "./state";
import { locate, type Chapter, type StoryPosition } from "./story";
import type { Anchor, SceneId, SceneModule, SectionId, Tone } from "./types";

let onScreen: SceneId[] = [];
let handover: ReturnType<typeof createHandover> | null = null;
let playedFall = false;
/** How far through its chapter the main scene is. The music follows it. */
let mainProgress = 0;
/** While two chapters share the screen, the pointer is this much higher or lower in the main one. */
let pointerShift = 0;

export const getHandover = () => (handover ??= createHandover());
export const isOnScreen = (scene: SceneId) => onScreen.includes(scene);
export const isTransitioning = () => onScreen.length > 1;

/** The last chapter turns light once the glass is gone. */
const getTone = ({ id, tone }: Chapter): Tone =>
  id === "out" && getScene("out").isBroken ? "light" : tone;

function setSection(section: SectionId, scene: SceneId) {
  state.section = section;
  state.scene = scene;
  hud.setSection(section);
  hud.toast(null);
  hud.label(null);
  hud.showPerson(null);
}

function enterScene(id: SceneId, section: SectionId) {
  if (id === "room") {
    getScene("room").setPurpose(section === "schedule" ? "schedule" : "hero");
  } else if (id === "lanyards" && section === "mentors") {
    getScene("lanyards").showGroup("Mentors", "chapter");
  }
  const scene: SceneModule = getScene(id);
  scene.enter?.();
}

/**
 * The hard cut: the signal tears, the scene swaps, the picture settles. With no strength nobody
 * should notice the swap.
 */
export function cutTo(section: SectionId, scene: SceneId, tone: Tone, strength: number) {
  if (state.section === section && state.scene === scene) {
    return;
  }
  const isPowerUp = state.scene === "boot" && scene === "room";
  if (!isPowerUp && strength > 0) {
    sound.play("cut");
  }
  glass.cut(strength);
  setSection(section, scene);
  onScreen = [scene];
  enterScene(scene, section);
  hud.setTone(tone);
  hud.setHeaderTone(tone);
  hud.setPanels([{ section, offset: 0 }]);
}

function setHidden(anchor: Anchor | undefined, hidden: boolean) {
  if (anchor?.hide) {
    anchor.hide.visible = !hidden;
  }
}

function showAnchors(...scenes: SceneModule[]) {
  for (const { departure, arrival } of scenes) {
    setHidden(departure, false);
    setHidden(arrival, false);
  }
}

/** One object falls from the first scene into the second, so both hide their own copy meanwhile. */
function getFallingObject(
  leaving: SceneId,
  from: SceneModule,
  to: SceneModule,
  transition: number,
  dt: number,
): Shot | null {
  if (!to.arrival) {
    return null;
  }
  setHidden(from.departure, true);
  setHidden(to.arrival, true);
  const falling = getHandover();
  falling.update(leaving, from, to, transition, dt);
  return falling;
}

function playFallOnce(transition: number) {
  if (transition === 0) {
    playedFall = false;
  } else if (!playedFall && transition > 0.1 && transition < 0.9) {
    playedFall = true;
    sound.play("fall");
  }
}

/** Brings the page in line with the chapters on screen: section, colours, text. */
function syncPage({ current, next, progress, transition }: StoryPosition) {
  const main = next && transition > 0.5 ? next : current;
  const chapters = next ? [current, next] : [current];
  if (state.section !== main.id) {
    setSection(main.id, main.scene);
  }
  for (const { id, scene } of chapters) {
    if (!isOnScreen(scene)) {
      enterScene(scene, id);
    }
  }
  onScreen = chapters.map(({ scene }) => scene);
  hud.setTone(getTone(main));
  hud.setHeaderTone(getTone(next && transition > 0.93 ? next : current));
  hud.setPanels(
    chapters.map(({ id }, i) => ({ section: id, offset: i === 0 ? -transition : 1 - transition })),
  );
  if (next && current.id === "mentors") {
    getScene("lanyards").release();
  }
  if (current.id === "hero") {
    hud.setHeroAway(progress > 0.08);
  }
}

/** Each scene thinks it fills the screen, so the pointer moves along with its picture. */
function updateShifted(
  scene: SceneModule,
  shift: number,
  progress: number,
  time: number,
  dt: number,
  presence: number,
) {
  const { easedY } = pointer;
  pointer.easedY += shift;
  scene.update(progress, time, dt, presence);
  pointer.easedY = easedY;
}

function drawTransition(
  { current, next, progress, transition }: StoryPosition & { next: Chapter },
  time: number,
  dt: number,
) {
  const from: SceneModule = getScene(current.scene);
  const to: SceneModule = getScene(next.scene);
  const fromShift = -2 * transition;
  const toShift = 2 * (1 - transition);
  pointerShift = transition > 0.5 ? toShift : fromShift;
  updateShifted(from, fromShift, progress, time, dt, 1);
  updateShifted(to, toShift, 0, time, dt, transition);
  if (next.id === "out") {
    glass.blendTowardsFull(transition);
  }
  glass.pulseGlow(beat.value);
  showAnchors(from, to);
  const falling = getFallingObject(current.scene, from, to, transition, dt);
  present(from, { next: to, progress: transition, handover: falling });
}

function drawStory(time: number, dt: number) {
  const position = locate(lenis.scroll);
  const { current, next, progress, transition } = position;
  syncPage(position);
  playFallOnce(transition);
  mainProgress = transition > 0.5 ? 0 : progress;
  if (next) {
    drawTransition({ ...position, next }, time, dt);
    return;
  }
  pointerShift = 0;
  const scene: SceneModule = getScene(current.scene);
  scene.update(progress, time, dt, 1);
  glass.pulseGlow(beat.value);
  showAnchors(scene);
  present(scene);
  drawOverlay(scene);
}

function drawOverlay({ overlay }: SceneModule) {
  if (overlay) {
    renderer.setRenderTarget(null);
    renderer.render(overlay.scene, overlay.camera);
  }
}

/** Everything that is not the story: the first monitor, the menu, and the other pages. */
function drawSingleScene(time: number, dt: number) {
  pointerShift = 0;
  let progress = 0;
  if (state.section === "schedule") {
    getScene("room").setDay(hud.getCurrentDay());
  } else if (state.section === "photos") {
    progress = clamp(lenis.scroll / Math.max(1, lenis.limit));
    hud.setPhotosEnded(progress > 0.93);
  } else if (state.section === "sponsor" || state.section === "shelf") {
    progress = lenis.scroll / view.height;
  }
  mainProgress = progress;
  const scene: SceneModule = getScene(state.scene);
  scene.update(progress, time, dt, 1);
  if (state.section === "sponsor" || state.section === "shelf") {
    hud.setTextScroll(lenis.scroll);
  }
  present(scene);
}

export const director = {
  draw(time: number, dt: number) {
    const isBroken = state.scene === "out" && getScene("out").isBroken;
    const musicScene = state.section === "schedule" ? "schedule" : state.scene;
    sound.tick(musicScene, mainProgress, isBroken);

    glass.tick(time, dt);
    glass.setAmount(1);
    const isStory = state.page === "home" && state.inStory && state.section !== "menu";
    if (isStory) {
      drawStory(time, dt);
    } else {
      drawSingleScene(time, dt);
    }
    hud.setHot(
      !pointer.overControl && director.isHot(pointer.easedX, pointer.easedY + pointerShift),
    );
  },

  isHot(x: number, y: number) {
    const scene: SceneModule = getScene(state.scene);
    return scene.isHot?.(x, y) ?? false;
  },

  click(x: number, y: number) {
    const scene: SceneModule = getScene(state.scene);
    scene.click?.(x, y + pointerShift);
  },
};
