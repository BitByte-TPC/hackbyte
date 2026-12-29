import type * as THREE from "three";
import type { Sponsor } from "@/content/sponsors";

export type PageId = "home" | "schedule" | "crew" | "photos" | "contact" | "shelf" | "sponsor";
export type ChapterId =
  "hero" | "swarm" | "hours" | "prizes" | "sponsors" | "mentors" | "ask" | "out";
/** What the page shows: a chapter, a page of its own, or one of the two screens around them. */
export type SectionId = ChapterId | Exclude<PageId, "home"> | "boot" | "menu";
export type SceneId =
  | "boot"
  | "room"
  | "swarm"
  | "hours"
  | "claw"
  | "lid"
  | "shelf"
  | "sponsor"
  | "lanyards"
  | "ouija"
  | "out"
  | "photos"
  | "phone"
  | "menu";
/** Which text colour a section needs. */
export type Tone = "dark" | "light" | "mint";

/** The object that leaves one chapter and lands in the next, as each scene sees it. */
export interface Anchor {
  object: THREE.Object3D;
  /** Height in the object's own units. */
  height: number;
  /** The object's origin is at its feet, not at its middle. */
  standing?: boolean;
  /** Hidden while the falling copy is on screen. */
  hide?: THREE.Object3D;
}

export interface SceneModule {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Where the falling object lands when this chapter scrolls in. */
  readonly arrival?: Anchor;
  /** Where it starts when this chapter scrolls out. */
  readonly departure?: Anchor;
  /** Drawn on top of the finished frame, outside the glass. */
  readonly overlay?: { scene: THREE.Scene; camera: THREE.Camera };
  /** A second set that is only seen later, but should be compiled up front. */
  readonly secondSet?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera };
  /** Runs each time the scene comes on screen. */
  enter?(): void;
  resize?(): void;
  /** Pointer positions run from -1 to 1 with y up. */
  click?(x: number, y: number): void;
  isHot?(x: number, y: number): boolean;
  /**
   * @param progress how far the visitor is through the chapter, 0 to 1
   * @param time seconds since the page loaded
   * @param dt seconds since the last frame
   * @param presence how much of the chapter has scrolled in, 0 to 1
   */
  update(progress: number, time: number, dt: number, presence: number): void;
}

/** What a scene may ask of the site around it. */
export interface Host {
  isActive(scene: SceneId): boolean;
  /** The first press: the monitor turns on. */
  powerOn(): void;
  /** The monitor has filled the screen, so the story can start. */
  startStory(): void;
  openChannel(index: number): void;
  /** Seamless when their sticker fills the screen already, so their page can take over unseen. */
  openSponsor(sponsor: Sponsor, options: { seamless: boolean }): void;
  /** Opens a link that is not part of the site. */
  visit(href: string): void;
}
