/** Every listener on the page: pointer, wheel, touch, keyboard, buttons. */
import { QUESTIONS } from "@/content/site";
import { autoplay } from "./autoplay";
import { hud } from "./core/hud";
import { motion } from "./core/motion";
import { sound } from "./core/sound";
import { isCoarsePointer, pointer, toClipSpace, view } from "./core/viewport";
import { director } from "./director";
import { layout } from "./layout";
import * as navigation from "./navigation";
import { getScene } from "./scenes";
import { jumpTo, lenis, steps } from "./scroll";
import { scrollsInSteps, state } from "./state";
import { fromRelative, toRelative } from "./story";
import { pauseWarmup } from "./warmup";

const CONTROLS = "a, button, summary";
const SWIPE_PX = 38;
const SCROLL_KEYS: Partial<Record<string, 1 | -1>> = {
  ArrowDown: 1,
  PageDown: 1,
  ArrowUp: -1,
  PageUp: -1,
};

const closest = <T extends HTMLElement>({ target }: Event, selector: string) =>
  target instanceof Element ? target.closest<T>(selector) : null;

/** True inside a list that can scroll by itself. */
function isInsideScroller({ target }: Event) {
  let element = target instanceof HTMLElement ? target : null;
  while (element && element !== document.body) {
    const { overflowY } = getComputedStyle(element);
    if (element.scrollHeight > element.clientHeight + 4 && /auto|scroll/.test(overflowY)) {
      return true;
    }
    element = element.parentElement;
  }
  return false;
}

/** What each button does, by the value of its `data-action`. */
const actions: Record<string, (value: number) => void> = {
  power: navigation.powerOn,
  menu: navigation.toggleMenu,
  sound: () => sound.setEnabled(!sound.enabled),
  autoplay: navigation.toggleAutoplay,
  drop: () => getScene("claw").drop(),
  "drop-again": () => getScene("claw").reset(),
  prize: (index) => getScene("claw").pick(index),
  question: (index) => getScene("ouija").ask(QUESTIONS[index]),
  "crew-group": navigation.showCrewGroup,
  person: navigation.showPerson,
  "person-close": () => getScene("lanyards").release(),
  motion: motion.toggle,
  hit: () => getScene("out").hit(),
};

/** What lights up in 3D when the keyboard reaches its hidden twin, by the name of its data. */
const focusable: Record<string, (index: number) => void> = {
  channel: (index) => getScene("menu").focus(index),
  sticker: (index) => getScene("lid").focus(index),
  cartridge: (index) => getScene("shelf").focus(index),
  badge: (index) => getScene("lanyards").focus(index),
  contact: (index) => getScene("phone").focus(index),
};

function listenToClicks() {
  addEventListener("click", (event) => {
    const button = closest<HTMLButtonElement>(event, "[data-action]");
    if (button) {
      actions[button.dataset.action!](Number(button.dataset.value));
      return;
    }
    const link = closest<HTMLAnchorElement>(event, "a[href]");
    const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || link?.target;
    if (link && !opensElsewhere && navigation.isInternal(new URL(link.href))) {
      event.preventDefault();
      if (link.dataset.channel) {
        getScene("menu").open(Number(link.dataset.channel));
      } else if (link.dataset.sticker) {
        getScene("lid").open(Number(link.dataset.sticker));
      } else if (link.dataset.cartridge) {
        getScene("shelf").open(Number(link.dataset.cartridge));
      } else {
        navigation.navigate(link.href);
      }
      return;
    }
    if (!closest(event, `${CONTROLS}, details`)) {
      const { x, y } = toClipSpace(event.clientX, event.clientY);
      director.click(x, y);
    }
  });
  addEventListener("focusin", (event) => {
    for (const [name, focus] of Object.entries(focusable)) {
      const element = closest(event, `[data-${name}]`);
      if (element) {
        focus(Number(element.dataset[name]));
      }
    }
  });
}

function listenToPointer() {
  addEventListener(
    "pointermove",
    (event) => {
      pauseWarmup();
      Object.assign(pointer, toClipSpace(event.clientX, event.clientY), {
        hasMoved: true,
        overControl: closest(event, CONTROLS) !== null,
      });
    },
    { passive: true },
  );
  addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "mouse") {
        // A finger lands somewhere new, so nothing should glide there from the last touch.
        const { x, y } = toClipSpace(event.clientX, event.clientY);
        Object.assign(pointer, { x, y, easedX: x, easedY: y, hasMoved: true });
      }
      if (closest(event, "a, button")) {
        sound.play("press");
      }
    },
    { passive: true },
  );
  addEventListener("pointerover", (event) => {
    const key = event.pointerType === "mouse" ? closest(event, ".key, .back") : null;
    if (key && !key.contains(event.relatedTarget as Node | null)) {
      sound.play("tick");
    }
  });
}

function listenToWheel() {
  addEventListener(
    "wheel",
    (event) => {
      if (state.scene === "boot") {
        navigation.powerOn();
      }
      if (!scrollsInSteps() || event.ctrlKey || isInsideScroller(event)) {
        return;
      }
      event.preventDefault();
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        const pixelsPerUnit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 33;
        steps.pushWheel(event.deltaY * pixelsPerUnit, event.timeStamp);
      }
    },
    { passive: false },
  );
}

function listenToTouch() {
  let swipe: { x: number; y: number; isDone: boolean } | null = null;
  addEventListener("touchcancel", () => {
    swipe = null;
    steps.clearPending();
  });
  addEventListener(
    "touchstart",
    (event) => {
      const [touch] = event.touches;
      const canSwipe = event.touches.length === 1 && scrollsInSteps() && !isInsideScroller(event);
      swipe = canSwipe ? { x: touch.clientX, y: touch.clientY, isDone: false } : null;
    },
    { passive: true },
  );
  addEventListener(
    "touchmove",
    (event) => {
      if (state.scene === "boot") {
        navigation.powerOn();
      }
      if (!swipe || swipe.isDone || event.touches.length > 1) {
        return;
      }
      const dx = event.touches[0].clientX - swipe.x;
      const dy = event.touches[0].clientY - swipe.y;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        swipe.isDone = true;
        return;
      }
      if (event.cancelable) {
        event.preventDefault();
      }
      if (Math.abs(dy) > SWIPE_PX) {
        swipe.isDone = true;
        steps.go(dy < 0 ? 1 : -1);
      }
    },
    { passive: false },
  );
}

/** Returns true when the key was a way to scroll. */
function scrollWithKey(event: KeyboardEvent) {
  if (
    !scrollsInSteps() ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    isInsideScroller(event)
  ) {
    return false;
  }
  const isSpace = event.key === " " && state.scene !== "claw" && !closest(event, CONTROLS);
  const direction = isSpace ? (event.shiftKey ? -1 : 1) : SCROLL_KEYS[event.key];
  if (direction) {
    steps.go(direction, !event.repeat);
  } else if (event.key === "Home") {
    navigation.navigate("/#hero");
  } else if (event.key === "End") {
    navigation.navigate("/#register");
  } else {
    return false;
  }
  event.preventDefault();
  return true;
}

function listenToKeys() {
  addEventListener("keydown", (event) => {
    if (scrollWithKey(event)) {
      return;
    }
    if (event.key === "Escape") {
      navigation.closeMenu();
      getScene("lanyards").release();
    }
    if (closest(event, CONTROLS)) {
      return;
    }
    if (event.key === "Enter" && state.scene === "boot") {
      navigation.powerOn();
    } else if (event.key === "Enter" && state.scene === "out") {
      getScene("out").hit();
    } else if (event.key === " " && state.scene === "claw") {
      event.preventDefault();
      getScene("claw").drop();
    }
  });
}

/** Pressing the button that controls the automatic scroll, which must not stop it first. */
function isPlayButtonPress(event: Event) {
  const isPress =
    event instanceof KeyboardEvent ? ["Enter", " "].includes(event.key) : event.type !== "wheel";
  return isPress && closest(event, "[data-play]") !== null;
}

const isFocusKey = (event: Event) =>
  event instanceof KeyboardEvent && ["Tab", "Shift"].includes(event.key);

/** Any input takes over from the automatic scroll. */
function listenForTakeover() {
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    addEventListener(
      type,
      (event) => {
        pauseWarmup();
        if (!isFocusKey(event) && !isPlayButtonPress(event)) {
          autoplay.stop();
        }
      },
      { passive: true, capture: true },
    );
  }
}

function listenToWindow() {
  addEventListener("resize", () => {
    // A phone's address bar sliding away must not move the page.
    const heightChange = Math.abs(innerHeight - view.height);
    if (isCoarsePointer && innerWidth === view.width && heightChange < 160) {
      return;
    }
    const position = toRelative(lenis.scroll);
    layout();
    if (state.page === "home" && state.inStory) {
      jumpTo(fromRelative(position));
    }
  });
  addEventListener("popstate", () => navigation.show(new URL(location.href)));
}

/** The first button works before the ghost has arrived. The rest of the site does not. */
export function listenForPower() {
  sound.onChange(hud.setSoundOn);
  const onClick = (event: MouseEvent) => {
    if (closest(event, '[data-action="power"], .stage')) {
      navigation.powerOn();
    }
  };
  addEventListener("click", onClick);
  return () => removeEventListener("click", onClick);
}

export function listen() {
  sound.onChange(hud.setSoundOn);
  motion.onChange(hud.setMotionReduced);
  listenToClicks();
  listenToPointer();
  listenToWheel();
  listenToTouch();
  listenToKeys();
  listenForTakeover();
  listenToWindow();
}
