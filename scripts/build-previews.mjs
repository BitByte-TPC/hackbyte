// Makes the tiny pictures that stand in while the real ones load. Run it when a picture changes.
//   npm run build-previews
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { parse } from "node:path";
import sharp from "sharp";

const listPictures = async (folder) =>
  (await readdir(folder)).filter((file) => file.endsWith(".webp")).sort();

/** Pins are part of the code, so there is never a pin without a picture. */
const pins = {};
for (const file of await listPictures("public/pins")) {
  const small = await sharp(`public/pins/${file}`)
    .resize(112, 112, { fit: "inside" })
    .webp({ quality: 45, alphaQuality: 70, effort: 6 })
    .toBuffer();
  pins[parse(file).name] = `data:image/webp;base64,${small.toString("base64")}`;
}
await writeFile("experience/kit/previews.json", JSON.stringify(pins));

/** Photos are drawn as 150 dots across until someone looks at them, so this is enough for that. */
await mkdir("public/photos/small", { recursive: true });
for (const file of await listPictures("public/photos")) {
  await sharp(`public/photos/${file}`)
    .resize(168)
    .webp({ quality: 50, effort: 6 })
    .toFile(`public/photos/small/${file}`);
}
