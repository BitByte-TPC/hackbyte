/** The chapters of the home page, and where each of them sits on the scroll track. */
import { STOPS } from "@/content/site";
import type { ChapterId, SceneId, Tone } from "./types";

export interface Chapter {
  id: ChapterId;
  scene: SceneId;
  /** The part of the address after the #. */
  hash: string;
  tone: Tone;
  /** Screens of scroll that drive the scene's own animation. */
  hold: number;
  /** Where a step may come to rest inside the chapter, 0 to 1. */
  rests: number[];
}

export const CHAPTERS: Chapter[] = [
  { id: "hero", scene: "room", hash: "hero", tone: "dark", hold: 1, rests: [0, 1] },
  {
    id: "swarm",
    scene: "swarm",
    hash: "last-year",
    tone: "mint",
    hold: 1.3,
    rests: [0.12, 0.48, 0.85],
  },
  {
    id: "hours",
    scene: "hours",
    hash: "hours",
    tone: "dark",
    hold: 2.5,
    rests: STOPS.map((_, i) => i / (STOPS.length - 1)),
  },
  { id: "prizes", scene: "claw", hash: "prizes", tone: "dark", hold: 0, rests: [0] },
  { id: "sponsors", scene: "lid", hash: "sponsors", tone: "light", hold: 0, rests: [0] },
  { id: "mentors", scene: "lanyards", hash: "mentors", tone: "dark", hold: 0, rests: [0] },
  { id: "ask", scene: "ouija", hash: "ask", tone: "dark", hold: 0, rests: [0] },
  { id: "out", scene: "out", hash: "register", tone: "dark", hold: 0, rests: [0] },
];

export const getChapter = (id: ChapterId) => CHAPTERS.find((chapter) => chapter.id === id)!;

interface Rest {
  chapter: Chapter;
  y: number;
}

let screenHeight = 1;
let tops: number[] = [];

/** Every place a step can land on, in order. */
export let rests: Rest[] = [];
export let storyHeight = 0;

/** Lays the chapters out below each other. There is one screen of scroll between two of them. */
export function layoutStory(height: number) {
  screenHeight = height;
  storyHeight = 0;
  tops = CHAPTERS.map(({ hold }) => {
    const top = storyHeight;
    storyHeight += (hold + 1) * height;
    return top;
  });
  rests = CHAPTERS.flatMap((chapter, i) =>
    chapter.rests.map((share) => ({
      chapter,
      y: Math.round(tops[i] + chapter.hold * height * share),
    })),
  );
}

export function findNearestRest(scroll: number) {
  let nearest = 0;
  rests.forEach(({ y }, i) => {
    if (Math.abs(y - scroll) < Math.abs(rests[nearest].y - scroll)) {
      nearest = i;
    }
  });
  return nearest;
}

const findChapterIndex = (scroll: number) =>
  // The browser rounds scroll positions, so within 2 px counts as there.
  Math.max(
    0,
    tops.findLastIndex((top) => scroll >= top - 2),
  );

export interface StoryPosition {
  current: Chapter;
  /** How far through the current chapter, 0 to 1. */
  progress: number;
  /** The chapter that is scrolling in, if any, and how far it has come. */
  next: Chapter | null;
  transition: number;
}

export function locate(scroll: number): StoryPosition {
  const index = findChapterIndex(scroll);
  const current = CHAPTERS[index];
  const next = CHAPTERS[index + 1] ?? null;
  const held = current.hold * screenHeight;
  const scrolled = Math.max(0, scroll - tops[index]);
  const progress = held ? Math.min(1, scrolled / held) : 0;
  const transition = Math.min(1, Math.max(0, (scrolled - held) / screenHeight));
  const isMoving = next !== null && transition * screenHeight > 2;
  return { current, progress, next: isMoving ? next : null, transition: isMoving ? transition : 0 };
}

/** A scroll position that survives a resize. */
export function toRelative(scroll: number) {
  const index = findChapterIndex(scroll);
  return { index, screens: (scroll - tops[index]) / screenHeight };
}

export const fromRelative = ({ index, screens }: ReturnType<typeof toRelative>) =>
  tops[index] + screens * screenHeight;

export const getScrollFor = (id: ChapterId, progress: number) => {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
  return tops[index] + CHAPTERS[index].hold * screenHeight * progress;
};
