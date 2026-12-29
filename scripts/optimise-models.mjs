// Shrinks a Blender export for the web, and puts a zipped copy next to it.
//   node scripts/optimise-models.mjs <in.glb> <out.glb>
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const REST = {
  translation: (node) => node.getTranslation(),
  rotation: (node) => node.getRotation(),
  scale: (node) => node.getScale(),
};

/** Blender bakes every bone into every clip. Drop the channels that never leave the rest pose. */
function dropStillChannels(document) {
  for (const clip of document.getRoot().listAnimations()) {
    for (const channel of clip.listChannels()) {
      const rest = REST[channel.getTargetPath()]?.(channel.getTargetNode());
      const values = channel.getSampler().getOutput().getArray();
      if (rest && values.every((v, i) => Math.abs(v - rest[i % rest.length]) < 1e-4)) {
        channel.dispose();
      }
    }
  }
}

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/optimise-models.mjs <in.glb> <out.glb>");
  process.exit(1);
}

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const document = await io.read(input);
await document.transform(
  resample(),
  dropStillChannels,
  prune(),
  dedup(),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);
await io.write(output, document);
await writeFile(`${output}.gz`, gzipSync(await readFile(output), { level: 9 }));
