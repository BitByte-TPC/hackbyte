/** Game cartridges for the sponsors. The shell shows the tier, the label shows who it is. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Sponsor, TierId } from "@/content/sponsors";
import { download } from "../core/download";
import { createCanvas, createCanvasTexture, drawCentredLines, fitScale } from "./canvasText";
import { createEnamel } from "./materials";

/** One unit wide. The boxes in shelf.css have the same shape. */
export const CARTRIDGE = { width: 1, height: 1.12, depth: 0.2 };
/** The colour of each tier, also used for the edge of its shelf. */
export const TIER_COLORS: Record<TierId, string> = {
  title: "#5eea85",
  gold: "#ffc62e",
  silver: "#dfe5ef",
  food: "#d83000",
  platform: "#2732e5",
};

const LABEL = { width: 0.8, height: 0.74, y: -0.03 };
const LABEL_PX = { width: 640, height: 592, border: 16, strip: 132 };
const INK = "#0b0b10";

/** Two pixel steps on the shoulders, and a narrower part that goes into the console. */
function createShellGeometry() {
  const right: [number, number][] = [
    [0.41, -0.56],
    [0.41, -0.47],
    [0.5, -0.47],
    [0.5, 0.46],
    [0.45, 0.46],
    [0.45, 0.51],
    [0.4, 0.51],
    [0.4, 0.56],
  ];
  const left = right.map(([x, y]): [number, number] => [-x, y]).reverse();
  const outline = [...right, ...left].map(([x, y]) => new THREE.Vector2(x, y));
  const bevel = 0.014;
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: CARTRIDGE.depth - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  geometry.translate(0, 0, -CARTRIDGE.depth / 2 + bevel);
  return geometry;
}

const shellGeometry = createShellGeometry();
const labelGeometry = new THREE.PlaneGeometry(LABEL.width, LABEL.height);
const ridgeGeometry = new THREE.BoxGeometry(0.5, 0.018, 0.024);

/** Where the light streak on the metal shells is, from -1 to 1. The scene moves it. */
export const shine = { value: 0 };

const metal = (color: string) =>
  new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.62,
    roughness: 0.3,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });

/** Flat metal only looks like metal when something moves over it: a wide and a thin streak. */
function polish(material: THREE.MeshPhysicalMaterial, streak: string) {
  const color = { value: new THREE.Color(streak) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { shine, streakColor: color });
    shader.vertexShader = `varying vec3 vPlace;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvPlace = position;",
    );
    shader.fragmentShader = /* glsl */ `
      uniform float shine;
      uniform vec3 streakColor;
      varying vec3 vPlace;
      ${shader.fragmentShader}
    `.replace(
      "#include <emissivemap_fragment>",
      /* glsl */ `
      #include <emissivemap_fragment>
      float across = vPlace.x + vPlace.y * 0.45 - shine;
      float streak = smoothstep(0.17, 0.13, abs(across)) + smoothstep(0.045, 0.02, abs(across - 0.27));
      totalEmissiveRadiance += streakColor * streak;
    `,
    );
  };
  return material;
}

const shells: Record<TierId, THREE.Material> = {
  // See-through, so the board inside shows.
  title: new THREE.MeshPhysicalMaterial({
    color: TIER_COLORS.title,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  }),
  gold: polish(metal("#ffb20f"), "#8a5a08"),
  silver: polish(metal("#cfd6e2"), "#5d646f"),
  food: createEnamel(TIER_COLORS.food),
  platform: createEnamel(TIER_COLORS.platform),
};
const blankShell = new THREE.MeshPhysicalMaterial({
  color: "#2a2c34",
  roughness: 0.5,
  clearcoat: 0.4,
});

/** The electronics of the see-through cartridge. */
function createBoard() {
  const board = new THREE.Group();
  const parts = new Map<THREE.Material, THREE.BoxGeometry[]>();
  const add = (
    [width, height, depth]: [number, number, number],
    [x, y, z]: [number, number, number],
    material: THREE.Material,
  ) => {
    const group = parts.get(material) ?? [];
    group.push(new THREE.BoxGeometry(width, height, depth).translate(x, y, z));
    parts.set(material, group);
  };
  const base = new THREE.MeshStandardMaterial({ color: "#0a1f1a", roughness: 0.6 });
  const chip = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.35 });
  const contact = metal("#ffc23d");
  add([0.78, 1.04, 0.02], [0, -0.01, -0.03], base);
  add([0.22, 0.09, 0.05], [-0.2, 0.43, 0], chip);
  add([0.3, 0.06, 0.05], [0.16, 0.43, 0], chip);
  for (let i = 0; i < 8; i++) {
    add([0.012, 0.03, 0.03], [0.04 + i * 0.034, 0.385, 0], contact);
    add([0.012, 0.03, 0.03], [0.04 + i * 0.034, 0.475, 0], contact);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      add([0.022, 0.05, 0.05], [side * 0.445, -0.3 + i * 0.12, 0], i % 2 ? chip : contact);
    }
  }
  for (let i = 0; i < 15; i++) {
    add([0.03, 0.09, 0.026], [-0.35 + i * 0.05, -0.49, -0.028], contact);
  }
  // Nothing moves relative to the board. Draw each finish in a single call.
  for (const [material, boxes] of parts) {
    board.add(new THREE.Mesh(mergeGeometries(boxes), material));
  }
  return board;
}

/** A rectangle with one pixel missing in each corner. */
function fillNotched(
  context: CanvasRenderingContext2D,
  [x, y, width, height]: [number, number, number, number],
  notch: number,
) {
  context.fillRect(x + notch, y, width - notch * 2, height);
  context.fillRect(x, y + notch, width, height - notch * 2);
}

interface LabelText {
  name: string;
  paper: string;
  isDark: boolean;
}

function drawLabel({ name, paper, isDark }: LabelText) {
  const { width, height, border, strip } = LABEL_PX;
  const context = createCanvas(width, height);
  context.fillStyle = isDark ? "#fcfcfc" : INK;
  fillNotched(context, [0, 0, width, height], border);
  context.fillStyle = paper;
  context.fillRect(border, border, width - border * 2, height - strip - border);
  context.fillStyle = isDark ? INK : "#fcfcfc";
  const lines = [name.toUpperCase()];
  const scale = fitScale(context, lines, { width: width - border * 5, from: 9 });
  drawCentredLines(context, lines, { x: width / 2, y: height - strip / 2 - 2, scale });
  return context;
}

/** Fits the logo into the paper above the name. */
function drawLogo(context: CanvasRenderingContext2D, logo: ImageBitmap) {
  const { width, height, border, strip } = LABEL_PX;
  const room = { width: width - border * 2 - 48, height: height - strip - border - 44 };
  // As much ink for a wide wordmark as for a round badge, as far as the paper allows.
  const evenArea = Math.sqrt((room.width * room.height * 0.72) / (logo.width * logo.height));
  const scale = Math.min(room.width / logo.width, room.height / logo.height, evenArea);
  const drawn = { width: logo.width * scale, height: logo.height * scale };
  context.drawImage(
    logo,
    (width - drawn.width) / 2,
    border + (height - strip - border - drawn.height) / 2,
    drawn.width,
    drawn.height,
  );
}

function createCartridge(shell: THREE.Material, label: LabelText) {
  const context = drawLabel(label);
  const map = createCanvasTexture(context);
  const face = new THREE.Mesh(
    labelGeometry,
    // Matt paper, a little darker than white, so the glow of the screen does not wash out the logo.
    new THREE.MeshStandardMaterial({
      map,
      color: "#c4c6cb",
      transparent: true,
      roughness: 1,
      envMapIntensity: 0.25,
    }),
  );
  face.position.set(0, LABEL.y, CARTRIDGE.depth / 2 + 0.003);
  face.renderOrder = 2;
  const body = new THREE.Mesh(shellGeometry, shell);
  body.castShadow = true;
  const root = new THREE.Group();
  root.add(body, face);
  for (let i = 0; i < (shell === shells.title ? 0 : 3); i++) {
    const ridge = new THREE.Mesh(ridgeGeometry, shell);
    ridge.position.set(0, 0.4 + i * 0.042, CARTRIDGE.depth / 2);
    root.add(ridge);
  }
  return { root, context, map };
}

export function createSponsorCartridge(sponsor: Sponsor) {
  const paper = sponsor.logoPaper ?? "#ffffff";
  const { root, context, map } = createCartridge(shells[sponsor.tier], {
    name: sponsor.name,
    paper,
    isDark: Boolean(sponsor.logoPaper),
  });
  if (sponsor.tier === "title") {
    root.add(createBoard());
  }
  let hasAsked = false;
  return {
    root,
    /** Only once the shelf is on screen, so nobody else downloads the logos. */
    async loadLogo() {
      if (hasAsked) {
        return;
      }
      hasAsked = true;
      try {
        const file = await download(`/sponsor-logos/${sponsor.slug}.webp`, "picture");
        drawLogo(context, await createImageBitmap(file));
        map.needsUpdate = true;
      } catch (error) {
        console.error(`The logo of ${sponsor.name} is missing.`, error);
      }
    },
  };
}

/** The free spot at the end of the shelf. */
export function createBlankCartridge() {
  const { root, context, map } = createCartridge(blankShell, {
    name: "Your name here",
    paper: "#ffffff",
    isDark: false,
  });
  context.fillStyle = INK;
  const { width, height, strip } = LABEL_PX;
  drawCentredLines(context, ["?"], { x: width / 2, y: (height - strip) / 2, scale: 22 });
  map.needsUpdate = true;
  return { root };
}
