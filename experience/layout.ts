import { hud } from "./core/hud";
import { resizeRenderer } from "./core/renderer";
import { view } from "./core/viewport";
import { getBuiltScenes } from "./scenes";
import { lenis } from "./scroll";
import { state } from "./state";
import { layoutStory, storyHeight } from "./story";

const PHOTO_SCREENS = 7;

function getTrackHeight() {
  switch (state.page) {
    case "home":
      return state.inStory ? storyHeight : view.height;
    case "photos":
      return view.height * PHOTO_SCREENS;
    case "crew":
    case "contact":
      return view.height;
    case "schedule":
    case "shelf":
    case "sponsor":
      return 0;
  }
}

/** Fits everything to the window. Also runs when the page changes, because its length does. */
export function layout() {
  const resized = resizeRenderer();
  layoutStory(view.height);
  hud.setTrackHeight(getTrackHeight());
  if (resized) {
    for (const scene of getBuiltScenes()) {
      scene.resize?.();
    }
  }
  lenis.resize();
}
