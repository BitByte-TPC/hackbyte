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
