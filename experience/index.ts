/** The 3D site. components/Experience.tsx loads this once the page itself is on screen. */
import * as THREE from "three";
import { listen } from "./controls";
import { hud } from "./core/hud";
import { compile, prewarm, prewarmSeam } from "./core/renderer";
import { getHandover, isOnScreen } from "./director";
import { loadAssets } from "./kit/assets";
import { layout } from "./layout";
import { startLoop } from "./loop";
import { openChannel, powerOn, show, showMoment, startStory } from "./navigation";
import { connectHost, getScene } from "./scenes";
import { state } from "./state";
import type { SceneId, SceneModule } from "./types";

/**
 * In the order a visitor can reach them. The photos are not here because they would nearly double
 * the download. They start to load when the menu opens.
 */
const LATER_SCENES: SceneId[] = ["swarm", "hours", "claw", "lid", "ouija", "out", "menu", "crew"];

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

let isLoadingTextures = false;
THREE.DefaultLoadingManager.onStart = () => {
  isLoadingTextures = true;
};
THREE.DefaultLoadingManager.onLoad = () => {
  isLoadingTextures = false;
};

async function texturesLoaded() {
  while (isLoadingTextures) {
    await wait(120);
  }
}

/**
 * Builds the other scenes while the visitor looks at the monitor, one at a time so no frame is
 * dropped for long. Then draws each once, so nothing has to be uploaded in the middle of a scroll.
 */
async function prepareLaterScenes() {
  await wait(500);
  for (const id of LATER_SCENES) {
    getScene(id);
    await wait(60);
  }
  await texturesLoaded();
  for (const id of LATER_SCENES) {
    const scene: SceneModule = getScene(id);
    if (isOnScreen(id)) {
      continue;
    }
    for (const shot of scene.secondSet ? [scene, scene.secondSet] : [scene]) {
      await compile(shot);
      prewarm(shot);
      await wait(30);
    }
  }
  const handover = getHandover();
  await compile(handover);
  prewarmSeam(handover);
}

export async function startExperience() {
  await loadAssets(hud.setProgress);
  connectHost({
    isActive: (scene) => state.scene === scene,
    powerOn,
    startStory,
    openChannel,
  });
  layout();
  const boot = getScene("boot");
  layout();
  await Promise.all([compile(boot), compile(getScene("room"))]);
  show(new URL(location.href));
  listen();
  startLoop();
  hud.setReady();
  prepareLaterScenes().catch((error) => console.error("A scene could not be prepared.", error));

  if (process.env.NODE_ENV === "development") {
    Object.assign(window, { experience: { state, getScene, powerOn, showMoment } });
  }
}
