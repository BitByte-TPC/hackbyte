import { download } from "./download";

/** The display font as next/font named it, for text that is drawn on a canvas. */
const DISPLAY = getComputedStyle(document.documentElement).getPropertyValue("--font-display");
const [FAMILY] = DISPLAY.split(",").map((name) => name.trim().replaceAll(/["']/g, ""));

/** Jersey 10 at this size puts exactly one canvas pixel on each pixel of the glyph. */
const PIXEL_SIZE = 1400 / 75;

/** The browser never gives up on a font that got stuck on its way, so after this we fetch it. */
const PATIENCE_MS = 4000;

/** Height of a capital letter, in glyph pixels. */
export const CAP_HEIGHT = 10;

/** `scale` is how many canvas pixels make up one glyph pixel. */
export const displayFont = (scale: number) => `${PIXEL_SIZE * scale}px ${DISPLAY}`;

/** next/font picks the address of the file, so it has to be read from the styles. */
function findFontFile() {
  const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
  for (const rule of rules) {
    if (!(rule instanceof CSSFontFaceRule)) {
      continue;
    }
    const read = (property: string) => rule.style.getPropertyValue(property);
    const isDisplay = read("font-family").replaceAll(/["']/g, "") === FAMILY;
    // Browsers write the same range as U+0-FF or as U+??.
    const isLatin = /^U\+(0|\?\?)/i.test(read("unicode-range"));
    const file = /url\(["']?([^"')]+)/.exec(read("src"))?.[1];
    if (isDisplay && isLatin && file) {
      return file;
    }
  }
  throw new Error(`The styles have no file for the font "${FAMILY}".`);
}

async function rescueDisplayFont() {
  const file = await download(findFontFile(), "model");
  const font = new FontFace(FAMILY, await file.arrayBuffer());
  document.fonts.add(await font.load());
}

/** Text on a canvas does not change when its font arrives later, so the scenes wait for it. */
export async function loadDisplayFont() {
  const late = new Promise<"late">((resolve) => setTimeout(resolve, PATIENCE_MS, "late"));
  const result = await Promise.race([
    document.fonts.load(displayFont(3)).catch(() => "late" as const),
    late,
  ]);
  if (result === "late") {
    await rescueDisplayFont();
  }
}
