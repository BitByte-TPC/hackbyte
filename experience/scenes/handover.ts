/**
 * The thread through the site: something falls out of one scene and lands in the next.
 *
 * The ghost stays behind in the hero and again in 36 hours, so keycaps make those trips. A name
 * badge falls into the mentors, and he drops in again after them. Meanwhile both scenes hide their
 * own copy: this one starts where the first was and ends where the second will be.
 */
import * as THREE from "three";
import { STOPS } from "@/content/site";
import { motion } from "../core/motion";
import { isPortrait, view } from "../core/viewport";
import { createGhost } from "../kit/ghost";
import { createKeycap } from "../kit/keycap";
import { COLORS } from "../kit/materials";
import { CARD, createNameBadge } from "../kit/nameBadge";
import { TAU, mix, smooth } from "../kit/math";
import { addSun, createStage } from "../kit/stage";
import type { Anchor, SceneId, SceneModule } from "../types";
import { firstMentor } from "./lanyards";

const FOV = 30;
const DISTANCE = 20;
const HALF_HEIGHT = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DISTANCE;
/** The cube leaves the last chapter white, and turns into the snacks key on its way down. */
const CUBE_COLOR = "#e9ebef";

interface Faller {
  wrapper: THREE.Group;
  height: number;
  /** Size in mid air. 1 is half the screen. */
  sizeInAir: number;
  /** How it lies when it lands. */
  tilt: number;
}

const anchorPosition = new THREE.Vector3();
const anchorScale = new THREE.Vector3();

/** Where an anchor is on screen, and how tall. 1 is half the screen. */
function project({ object, height, standing }: Anchor, camera: THREE.PerspectiveCamera) {
  object.updateWorldMatrix(true, false);
  camera.updateMatrixWorld();
  anchorPosition.setFromMatrixPosition(object.matrixWorld);
  const size = object.getWorldScale(anchorScale).y * height;
  if (standing) {
    anchorPosition.y += size / 2;
  }
  const distance = anchorPosition.distanceTo(camera.position);
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  anchorPosition.project(camera);
  return {
    x: anchorPosition.x,
    y: anchorPosition.y,
    size: size / (distance * Math.tan(halfFov)),
  };
}

export function createHandover() {
  const scene = createStage(null, 0.62);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = DISTANCE;
  addSun(scene, { color: "#f4f7ff", intensity: 1.7, from: [-3, 5, 7] });
  addSun(scene, { color: COLORS.mint, intensity: 1.9, from: [5, 2, -5] });
  const pivot = new THREE.Group();
  scene.add(pivot);

  const createFaller = (
    object: THREE.Object3D,
    height: number,
    sizeInAir: number,
    tilt = 0,
  ): Faller => {
    object.position.y -= height / 2;
    const wrapper = new THREE.Group();
    wrapper.add(object);
    pivot.add(wrapper);
    return { wrapper, height, sizeInAir, tilt };
  };
  const snackStop = STOPS[1];
  const lateStop = STOPS[STOPS.length - 2];
  const cube = createKeycap(snackStop.key, { color: CUBE_COLOR, textScale: 1.5 });
  const lateKey = createKeycap(lateStop.key, { color: lateStop.hue, textScale: 1.5 });
  const ghost = createGhost({ castShadow: false });
  const cubeColor = new THREE.Color(CUBE_COLOR);
  const snackColor = new THREE.Color(snackStop.hue);

  const ghostFaller = createFaller(ghost.root, 2, 0.62);
  const badge = createNameBadge(firstMentor).face;
  badge.position.y = CARD.height / 2;
  const badgeFaller = createFaller(badge, CARD.height, 0.5);
  /** Keyed by the scene that is being left. */
  const fallers: Partial<Record<SceneId, Faller>> = {
    swarm: createFaller(cube.root, 0.6, 0.24, 0.5),
    hours: createFaller(lateKey.root, 0.6, 0.24, 0.6),
    claw: ghostFaller,
    lid: badgeFaller,
    lanyards: ghostFaller,
    ouija: ghostFaller,
  };
  /** Which way each one drifts: 1 is right. */
  const drift: Partial<Record<SceneId, number>> = {
    swarm: 1,
    hours: -1,
    claw: -1,
    lid: 1,
    lanyards: -1,
    ouija: -1,
  };

  return {
    scene,
    camera,

    /** @param progress how far the next scene has scrolled in, 0 to 1 */
    update(leaving: SceneId, from: SceneModule, to: SceneModule, progress: number, dt: number) {
      const faller = fallers[leaving];
      for (const { wrapper } of Object.values(fallers)) {
        wrapper.visible = wrapper === faller?.wrapper;
      }
      if (!faller || !to.arrival) {
        return;
      }
      const end = project(to.arrival, to.camera);
      end.y -= 2 * (1 - progress);
      // Not every scene has something that leaves. Then it drops in from above the screen.
      let start = { x: end.x + 0.1, y: 1.6, size: end.size };
      if (from.departure) {
        start = project(from.departure, from.camera);
        start.y += 2 * progress;
      }

      const travelled = smooth(0, 1, progress);
      const airborne = Math.sin(Math.PI * progress);
      const side = drift[leaving] ?? 1;
      const swing = airborne ** 2 * side * (isPortrait() ? 0.06 : 0.1);
      pivot.position.set(
        (mix(start.x, end.x, travelled) + swing) * HALF_HEIGHT * view.aspect,
        mix(start.y, end.y, travelled) * HALF_HEIGHT,
        0,
      );
      const restingSize = mix(start.size, end.size, travelled);
      const size = restingSize + airborne ** 2 * Math.max(0, faller.sizeInAir - restingSize);
      pivot.scale.setScalar(Math.max(0.001, (size * HALF_HEIGHT) / faller.height));

      const spin = motion.isReduced ? 0 : travelled * TAU;
      if (faller !== ghostFaller && faller !== badgeFaller) {
        pivot.rotation.set(faller.tilt + spin, 0, -spin);
        cube.material.color.lerpColors(cubeColor, snackColor, travelled);
        return;
      }
      if (side > 0) {
        pivot.rotation.set(0, spin, motion.isReduced ? 0 : airborne * 0.4);
      } else {
        pivot.rotation.set(0, 0, -spin);
      }
      if (faller === badgeFaller) {
        return;
      }
      ghost.play(progress > 0.05 && progress < 0.95 ? "fall" : "idle", { fade: 0.14 });
      ghost.update(dt);
    },
  };
}
