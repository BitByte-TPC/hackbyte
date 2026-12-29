/** The window and the pointer, shared by the renderer and every scene. */
import { motion } from "./motion";

export const isCoarsePointer = matchMedia("(pointer: coarse)").matches;

export const view = { width: 1, height: 1, pixelRatio: 1, aspect: 1 };

export const isPortrait = () => view.aspect < 1;

/**
 * Positions run from -1 to 1 with y up. `x` and `y` are raw, `easedX` and `easedY` trail behind.
 * `swayX` and `swayY` are for cameras and sets that lean along. Those stand still with less motion.
 */
export const pointer = {
  x: 0,
  y: 0,
  easedX: 0,
  easedY: 0,
  hasMoved: false,
  overControl: false,

  get swayX() {
    return motion.isReduced ? 0 : this.easedX;
  },

  get swayY() {
    return motion.isReduced ? 0 : this.easedY;
  },
};

export const toClipSpace = (clientX: number, clientY: number) => ({
  x: (clientX / innerWidth) * 2 - 1,
  y: 1 - (clientY / innerHeight) * 2,
});
