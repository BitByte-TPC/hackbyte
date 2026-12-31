/** The 3D site. components/Experience.tsx loads this once the page itself is on screen. */
import { listen, listenForPower } from "./controls";
import { hud } from "./core/hud";
import { compile } from "./core/renderer";
import { sound } from "./core/sound";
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

/** The monitor can be turned on before the ghost has arrived. It shows static until he does. */
async function showGreeting(url: URL) {
  const boot = getScene("boot");
  layout();
  const compiled = compile(boot);
  sound.prepare();
  await compiled;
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
  const [, stopGreeting] = await Promise.all([
    loadAssets(hud.setProgress),
    startsWithGreeting ? showGreeting(url) : null,
  ]);
  // A direct link gets its own scene first. The dive itself uploads the room
  // when it draws the live monitor picture, so it needs no extra warmup draw.
  let destination: string;
  do {
    destination = location.href;
    if (!startsWithGreeting || destination !== url.href || state.scene !== "boot") {
      show(new URL(destination));
    }
    await compile(getScene(state.scene === "boot" ? "room" : state.scene));
  } while (location.href !== destination);
  if (!startsWithGreeting) {
    startLoop();
  }
  state.isReady = true;
  stopGreeting?.();
  listen();
  hud.setReady();

  if (process.env.NODE_ENV === "development") {
    Object.assign(window, { experience: { state, getScene, powerOn, showMoment } });
  }
}
