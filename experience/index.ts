/** The 3D site. components/Experience.tsx loads this once the page itself is on screen. */
import { listen, listenForPower } from "./controls";
import { hud } from "./core/hud";
import { compile, prewarm, prewarmSeam } from "./core/renderer";
import { sound } from "./core/sound";
import { getHandover, isOnScreen } from "./director";
import { loadAssets } from "./kit/assets";
import { layout } from "./layout";
import { startLoop } from "./loop";
import {
  isGreeting,
  openChannel,
  openSponsor,
  powerOn,
  show,
  showMoment,
  startStory,
  visit,
} from "./navigation";
import { connectHost, getScene } from "./scenes";
import { state } from "./state";
import type { SceneId, SceneModule } from "./types";

/**
 * In the order a visitor can reach them. The photos are not here because they would nearly double
 * the download. They start to load when the menu opens.
 */
const LATER_SCENES: SceneId[] = [
  "swarm",
  "hours",
  "claw",
  "lid",
  "shelf",
  "sponsor",
  "lanyards",
  "ouija",
  "out",
  "menu",
  "phone",
];

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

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

/** The monitor can be turned on before the ghost has arrived. It shows static until he does. */
async function showGreeting(url: URL) {
  sound.prepare();
  const boot = getScene("boot");
  layout();
  await compile(boot);
  show(url);
  startLoop();
  hud.setLive();
  return listenForPower();
}

export async function startExperience() {
  connectHost({
    isActive: (scene) => state.scene === scene,
    powerOn,
    startStory,
    openChannel,
    openSponsor,
    visit,
  });
  layout();
  const url = new URL(location.href);
  const startsWithGreeting = isGreeting(url);
  const [stopGreeting] = await Promise.all([
    startsWithGreeting ? showGreeting(url) : null,
    loadAssets(hud.setProgress),
  ]);
  const room = getScene("room");
  room.resize?.();
  await compile(room);
  // A link may have been followed in the meantime.
  if (!startsWithGreeting || location.href !== url.href) {
    show(new URL(location.href));
  }
  if (!startsWithGreeting) {
    startLoop();
  }
  state.isReady = true;
  stopGreeting?.();
  listen();
  hud.setReady();
  prepareLaterScenes().catch((error) => console.error("A scene could not be prepared.", error));

  if (process.env.NODE_ENV === "development") {
    Object.assign(window, { experience: { state, getScene, powerOn, showMoment } });
  }
}
