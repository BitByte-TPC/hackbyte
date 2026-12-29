import type { Sponsor } from "@/content/sponsors";
import type { PageId, SceneId, SectionId } from "./types";

/** Where the visitor is. Written by navigation.ts and director.ts, read by everyone. */
export const state = {
  page: "home" as PageId,
  section: "boot" as SectionId,
  scene: "boot" as SceneId,
  /** Whose page is open, on the page of a sponsor. */
  sponsor: null as Sponsor | null,
  /** The ghost has arrived, so every scene can be shown. */
  isReady: false,
  /** The monitor is on and the chapters can be scrolled. */
  inStory: false,
};

/**
 * In the story one gesture is one step, so the page always lands on a composed frame. The other
 * pages scroll freely.
 */
export const scrollsInSteps = () =>
  state.page === "home" && state.inStory && state.section !== "menu" && state.scene !== "boot";
