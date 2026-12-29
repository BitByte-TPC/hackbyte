/** The page of one sponsor: their sticker, large, on their own colour. */
import * as THREE from "three";
import { PRIZES } from "@/content/site";
import type { Sponsor } from "@/content/sponsors";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { isPortrait, pointer, view } from "../core/viewport";
import { createPin } from "../kit/badges";
import { clamp, damp, easeInOutCubic, easeOutBack, mix } from "../kit/math";
import { addSun, createStage, hitTest } from "../kit/stage";
import {
  STICKER_TONES,
  createSticker,
  createStickerCamera,
  getHeldPose,
  type Sticker,
} from "../kit/stickers";

const SETTLE_SECONDS = 0.85;
const PIN_SECONDS = 0.5;
/** Height of the view where the sticker rests. */
const VIEW_HEIGHT = 6.4;

/** Beside the text on a wide screen, above it on a phone. */
function getRestPose({ size }: Sticker) {
  const portrait = isPortrait();
  const width = VIEW_HEIGHT * view.aspect;
  const room = portrait ? { x: 0.8 * width, y: 1.75 } : { x: 0.44 * width, y: 3.2 };
  return {
    position: new THREE.Vector3(portrait ? 0 : 0.235 * width, portrait ? 1.45 : 0.1, 1),
    scale: Math.min(room.x / size.x, room.y / size.y),
    angle: portrait ? 0.07 : 0.09,
  };
}

export function createSponsorPage() {
  const background = new THREE.Color();
  const scene = createStage(null, 0.75);
  scene.background = background;
  const camera = createStickerCamera();
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ opacity: 0.26 }),
  );
  wall.position.z = -0.4;
  wall.receiveShadow = true;
  // The same light as on the laptop, so nothing jumps when the sticker arrives from there.
  addSun(scene, { color: "#ffffff", intensity: 2.6, from: [-5, 7, 11], shadowArea: 9 });
  const group = new THREE.Group();
  scene.add(wall, group);

  const stickers = new Map<string, Sticker>();
  let sticker: Sticker | null = null;
  let pin: THREE.Group | null = null;
  let settled = 0;
  let pinned = 0;
  let hasLanded = false;
  let isHovered = false;

  function getSticker(sponsor: Sponsor) {
    let next = stickers.get(sponsor.slug);
    if (!next) {
      next = createSticker(sponsor);
      stickers.set(sponsor.slug, next);
    }
    return next;
  }

  function updateHover({ mesh, peel }: Sticker, dt: number) {
    const next =
      settled === 1 &&
      pointer.hasMoved &&
      hitTest(pointer.easedX, pointer.easedY, camera, [mesh]).length > 0;
    if (next !== isHovered) {
      isHovered = next;
      if (next) {
        sound.play("peel");
      }
    }
    peel.value = damp(peel.value, isHovered ? 0.8 : 0, 8, dt);
  }

  return {
    scene,
    camera,

    show(sponsor: Sponsor) {
      group.clear();
      sticker = getSticker(sponsor);
      group.add(sticker.mesh);
      const prize = PRIZES.find((candidate) => candidate.sponsor === sponsor.name);
      pin = prize ? createPin(prize.pin) : null;
      if (pin) {
        pin.traverse((part) => (part.castShadow = true));
        group.add(pin);
      }
      background.set(STICKER_TONES[sponsor.tone][0]);
      settled = pinned = motion.isReduced ? 1 : 0;
      hasLanded = motion.isReduced;
    },

    /** @param progress how far the page has scrolled, in screens */
    update(progress: number, time: number, dt: number) {
      if (!sticker) {
        return;
      }
      settled = clamp(settled + dt / SETTLE_SECONDS);
      if (!hasLanded && settled > 0.86) {
        hasLanded = true;
        sound.play("slap");
      }
      const { mesh } = sticker;
      const held = getHeldPose(sticker);
      const rest = getRestPose(sticker);
      const eased = easeInOutCubic(settled);
      mesh.position.lerpVectors(held.position, rest.position, eased);
      mesh.scale.setScalar(mix(held.scale, rest.scale, eased));
      mesh.rotation.set(
        -pointer.swayY * 0.12 * eased,
        pointer.swayX * 0.2 * eased - 0.12 * eased,
        rest.angle * eased,
      );
      updateHover(sticker, dt);

      if (pin) {
        pinned = settled === 1 ? clamp(pinned + dt / PIN_SECONDS) : pinned;
        const portrait = isPortrait();
        const halfHeight = (sticker.size.y * rest.scale) / 2;
        const halfWidth = (sticker.size.x * rest.scale) / 2;
        const size = portrait ? 0.42 : 0.72;
        pin.visible = pinned > 0;
        pin.position.set(
          rest.position.x + halfWidth * (portrait ? 0.86 : 0.72),
          rest.position.y - halfHeight * (portrait ? 0.95 : 1.02) - size * 0.35,
          rest.position.z + 0.5 + (1 - easeOutBack(pinned)) * 3,
        );
        pin.scale.setScalar(size * mix(0.6, 1, pinned));
        pin.rotation.set(0.05, Math.sin(time * 0.9) * 0.5 + pointer.swayX * 0.4, -0.16);
      }
      group.position.y = progress * VIEW_HEIGHT;
    },
  };
}
