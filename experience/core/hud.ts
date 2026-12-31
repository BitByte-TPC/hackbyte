/**
 * The HTML around the 3D. React renders the markup once (see components/), and from then on this
 * module is the only one that changes it.
 */
import { PROFILES, getLinkedIn, getTitle, getX, type Person } from "@/content/people";
import type { Prize, ScheduleDay, Stop } from "@/content/site";
import type { SectionId, Tone } from "../types";
import { view } from "./viewport";

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`The page has no #${id}`);
  }
  return element as T;
}

const { body } = document;
const elements = {
  header: byId("header"),
  menuLabel: byId("menu-label"),
  menuButton: byId("menu-button"),
  soundButton: byId("sound-button"),
  motionButton: byId("motion-button"),
  stopTime: byId("stop-time"),
  stopTitle: byId("stop-title"),
  stopPlace: byId("stop-place"),
  prizes: byId("prizes"),
  won: byId("won"),
  wonRupee: byId("won-rupee"),
  wonTitle: byId("won-title"),
  wonTask: byId("won-task"),
  wonSponsor: byId("won-sponsor"),
  answer: byId("answer"),
  answerDetail: byId("answer-detail"),
  hero: byId("hero"),
  finale: byId("register"),
  photos: byId("photos"),
  person: byId("person"),
  personName: byId("person-name"),
  personTitle: byId("person-title"),
  personLinkedIn: byId<HTMLAnchorElement>("person-linkedin"),
  personX: byId<HTMLAnchorElement>("person-x"),
  label: byId("label"),
  toast: byId("toast"),
  progress: byId("progress"),
  track: byId("track"),
};
const stats = [...document.querySelectorAll<HTMLElement>("[data-stat]")];
const playButtons = [...document.querySelectorAll<HTMLElement>("[data-play]")];
const questionButtons = [...document.querySelectorAll<HTMLElement>("[data-question]")];
const crewTabs = [...document.querySelectorAll<HTMLElement>("[data-crew-group]")];
const sponsorPages = [...document.querySelectorAll<HTMLElement>("[data-sponsor]")];
const shelfPage = document.querySelector<HTMLElement>(".shelf-page")!;
let scrollingText = shelfPage;
const sponsorBackKeys = [...document.querySelectorAll<HTMLAnchorElement>("[data-sponsor-back]")];
/** In the order of their numbers. On the page they are grouped by tier. */
const cartridges = [...document.querySelectorAll<HTMLElement>("[data-cartridge]")].sort(
  (a, b) => Number(a.dataset.cartridge) - Number(b.dataset.cartridge),
);
const days = [...document.querySelectorAll<HTMLElement>("[data-day]")];
// Only the text panels. The body has a data-section too, and moving it would unpin the 3D canvas.
const panels = [...document.querySelectorAll<HTMLElement>(".panel[data-section]")];

/** Runs every frame, so it only touches the page when something changed. */
function setDataset(element: HTMLElement, key: string, value: string) {
  if (element.dataset[key] !== value) {
    element.dataset[key] = value;
  }
}

/** A panel on screen, and how far it has scrolled away from its own place, in screens. */
export interface PanelPosition {
  section: SectionId;
  offset: number;
}

let shownPanels = "";
/** The button that opened the card of a person, so the keyboard can go back to it. */
let personOpener: HTMLElement | null = null;

// The shelf links and schedule days scroll with the document. Measure in document
// coordinates so a scroll needs only one offset, even while Lenis is easing.
let shelfBoxes: { box: DOMRect; top: number }[] | undefined;
let dayTops: number[] | undefined;
let labelSize: { width: number; height: number } | undefined;
function invalidateMeasurements() {
  shelfBoxes = dayTops = labelSize = undefined;
}
const sizes = new ResizeObserver(invalidateMeasurements);
for (const element of [...days, ...cartridges]) sizes.observe(element);
document.fonts.addEventListener("loadingdone", invalidateMeasurements);

export const hud = {
  /** The 3D has replaced the still picture of the monitor, and it can be turned on. */
  setLive() {
    body.classList.add("live");
  },

  /** How much of the ghost has arrived. The first part of the bar was for the code. */
  setProgress(share: number) {
    elements.progress.style.setProperty("--progress", String(0.4 + 0.6 * share));
  },

  setReady() {
    body.classList.add("live", "ready");
  },

  /** The monitor is on, so the greeting goes away. */
  setPowered(powered: boolean) {
    body.classList.toggle("powered", powered);
  },

  setPage(page: string) {
    body.dataset.page = page;
  },

  setSection(section: SectionId) {
    body.dataset.section = section;
  },

  setTone(tone: Tone) {
    setDataset(body, "tone", tone);
  },

  /** The header changes later than the page, when the seam has passed it. */
  setHeaderTone(tone: Tone) {
    setDataset(elements.header, "tone", tone);
  },

  /** Moves the text panels along with their scenes. */
  setPanels(positions: PanelPosition[]) {
    const key = positions.map(({ section, offset }) => `${section}:${offset}`).join();
    if (key === shownPanels) {
      return;
    }
    shownPanels = key;
    for (const panel of panels) {
      const position = positions.find(({ section }) => section === panel.dataset.section);
      const offset = position?.offset ?? 0;
      panel.classList.toggle("on", Boolean(position));
      panel.classList.toggle("leaving", offset < 0);
      panel.style.transform = offset ? `translate3d(0, ${offset * 100}%, 0)` : "";
      if (offset < 0) {
        panel.style.setProperty("--gone", `${-offset * view.height}px`);
      }
    }
  },

  setHeroAway(away: boolean) {
    elements.hero.classList.toggle("away", away);
  },

  setPhotosEnded(ended: boolean) {
    elements.photos.classList.toggle("end", ended);
  },

  /** How far the page can scroll. The 3D canvas itself never moves. */
  setTrackHeight(pixels: number) {
    invalidateMeasurements();
    elements.track.style.height = `${pixels}px`;
  },

  setMenuOpen(open: boolean) {
    elements.menuButton.setAttribute("aria-expanded", String(open));
    elements.menuLabel.textContent = open ? "Close" : "Menu";
  },

  setSoundOn(on: boolean) {
    elements.soundButton.setAttribute("aria-pressed", String(on));
  },

  setMotionReduced(isReduced: boolean) {
    body.dataset.motion = isReduced ? "less" : "full";
    elements.motionButton.setAttribute("aria-pressed", String(isReduced));
  },

  setAutoplay(on: boolean) {
    body.classList.toggle("autoplay", on);
    for (const button of playButtons) {
      button.setAttribute("aria-pressed", String(on));
    }
  },

  setCrewGroup(group: string) {
    for (const tab of crewTabs) {
      tab.setAttribute("aria-pressed", String(tab.dataset.crewGroup === group));
    }
  },

  /** The page of one sponsor, and the colour behind it. */
  setSponsor(sponsor: { slug: string; color: string } | null) {
    scrollingText = shelfPage;
    for (const page of sponsorPages) {
      const active = page.dataset.sponsor === sponsor?.slug;
      page.classList.toggle("on", active);
      if (active) scrollingText = page;
    }
    if (sponsor) {
      body.style.setProperty("--sponsor-color", sponsor.color);
    }
  },

  /** Back leads to where the visitor came from: the laptop or the shelf. */
  setSponsorBack(href: string) {
    for (const key of sponsorBackKeys) {
      key.setAttribute("href", href);
    }
  },

  /** Where each cartridge belongs on screen. The styles lay them out, the 3D follows. */
  getCartridgeBoxes() {
    const scroll = window.scrollY;
    shelfBoxes ??= cartridges.map((cartridge) => {
      const box = cartridge.getBoundingClientRect();
      return { box, top: box.y + scroll };
    });
    return shelfBoxes.map(({ box, top }) => {
      box.y = top - scroll;
      return box;
    });
  },

  /** A sticker is on its way to the camera, so the text of the laptop gets out of the way. */
  setPeeling(isPeeling: boolean) {
    body.classList.toggle("peeling", isPeeling);
  },

  setTextScroll(pixels: number) {
    scrollingText.style.setProperty("--gone", `${pixels}px`);
  },

  /** Who is on the badge that was pulled closer, and where to find them. */
  showPerson(person: Person | null) {
    if (!person && elements.person.contains(document.activeElement)) {
      personOpener?.focus();
    }
    body.classList.toggle("has-person", Boolean(person));
    elements.person.hidden = !person;
    if (person) {
      const profile = PROFILES[person.name];
      const x = profile && getX(profile);
      elements.personName.textContent = person.name;
      elements.personTitle.textContent = getTitle(person);
      elements.personLinkedIn.hidden = !profile;
      elements.personLinkedIn.href = profile ? getLinkedIn(profile) : "";
      elements.personX.hidden = !x;
      elements.personX.href = x ?? "";
    }
  },

  /** Only for the keyboard. A click on a badge leaves the focus where it was. */
  focusPerson() {
    const { activeElement } = document;
    personOpener = activeElement instanceof HTMLElement ? activeElement : null;
    elements.personLinkedIn.focus();
  },

  /** The last day of the schedule whose heading has passed the middle of the screen. */
  getCurrentDay() {
    const scroll = window.scrollY;
    dayTops ??= days.map((day) => day.getBoundingClientRect().top + scroll);
    const index = dayTops.findLastIndex((top) => top < scroll + view.height * 0.55);
    return days[Math.max(0, index)].dataset.day as ScheduleDay["id"];
  },

  setHot(hot: boolean) {
    body.classList.toggle("hot", hot);
  },

  showStat(index: number) {
    stats.forEach((stat, i) => stat.classList.toggle("on", i === index));
  },

  showStop({ time, title, place }: Stop) {
    elements.stopTime.textContent = time;
    elements.stopTitle.textContent = title;
    elements.stopPlace.textContent = place;
  },

  showPrize(prize: Prize | null) {
    elements.prizes.classList.toggle("has-won", Boolean(prize));
    elements.won.hidden = !prize;
    if (prize) {
      elements.wonRupee.toggleAttribute("hidden", !prize.win.startsWith("₹"));
      elements.wonTitle.textContent = prize.win.replace("₹", "");
      elements.wonTask.textContent = prize.task;
      elements.wonSponsor.textContent = prize.sponsor;
    }
  },

  startAnswer(questionIndex: number) {
    questionButtons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(i === questionIndex)),
    );
    elements.answer.textContent = "";
    elements.answerDetail.textContent = "";
  },

  spellAnswer(letters: string) {
    elements.answer.textContent += letters;
  },

  finishAnswer(detail: string) {
    elements.answerDetail.textContent = detail;
  },

  /** The last page, once the glass is gone. */
  setFree(free: boolean) {
    elements.finale.classList.toggle("is-free", free);
    elements.finale.dataset.tone = free ? "light" : "dark";
  },

  /** One line in large type, for whatever the pointer is on. */
  toast(message: string | null) {
    elements.toast.classList.toggle("on", Boolean(message));
    if (message && elements.toast.textContent !== message) {
      elements.toast.textContent = message;
    }
  },

  /** A name tag that floats over a point in the 3D scene. */
  label(text: string | null, x = 0, y = 0) {
    const { label } = elements;
    label.classList.toggle("on", Boolean(text));
    if (!text) {
      return;
    }
    if (label.textContent !== text) {
      label.textContent = text;
      labelSize = undefined;
    }
    labelSize ??= { width: label.offsetWidth, height: label.offsetHeight };
    const left = ((x + 1) / 2) * view.width - labelSize.width / 2;
    const top = ((1 - y) / 2) * view.height - labelSize.height - 6;
    const maxLeft = view.width - labelSize.width - 12;
    label.style.transform = `translate(${Math.min(maxLeft, Math.max(12, left))}px, ${top}px)`;
  },
};
