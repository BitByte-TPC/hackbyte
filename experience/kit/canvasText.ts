/** Text drawn on a canvas in the pixel font, for use as a texture. */
import * as THREE from "three";
import { CAP_HEIGHT, displayFont } from "../core/fonts";

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  return context;
}

export function createCanvasTexture({ canvas }: CanvasRenderingContext2D) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Draws lines of centred text around a point. `lineGap` is in glyph pixels. */
export function drawCentredLines(
  context: CanvasRenderingContext2D,
  lines: string[],
  { x, y, scale, lineGap = 3 }: { x: number; y: number; scale: number; lineGap?: number },
) {
  const capHeight = CAP_HEIGHT * scale;
  const lineHeight = capHeight + lineGap * scale;
  const blockHeight = lines.length * lineHeight - lineGap * scale;
  context.font = displayFont(scale);
  lines.forEach((line, i) =>
    context.fillText(line, x, y - blockHeight / 2 + capHeight + i * lineHeight),
  );
}

/** Two lines that are as even as possible, so the letters can be large. */
export function splitEvenly(name: string) {
  const words = name.toUpperCase().split(" ");
  const splits = words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length));
  return splits.sort((a, b) => longest(a) - longest(b))[0] ?? words;
}

/** The largest scale, in half steps, at which every line fits. */
export function fitScale(
  context: CanvasRenderingContext2D,
  lines: string[],
  { width, from, to = 2 }: { width: number; from: number; to?: number },
) {
  let scale = from;
  const isTooWide = () => {
    context.font = displayFont(scale);
    return lines.some((line) => context.measureText(line).width > width);
  };
  while (scale > to && isTooWide()) {
    scale -= 0.5;
  }
  return scale;
}
