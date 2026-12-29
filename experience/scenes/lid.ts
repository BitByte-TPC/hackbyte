/** Sponsors, the way hackers actually see them: stickers on a laptop. Click one to peel it off. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SPONSORS } from "@/content/sponsors";
import { hud } from "../core/hud";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createGhostBadge } from "../kit/badges";
import { clamp, damp, easeInOutCubic, easeOutBack, mix, smooth } from "../kit/math";
import { addSun, createStage, hitTest } from "../kit/stage";
import {
  STICKER_TONES,
  createSticker,
  createStickerCamera,
  getHeldPose,
  type Sticker,
} from "../kit/stickers";
import type { Anchor, Host } from "../types";

/** Everything is stuck on after this many seconds: one sticker on every sixteenth note of the music. */
const STICK_SECONDS = 2.72;
/** How far into its flight a sticker touches the lid. */
const TOUCHDOWN = 0.87;
const LID_COLOR = "#e6e9ec";
/** From the click until the page of the sponsor takes over. */
const FLIGHT_SECONDS = 1.05;
/** A sticker that comes back from its page waits for the picture to settle. */
const RETURN_DELAY = 0.35;

function stickOnto(laptop: THREE.Group, sticker: Sticker, index: number) {
  const [x, y, angle] = sticker.sponsor.at;
  const layer = 0.13 + index * 0.004;
  sticker.mesh.visible = false;
  laptop.add(sticker.mesh);
  return { ...sticker, x, y, angle, layer, stuck: 0, wait: 0 };
}

/** The colour of a sticker, spreading out behind it until it is all there is. */
function createFlood() {
  const flood = new THREE.Mesh(
    new THREE.CircleGeometry(1, 72),
    new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false }),
  );
  flood.renderOrder = 10;
  flood.visible = false;
  return flood;
}

export function createLid(host: Host) {
  const scene = createStage(LID_COLOR, 0.75);
  const camera = createStickerCamera();
  const laptop = new THREE.Group();
  scene.add(laptop);

  const lid = new THREE.Mesh(
    new RoundedBoxGeometry(8.7, 5.9, 0.24, 8, 0.2),
    new THREE.MeshPhysicalMaterial({
      color: "#24262d",
      metalness: 0.75,
      roughness: 0.42,
      clearcoat: 0.15,
    }),
  );
  lid.receiveShadow = lid.castShadow = true;
  const base = new THREE.Mesh(
    new RoundedBoxGeometry(8.7, 5.9, 0.3, 6, 0.2),
    new THREE.MeshPhysicalMaterial({ color: "#15161a", metalness: 0.7, roughness: 0.45 }),
  );
  base.position.set(0, -0.04, -0.32);
  base.castShadow = true;
  laptop.add(lid, base);

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: LID_COLOR, roughness: 1 }),
  );
  // Far enough down for the corner that dips the deepest when the laptop leans.
  table.position.z = -2.1;
  table.receiveShadow = true;
  scene.add(table);
  addSun(scene, { color: "#ffffff", intensity: 2.6, from: [-5, 7, 11], shadowArea: 9 });

  const stickers = SPONSORS.map((sponsor, i) => stickOnto(laptop, createSticker(sponsor), i));
  const flood = createFlood();
  scene.add(flood);

  const badge = createGhostBadge();
  badge.scale.setScalar(0.62);
  badge.position.set(0.15, -0.45, 0.22);
  const feet = new THREE.Object3D();
  feet.position.y = -1;
  badge.add(feet);
  laptop.add(badge);
  const anchor: Anchor = { object: feet, height: 2, standing: true, hide: badge };

  let elapsed = 0;
  let bump = 0;
  let hovered: (typeof stickers)[number] | null = null;
  let underPointer: (typeof stickers)[number] | null = null;
  /** The sticker that is on its way to its own page, or already there. */
  let taken: (typeof stickers)[number] | null = null;
  let flown = 0;
  const from = {
    position: new THREE.Vector3(),
    rotation: new THREE.Euler(),
    scale: 1,
  };

  function stickerAt(x: number, y: number) {
    const visible = stickers.filter(({ mesh }) => mesh.visible);
    const hits = hitTest(
      x,
      y,
      camera,
      visible.map(({ mesh }) => mesh),
    ).map(({ object }) => object);
    // Stickers overlap, so the one stuck on last wins.
    return visible.findLast(({ mesh }) => hits.includes(mesh)) ?? null;
  }

  function hover(next: typeof hovered) {
    if (next !== hovered) {
      hovered = next;
      hud.toast(next?.sponsor.name ?? null);
      // While they are still landing, the one on top changes without anyone touching it.
      if (next && elapsed > STICK_SECONDS) {
        sound.play("peel", { pan: next.mesh.position.x * 0.2 });
      }
    }
  }

  function takeOff(sticker: (typeof stickers)[number]) {
    if (taken) {
      return;
    }
    hover(null);
    taken = sticker;
    flown = 0;
    sound.play("peel", { pan: sticker.x * 0.2 });
    if (motion.isReduced) {
      host.openSponsor(sticker.sponsor, { seamless: false });
      return;
    }
    hud.setPeeling(true);
    const { mesh } = sticker;
    scene.attach(mesh);
    mesh.renderOrder = 11;
    from.position.copy(mesh.position);
    from.rotation.copy(mesh.rotation);
    from.scale = mesh.scale.x;
    const [color] = STICKER_TONES[sticker.sponsor.tone];
    flood.material.color.set(color);
  }

  function putBack() {
    hud.setPeeling(false);
    if (taken) {
      laptop.add(taken.mesh);
      taken.mesh.renderOrder = 0;
      taken.mesh.visible = false;
      taken.peel.value = 0;
      taken.stuck = 0;
      taken = null;
      flood.visible = false;
    }
  }

  /** First the sticker lets go of the laptop, then it comes to the camera and brings its colour. */
  function updateFlight(sticker: (typeof stickers)[number], dt: number) {
    if (!host.isActive("lid")) {
      putBack();
      return;
    }
    flown = Math.min(1, flown + dt / FLIGHT_SECONDS);
    const { mesh, peel } = sticker;
    const held = getHeldPose(sticker);
    const release = easeOutBack(clamp(flown / 0.34));
    const approach = easeInOutCubic(clamp((flown - 0.2) / 0.8));
    const swing = Math.sin(Math.PI * approach);
    peel.value = 1.25 * smooth(0, 0.22, flown) * (1 - smooth(0.4, 0.85, flown));
    mesh.position.lerpVectors(from.position, held.position, approach);
    mesh.position.z += 0.5 * release * (1 - approach);
    mesh.rotation.set(
      mix(from.rotation.x, 0, approach) - swing * 0.5,
      mix(from.rotation.y, 0, approach) + swing * 0.85,
      mix(from.rotation.z, 0, approach) - 0.12 * release * (1 - approach),
    );
    mesh.scale.setScalar(mix(from.scale, held.scale, approach));

    const spread = smooth(0.3, 0.96, flown);
    flood.visible = spread > 0;
    flood.position.set(mesh.position.x, mesh.position.y, 0);
    flood.scale.setScalar(0.001 + spread ** 2 * 18);
    if (flown === 1) {
      hud.setPeeling(false);
      host.openSponsor(sticker.sponsor, { seamless: true });
    }
  }

  function updateSticker(sticker: (typeof stickers)[number], index: number, dt: number) {
    const { mesh, peel, x, y, angle, layer } = sticker;
    if (elapsed / STICK_SECONDS < 0.02 + index * 0.046) {
      mesh.visible = false;
      sticker.stuck = 0;
      return;
    }
    if (sticker.wait > 0) {
      sticker.wait -= dt;
      return;
    }
    mesh.visible = true;
    const before = sticker.stuck;
    sticker.stuck = motion.isReduced ? 1 : clamp(before + dt / 0.34);
    if (before < TOUCHDOWN && sticker.stuck >= TOUCHDOWN) {
      bump = motion.isReduced ? 0 : 1;
      // Each one lands a little higher than the last, so a full lid sounds like a run and not a volley.
      const pitch = 0.88 + (index / stickers.length) * 0.5;
      sound.play("slap", { pitch, pan: x * 0.2 });
    }
    peel.value = damp(peel.value, sticker === hovered ? 1 : 0, 9, dt);
    mesh.scale.setScalar((2.6 - 1.6 * easeOutBack(sticker.stuck)) * (1 + 0.07 * peel.value));
    // While the pointer is on it, only the bottom left corner still holds on.
    mesh.rotation.set(peel.value * -0.1, peel.value * -0.16, angle + peel.value * 0.05);
    const height = (1 - Math.min(1, sticker.stuck / TOUCHDOWN)) * 3 + peel.value * 0.2;
    mesh.position.set(x, y, layer + height);
    mesh.material.opacity = Math.min(1, sticker.stuck * 4);
  }

  return {
    scene,
    camera,
    arrival: anchor,

    /** Peels a sticker off and opens the page of that sponsor. */
    open(index: number) {
      takeOff(stickers[index]);
    },

    /** For the keyboard: lifts the sticker a focused link belongs to. */
    focus(index: number) {
      hover(stickers[index] ?? null);
    },

    enter() {
      const returning = taken;
      putBack();
      elapsed = returning || motion.isReduced ? STICK_SECONDS : 0;
      if (returning) {
        returning.wait = RETURN_DELAY;
      }
    },

    click(x: number, y: number) {
      const sticker = stickerAt(x, y);
      if (sticker) {
        takeOff(sticker);
      }
    },

    isHot: () => hovered !== null,

    update(_progress: number, _time: number, dt: number, presence: number) {
      // Nothing sticks until most of the laptop is on screen.
      if (presence > 0.5) {
        elapsed += dt;
      }
      const portrait = isPortrait();
      bump = Math.max(0, bump - dt * 7);
      laptop.scale.setScalar(portrait ? 0.4 : 0.74);
      laptop.position.set(portrait ? 0 : 2.05, portrait ? 0.9 : 0, -bump * 0.12);
      laptop.rotation.set(
        -0.32 - pointer.swayY * 0.1,
        0.16 + pointer.swayX * 0.16,
        portrait ? 0.12 : -0.1,
      );
      badge.rotation.set(pointer.swayY * -0.25, pointer.swayX * 0.4, 0);
      if (!taken && pointer.hasMoved) {
        const next = stickerAt(pointer.easedX, pointer.easedY);
        // Only when it changes, so a resting mouse does not fight the keyboard.
        if (next !== underPointer) {
          underPointer = next;
          hover(next);
        }
      }
      stickers.forEach((sticker, i) => {
        if (sticker === taken) {
          updateFlight(sticker, dt);
        } else {
          updateSticker(sticker, i, dt);
        }
      });
    },
  };
}
