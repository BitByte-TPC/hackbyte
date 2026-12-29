// Prepares the logo on a sponsor's cartridge: cut to its drawing, on plain paper, small.
//   npm run set-logo -- github logo.png
// The name is the sponsor's slug in content/sponsors.ts.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const MAX_WIDTH = 480;
const MAX_HEIGHT = 300;
/** Below this, every channel counts as dark. */
const DARK = 60;

const [slug, logo] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(slug ?? "") || !logo) {
  console.error("Use it like this: npm run set-logo -- github logo.png");
  process.exit(1);
}

const readPixels = async (picture) => {
  const { data, info } = await sharp(picture).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => (y * info.width + x) * info.channels;
  return { ...info, read: (x, y) => [...data.subarray(at(x, y), at(x, y) + 3)] };
};

/**
 * Cuts the empty paper off all four sides. A row or column with one or two specks is still empty, and
 * so is a blurry `edge` around it.
 */
async function cutToDrawing(picture, paper, { tolerance, edge = 0 }) {
  const { width, height, read } = await readPixels(picture);
  const inRow = new Array(height).fill(0);
  const inColumn = new Array(width).fill(0);
  for (let y = edge; y < height - edge; y++) {
    for (let x = edge; x < width - edge; x++) {
      if (read(x, y).some((channel, i) => Math.abs(channel - paper[i]) > tolerance)) {
        inRow[y]++;
        inColumn[x]++;
      }
    }
  }
  const isDrawn = (count) => count > 2;
  const [left, top] = [inColumn.findIndex(isDrawn), inRow.findIndex(isDrawn)];
  if (left < 0 || top < 0) {
    throw new Error("There is nothing on this picture. A white logo needs its dark background.");
  }
  const box = {
    left,
    top,
    width: inColumn.findLastIndex(isDrawn) - left + 1,
    height: inRow.findLastIndex(isDrawn) - top + 1,
  };
  return sharp(picture).extract(box).png().toBuffer();
}

/** The colour of a dark logo tile, or null if the logo sits on light paper. */
async function findDarkPaper(picture) {
  const { width, height, read } = await readPixels(picture);
  const inset = Math.ceil(Math.min(width, height) * 0.02);
  const corners = [
    read(inset, inset),
    read(width - 1 - inset, inset),
    read(inset, height - 1 - inset),
    read(width - 1 - inset, height - 1 - inset),
  ];
  return corners.every((corner) => Math.max(...corner) < DARK) ? corners[0] : null;
}

const WHITE = [255, 255, 255];
const onWhite = await sharp(logo).rotate().flatten({ background: "#ffffff" }).png().toBuffer();
const tile = await cutToDrawing(onWhite, WHITE, { tolerance: 26 });
const paper = await findDarkPaper(tile);
const drawing = paper ? await cutToDrawing(tile, paper, { tolerance: 30, edge: 3 }) : tile;

await mkdir("public/sponsor-logos", { recursive: true });
const file = `public/sponsor-logos/${slug}.webp`;
const { width, height, size } = await sharp(drawing)
  .resize(MAX_WIDTH, MAX_HEIGHT, { fit: "inside", withoutEnlargement: true })
  .webp({ quality: 84, effort: 6 })
  .toFile(file);
console.info(`${file}: ${width} x ${height}, ${Math.round(size / 1024)} KB`);

if (paper) {
  const hex = paper.map((channel) => channel.toString(16).padStart(2, "0")).join("");
  console.info(`This logo is made for a dark background. Add logoPaper: "#${hex}" to the sponsor.`);
}
if (width < 240 && height < 150) {
  console.warn("This is a small picture and will look soft. Ask the sponsor for a larger one.");
}
