/** Pages, chapters, the menu, and the address bar. */
import { PEOPLE } from "@/content/people";
import { CHANNELS, CREW_GROUPS, PAGE_TITLES, ROUTES, SITE, getPagePath } from "@/content/site";
import { SPONSORS, getSponsorPath, type Sponsor } from "@/content/sponsors";
import { autoplay } from "./autoplay";
import { hud } from "./core/hud";
import { sound } from "./core/sound";
import { STICKER_TONES } from "./kit/stickers";
import { cutTo } from "./director";
import { layout } from "./layout";
import { getScene } from "./scenes";
import { jumpTo, lenis, steps } from "./scroll";
import { state } from "./state";
import { CHAPTERS, getChapter, getScrollFor, rests, type Chapter } from "./story";
import type { ChapterId, PageId, SceneId, SectionId, Tone } from "./types";

type SubPage = Exclude<PageId, "home">;

interface Look {
  scene: SceneId;
  tone: Tone;
}

const PAGES: Record<Exclude<SubPage, "sponsor">, Look> = {
  schedule: { scene: "room", tone: "dark" },
  crew: { scene: "lanyards", tone: "dark" },
  photos: { scene: "photos", tone: "dark" },
  contact: { scene: "phone", tone: "light" },
  shelf: { scene: "shelf", tone: "dark" },
};
const PAGE_IDS = Object.keys(PAGES) as (keyof typeof PAGES)[];

let isFirstPage = true;
/** How far down the shelves the visitor was when they picked a cartridge. */
let shelfScroll = 0;
/** What the menu covers, so closing it brings that back. */
let coveredByMenu: { section: SectionId; scene: SceneId; tone: Tone } | null = null;

/** A page next to the home page, with the sponsor if it is about one. */
type Place =
  { page: Exclude<SubPage, "sponsor">; sponsor?: never } | { page: "sponsor"; sponsor: Sponsor };

function toPlace(pathname: string): Place | null {
  const path = pathname.replace(/\/$/, "");
  const sponsor = SPONSORS.find((candidate) => getSponsorPath(candidate) === path);
  if (sponsor) {
    return { page: "sponsor", sponsor };
  }
  const page = PAGE_IDS.find((id) => getPagePath(id) === path);
  return page ? { page } : null;
}

/** The text has to stand out against the colour of the sticker. */
const getSponsorLook = ({ tone }: Sponsor): Look => ({
  scene: "sponsor",
  tone: STICKER_TONES[tone][1] === "#0b0b10" ? "light" : "dark",
});

const toChapter = (hash: string) => CHAPTERS.find((chapter) => `#${chapter.hash}` === hash) ?? null;

/** Links to anything else, such as a file, are left to the browser. */
export const isInternal = ({ origin, pathname }: URL) =>
  origin === location.origin && (pathname === "/" || toPlace(pathname) !== null);

function getTitle(page: PageId, sponsor: Sponsor | null) {
  if (page === "home") {
    return SITE.title;
  }
  return `${page === "sponsor" ? sponsor?.name : PAGE_TITLES[page]} | ${SITE.name}`;
}

function setPage(page: PageId, sponsor: Sponsor | null = null) {
  autoplay.stop();
  const isBackAtShelf = page === "shelf" && state.page === "sponsor";
  if (page === "sponsor" && state.page !== "sponsor") {
    hud.setSponsorBack(state.page === "shelf" ? ROUTES.shelf : ROUTES.sponsors);
    shelfScroll = state.page === "shelf" ? lenis.scroll : 0;
  }
  state.page = page;
  state.sponsor = sponsor;
  hud.setPage(page);
  hud.setSponsor(sponsor && { slug: sponsor.slug, color: STICKER_TONES[sponsor.tone][0] });
  document.title = getTitle(page, sponsor);
  layout();
  lenis.start();
  // On slow internet people may be reading the schedule by the time the 3D starts.
  if (!isFirstPage) {
    jumpTo(isBackAtShelf ? shelfScroll : 0);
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
export const isGreeting = ({ pathname, hash }: URL) => !toPlace(pathname) && !toChapter(hash);

interface ShowOptions {
  /** The scene before ends on the very picture this one starts with, so the cut must not show. */
  seamless?: boolean;
}

function showPlace({ page, sponsor }: Place, { seamless = false }: ShowOptions) {
  hud.setPowered(true);
  setPage(page, sponsor);
  if (page === "crew") {
    prepareCrewGroup(0);
  } else if (page === "sponsor") {
    getScene("sponsor").show(sponsor);
  }
  const { scene, tone } = page === "sponsor" ? getSponsorLook(sponsor) : PAGES[page];
  cutTo(page, scene, tone, seamless ? 0 : 0.9);
}

/** Shows what an address stands for, without touching the address bar. */
export function show(url: URL, options: ShowOptions = {}) {
  closeMenu({ silently: true });
  const place = toPlace(url.pathname);
  if (place) {
    showPlace(place, options);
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

export function navigate(href: string, options?: ShowOptions) {
  const url = new URL(href, location.href);
  const address = url.pathname + url.hash;
  if (address !== location.pathname + location.hash) {
    history.pushState(null, "", address);
  }
  show(url, options);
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

export function openSponsor(sponsor: Sponsor, options: ShowOptions) {
  navigate(getSponsorPath(sponsor), options);
}

export function visit(href: string) {
  if (href.startsWith("mailto:")) {
    location.assign(href);
  } else {
    open(href, "_blank", "noopener");
  }
}

function prepareCrewGroup(index: number) {
  const group = CREW_GROUPS[index];
  hud.setCrewGroup(group);
  getScene("lanyards").showGroup(group, "page");
}

export function showCrewGroup(index: number) {
  const { scene, tone } = PAGES.crew;
  prepareCrewGroup(index);
  cutTo("crew", scene, tone, 0.6);
}

/** Pulls a badge closer. On the team page that may take another tab first. */
export function showPerson(index: number) {
  const { group } = PEOPLE[index];
  if (state.page === "crew") {
    showCrewGroup(CREW_GROUPS.indexOf(group));
  }
  getScene("lanyards").pick(index);
  hud.focusPerson();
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
