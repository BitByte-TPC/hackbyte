/** All sponsors as game cartridges, on the shelves of a game shop. Press one to play it. */
import * as THREE from "three";
import { LINKS } from "@/content/site";
import { SPONSORS, type TierId } from "@/content/sponsors";
import { hud } from "../core/hud";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { isPortrait, pointer, view } from "../core/viewport";
import {
  CARTRIDGE,
  TIER_COLORS,
  createBlankCartridge,
  createSponsorCartridge,
  shine,
} from "../kit/cartridge";
import { clamp, damp, easeInOutCubic, mix, smooth } from "../kit/math";
import { addSun, createCamera, createStage } from "../kit/stage";
import type { Host } from "../types";

const FOV = 30;
const CAMERA_Z = 13;
/** Height of the view at the depth of the cartridges. */
const VIEW_HEIGHT = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const ROOM_COLOR = "#0d0e13";
const LANDING_SECONDS = 0.55;
/** From the press until the page of the sponsor takes over. */
const PLUG_IN_SECONDS = 0.62;
const SHELF = { length: 30, height: 0.1, depth: 1.5 };
/** How far off screen something still counts as visible, in pixels. */
const OVERSCAN = 80;

const shelfGeometry = new THREE.BoxGeometry(SHELF.length, SHELF.height, SHELF.depth);
const edgeGeometry = new THREE.BoxGeometry(SHELF.length, 0.028, 0.02);
const shelfMaterial = new THREE.MeshPhysicalMaterial({
  color: "#1d1f27",
  roughness: 0.34,
  clearcoat: 0.6,
  clearcoatRoughness: 0.2,
});

function createShelfBoard() {
  const board = new THREE.Group();
  const plank = new THREE.Mesh(shelfGeometry, shelfMaterial);
  plank.receiveShadow = plank.castShadow = true;
  const edge = new THREE.Mesh(edgeGeometry, new THREE.MeshBasicMaterial());
  edge.position.z = SHELF.depth / 2 + 0.01;
  board.add(plank, edge);
  return { board, edge };
}

export function createShelf(host: Host) {
  const scene = createStage(ROOM_COLOR, 1.15, "#dfe6ff");
  const camera = createCamera(FOV, [0, 0, CAMERA_Z], [0, 0, 0]);
  addSun(scene, { color: "#ffffff", intensity: 2.4, from: [-4, 7, 10], shadowArea: 8 });
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 40),
    new THREE.MeshStandardMaterial({ color: ROOM_COLOR, roughness: 1, envMapIntensity: 0.4 }),
  );
  wall.position.z = -SHELF.depth / 2;
  wall.receiveShadow = true;
  scene.add(wall);

  const sponsored = SPONSORS.map(createSponsorCartridge);
  const cartridges = [...sponsored, createBlankCartridge()].map(({ root }, index) => {
    scene.add(root);
    const tier: TierId = SPONSORS[index]?.tier ?? "platform";
    return { root, tier, index, landed: 0, hover: 0, tiltX: 0, tiltY: 0 };
  });
  type Cartridge = (typeof cartridges)[number];

  /** One plank per row. How many rows there are depends on the window. */
  const boards: ReturnType<typeof createShelfBoard>[] = [];
  let focused: Cartridge | null = null;
  let hovered: Cartridge | null = null;
  let taken: Cartridge | null = null;
  let plugged = 0;

  function placeBoards(boxes: DOMRect[], unit: number) {
    const rows = new Map<number, { left: number; tier: TierId }>();
    boxes.forEach(({ left, bottom }, i) => {
      const key = Math.round(bottom);
      const row = rows.get(key);
      rows.set(key, { left: Math.min(left, row?.left ?? left), tier: cartridges[i].tier });
    });
    const visible = [...rows].filter(
      ([bottom]) => bottom > -OVERSCAN && bottom < view.height + OVERSCAN * 2,
    );
    visible.forEach(([bottom, { left, tier }], i) => {
      if (!boards[i]) {
        boards[i] = createShelfBoard();
        scene.add(boards[i].board);
      }
      const { board, edge } = boards[i];
      edge.material.color.set(TIER_COLORS[tier]);
      const start = (left - view.width / 2) * unit - 0.42;
      board.position.set(
        isPortrait() ? 0 : start + SHELF.length / 2,
        (view.height / 2 - bottom) * unit - SHELF.height / 2,
        0,
      );
    });
    boards.forEach(({ board }, i) => (board.visible = i < visible.length));
  }

  /** Out towards the visitor, then straight down into the console below the screen. */
  function updatePlugIn({ root, index }: Cartridge, dt: number) {
    if (!host.isActive("shelf")) {
      return;
    }
    plugged = clamp(plugged + dt / PLUG_IN_SECONDS);
    const out = easeInOutCubic(clamp(plugged / 0.5));
    const down = smooth(0.5, 1, plugged) ** 2;
    root.position.z += out * 2.6;
    root.position.y += out * 0.35 - down * 8;
    root.rotation.set(mix(root.rotation.x, 0, out), mix(root.rotation.y, 0, out), 0);
    if (plugged === 1) {
      sound.play("clunk");
      host.openSponsor(SPONSORS[index], { seamless: false });
    }
  }

  function updateCartridge(cartridge: Cartridge, box: DOMRect, unit: number, dt: number) {
    const { root } = cartridge;
    const size = box.width * unit;
    const x = (box.left + box.width / 2 - view.width / 2) * unit;
    // The ones on the right come a little later, so a row fills up from left to right.
    const threshold = view.height * (0.92 - 0.2 * (box.left / view.width));
    const before = cartridge.landed;
    if (motion.isReduced) {
      cartridge.landed = 1;
    } else if (before > 0 || box.top + box.height * 0.4 < threshold) {
      cartridge.landed = clamp(before + dt / LANDING_SECONDS);
    }
    const isOnScreen = box.bottom > -OVERSCAN && box.top < view.height + OVERSCAN;
    // Not there until it falls, and never from as high as the row above.
    root.visible = isOnScreen && cartridge.landed > 0;
    if (!root.visible) {
      return;
    }
    if (before < 1 && cartridge.landed === 1 && !motion.isReduced) {
      sound.play("clunk", { volume: 0.32, pitch: 1.5 - size * 0.18, pan: x * 0.2 });
    }
    const air = 1 - cartridge.landed ** 2;

    const isHeld = cartridge === hovered || cartridge === focused;
    cartridge.hover = damp(cartridge.hover, isHeld ? 1 : 0, 10, dt);
    const bottom = (view.height / 2 - box.bottom) * unit;
    const middle = bottom + (size * CARTRIDGE.height) / 2;
    const localX = clamp((pointer.easedX * (VIEW_HEIGHT / 2) * view.aspect - x) / size, -0.5, 0.5);
    const localY = clamp((pointer.easedY * (VIEW_HEIGHT / 2) - middle) / size, -0.5, 0.5);
    const follows = cartridge === hovered && !motion.isReduced;
    cartridge.tiltX = damp(cartridge.tiltX, follows ? -localY * 0.5 : 0, 9, dt);
    cartridge.tiltY = damp(cartridge.tiltY, follows ? localX * 0.8 : 0, 9, dt);

    root.scale.setScalar(size);
    root.position.set(
      x,
      middle + (air * 0.42 + cartridge.hover * 0.1) * size,
      cartridge.hover * 0.75,
    );
    root.rotation.set(
      cartridge.tiltX - pointer.swayY * 0.04,
      (1 - cartridge.hover) * -0.14 + cartridge.tiltY + pointer.swayX * 0.12 - air * 1.5,
      air * 0.12,
    );
  }

  function updateHover(boxes: DOMRect[]) {
    const x = ((pointer.x + 1) / 2) * view.width;
    const y = ((1 - pointer.y) / 2) * view.height;
    const isUnderPointer = ({ index }: Cartridge) => {
      const { left, right, top, bottom } = boxes[index];
      return x > left && x < right && y > top && y < bottom;
    };
    const next = (pointer.hasMoved && !taken && cartridges.find(isUnderPointer)) || null;
    if (next !== hovered) {
      hovered = next;
      focused = null;
      if (next) {
        sound.play("slide", { volume: 0.4, pitch: 1.2, pan: next.root.position.x * 0.2 });
      }
    }
  }

  return {
    scene,
    camera,

    /** For the keyboard: pulls out the cartridge a focused link belongs to. */
    focus(index: number) {
      focused = cartridges[index];
    },

    open(index: number) {
      if (index >= SPONSORS.length) {
        host.visit(LINKS.sponsor);
      } else if (motion.isReduced) {
        host.openSponsor(SPONSORS[index], { seamless: false });
      } else if (!taken) {
        taken = cartridges[index];
        plugged = 0;
        sound.play("slide", { pan: taken.root.position.x * 0.2 });
      }
    },

    enter() {
      // Coming back from a sponsor, everything still stands where it was.
      const isReturning = taken !== null;
      taken = focused = hovered = null;
      for (const cartridge of cartridges) {
        cartridge.landed = isReturning ? 1 : 0;
      }
      for (const { loadLogo } of sponsored) {
        void loadLogo();
      }
    },

    update(_progress: number, _time: number, dt: number) {
      const boxes = hud.getCartridgeBoxes();
      if (boxes[0].width === 0) {
        // Drawn ahead of time, while another page is open.
        return;
      }
      const unit = VIEW_HEIGHT / view.height;
      updateHover(boxes);
      // The streak on the metal follows the mouse, and the scroll.
      const streak = pointer.swayX * 0.5 + (boxes[0].top / view.height) * 0.9 + 2.1;
      shine.value = (((streak % 2) + 2) % 2) - 1;
      placeBoards(boxes, unit);
      cartridges.forEach((cartridge, i) => updateCartridge(cartridge, boxes[i], unit, dt));
      if (taken) {
        updatePlugIn(taken, dt);
      }
    },
  };
}
