// Puts a photo on a name badge.
//   npm run set-photo -- mentors 3 photo.jpg
// The number is the person's place in CREW, in content/site.ts, starting at 1.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const CELL = 288;
const PREVIEW_CELL = 48;

const [group, place, photo] = process.argv.slice(2);
const index = Number(place) - 1;
if (!["mentors", "organisers", "speakers"].includes(group) || !(index >= 0) || !photo) {
  console.error("Use it like this: npm run set-photo -- mentors 3 photo.jpg");
  process.exit(1);
}

const file = `public/people/${group}.webp`;
const sheet = await readFile(file);
const { width, height } = await sharp(sheet).metadata();
const columns = width / CELL;
const row = Math.floor(index / columns);
const missing = Math.max(0, (row + 1) * CELL - height);
if (missing) {
  console.info(`The picture has a new row. Set rows to ${row + 1} in PHOTO_SHEETS.`);
}

const square = await sharp(photo)
  .rotate()
  .resize(CELL, CELL, { fit: "cover", position: "attention" })
  .toBuffer();
const extended = await sharp(sheet)
  .extend({ bottom: missing, background: "#ffffff" })
  .png()
  .toBuffer();
const result = await sharp(extended)
  .composite([{ input: square, left: (index % columns) * CELL, top: row * CELL }])
  .webp({ quality: 80, effort: 6 })
  .toBuffer();
await writeFile(file, result);
await sharp(result)
  .resize(columns * PREVIEW_CELL)
  .webp({ quality: 50, effort: 6 })
  .toFile(`public/people/small/${group}.webp`);
