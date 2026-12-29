/** Pages, chapters, the menu, and the address bar. */
import { CHANNELS, PAGE_TITLES, SITE } from "@/content/site";
import { autoplay } from "./autoplay";
import { hud } from "./core/hud";
import { sound } from "./core/sound";
import { cutTo } from "./director";
import { layout } from "./layout";
import { getScene } from "./scenes";
import { jumpTo, lenis, steps } from "./scroll";
import { state } from "./state";
import { CHAPTERS, getChapter, getScrollFor, rests, type Chapter } from "./story";
import type { ChapterId, PageId, SceneId, SectionId, Tone } from "./types";

type SubPage = Exclude<PageId, "home">;

const PAGES: Record<SubPage, { scene: SceneId; tone: Tone }> = {
  schedule: { scene: "room", tone: "dark" },
  crew: { scene: "crew", tone: "mint" },
  photos: { scene: "photos", tone: "dark" },
};

let isFirstPage = true;
/** What the menu covers, so closing it brings that back. */
let coveredByMenu: { section: SectionId; scene: SceneId; tone: Tone } | null = null;

const toSubPage = (pathname: string) => {
  const name = pathname.replaceAll("/", "");
  return name in PAGES ? (name as SubPage) : null;
};

const toChapter = (hash: string) => CHAPTERS.find((chapter) => `#${chapter.hash}` === hash) ?? null;

/** Links to anything else, such as a file, are left to the browser. */
export const isInternal = ({ origin, pathname }: URL) =>
  origin === location.origin && (pathname === "/" || toSubPage(pathname) !== null);

function setPage(page: PageId) {
  autoplay.stop();
  state.page = page;
  hud.setPage(page);
  document.title = page === "home" ? SITE.title : `${PAGE_TITLES[page]} | ${SITE.name}`;
  layout();
  lenis.start();
  // On slow internet people may be reading the schedule by the time the 3D starts.
  if (!isFirstPage) {
    jumpTo(0);
  }
}

function enterStory() {
  if (!state.inStory) {
    state.inStory = true;
    hud.setPowered(true);
    layout();
    lenis.start();
  }
}

function showChapter({ id, scene, tone }: Chapter) {
  enterStory();
  jumpTo(rests.find(({ chapter }) => chapter.id === id)!.y);
  cutTo(id, scene, tone, 0.8);
}

function showGreeting() {
  hud.setPowered(false);
  lenis.stop();
  cutTo("boot", "boot", "dark", 0);
}

/** The first screen, with the monitor still off. */
export const isGreeting = ({ pathname, hash }: URL) => !toSubPage(pathname) && !toChapter(hash);

/** Shows what an address stands for, without touching the address bar. */
export function show(url: URL) {
  closeMenu({ silently: true });
  const page = toSubPage(url.pathname);
  if (page) {
    hud.setPowered(true);
    setPage(page);
    cutTo(page, PAGES[page].scene, PAGES[page].tone, 0.9);
  } else {
    if (state.page !== "home") {
      state.inStory = false;
      setPage("home");
    }
    const chapter = toChapter(url.hash);
    if (chapter) {
      showChapter(chapter);
    } else if (isFirstPage) {
      showGreeting();
    } else {
      showChapter(getChapter("hero"));
    }
  }
  isFirstPage = false;
}

export function navigate(href: string) {
  const url = new URL(href, location.href);
  const address = url.pathname + url.hash;
  if (address !== location.pathname + location.hash) {
    history.pushState(null, "", address);
  }
  show(url);
}

/** Jumps to a point inside a chapter and stays there. Handy when working on a scene. */
export function showMoment(id: ChapterId, progress: number) {
  showChapter(getChapter(id));
  jumpTo(getScrollFor(id, progress), { park: true });
}

export function powerOn() {
  const boot = getScene("boot");
  if (!boot.isOn) {
    sound.start();
    hud.setPowered(true);
    boot.turnOn();
  }
}

/** The camera has moved into the monitor. */
export function startStory() {
  enterStory();
  jumpTo(0);
  cutTo("hero", "room", "dark", 0.55);
}

export function openChannel(index: number) {
  navigate(CHANNELS[index].href);
}

function openMenu() {
  autoplay.stop();
  coveredByMenu = {
    section: state.section,
    scene: state.scene,
    tone: document.body.dataset.tone as Tone,
  };
  lenis.stop();
  hud.setMenuOpen(true);
  cutTo("menu", "menu", "dark", 0.8);
  // Starts the download, so the photos are there if that is where the visitor goes next.
  getScene("photos");
}

/** @param silently another scene is about to take over, so there is no cut back */
export function closeMenu({ silently = false } = {}) {
  if (!coveredByMenu) {
    return;
  }
  const { section, scene, tone } = coveredByMenu;
  coveredByMenu = null;
  hud.setMenuOpen(false);
  lenis.start();
  if (!silently) {
    cutTo(section, scene, tone, 0.8);
  }
}

export const toggleMenu = () => (coveredByMenu ? closeMenu() : openMenu());

export function toggleAutoplay() {
  if (autoplay.isPlaying) {
    autoplay.stop();
    return;
  }
  closeMenu();
  const isHome = state.page === "home";
  if (isHome && steps.getCurrent() === rests.length - 1) {
    showChapter(getChapter("hero"));
  } else if (!isHome && lenis.scroll > lenis.limit - 4) {
    jumpTo(0);
  }
  autoplay.start();
}
