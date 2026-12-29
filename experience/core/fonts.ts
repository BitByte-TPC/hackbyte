/** The display font as next/font named it, for text that is drawn on a canvas. */
const DISPLAY = getComputedStyle(document.documentElement).getPropertyValue("--font-display");

/** Jersey 10 at this size puts exactly one canvas pixel on each pixel of the glyph. */
const PIXEL_SIZE = 1400 / 75;

/** Height of a capital letter, in glyph pixels. */
export const CAP_HEIGHT = 10;

/** `scale` is how many canvas pixels make up one glyph pixel. */
export const displayFont = (scale: number) => `${PIXEL_SIZE * scale}px ${DISPLAY}`;

export const loadDisplayFont = () => document.fonts.load(displayFont(3));
