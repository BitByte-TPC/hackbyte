/** The mascot: a rigged model with seven clips and a head that can follow something. */
import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { beat } from "../core/sound";
import { assets } from "./assets";
import { materials } from "./materials";
import { clamp, damp } from "./math";

export type Clip = "idle" | "wave" | "hop" | "cheer" | "scared" | "knock" | "fall";

/** Material names in the Blender file, and what they become here. */
const MATERIALS: Record<string, THREE.Material> = {
  "ghost white vinyl": materials.vinyl,
  "eye gloss black": materials.eye,
  "inner ear": materials.ear,
  "eye highlight": materials.eyeHighlight,
  "ghost inside": materials.hollow,
};

interface PlayOptions {
  /** Seconds to blend out of the clip before it. */
  fade?: number;
  /** Play once, then do this. Loops without it. */
  then?: Clip;
}

export function createGhost({ castShadow = true } = {}) {
  const model = cloneSkinned(assets.ghost.scene);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {} as Record<Clip, THREE.AnimationAction>;
  for (const clip of assets.ghost.animations) {
    actions[clip.name as Clip] = mixer.clipAction(clip);
  }
  model.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.frustumCulled = false;
      object.castShadow = castShadow;
      object.receiveShadow = castShadow;
      object.material = MATERIALS[object.material.name] ?? materials.vinyl;
    }
  });
  const root = new THREE.Group();
  root.add(model);
  const head = model.getObjectByName("head");
  if (!head?.parent) {
    throw new Error("The ghost has no head bone");
  }
  const neck = head.parent;

  let current: Clip | null = null;
  let afterwards: Clip | null = null;

  const gaze = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 };
  const animatedHead = new THREE.Quaternion();
  let headWasTurned = false;
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const turn = new THREE.Quaternion();
  const toNeck = new THREE.Quaternion();
  const rootRotation = new THREE.Quaternion();

  function play(clip: Clip, { fade = 0.16, then }: PlayOptions = {}) {
    if (current === clip && !then) {
      return;
    }
    const action = actions[clip];
    if (current && current !== clip) {
      actions[current].fadeOut(fade);
    }
    action.reset().setLoop(then ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = Boolean(then);
    action.fadeIn(current ? fade : 0).play();
    current = clip;
    afterwards = then ?? null;
  }

  /** Turns the head in the ghost's own space, on top of whatever the clip does. */
  function turnHead() {
    neck.updateWorldMatrix(true, false);
    neck.getWorldQuaternion(toNeck).invert();
    toNeck.multiply(root.getWorldQuaternion(rootRotation));
    turn.setFromEuler(euler.set(gaze.pitch, gaze.yaw, 0, "YXZ"));
    head!.quaternion.premultiply(turn.premultiply(toNeck).multiply(toNeck.invert()));
  }

  play("idle");

  return {
    root,
    play,

    get clip() {
      return current;
    },

    /** Position inside the current clip, in seconds. */
    get clipTime() {
      return current ? actions[current].time : 0;
    },

    /** Shows one moment of a clip, 0 to 1. For movement that follows the scroll. */
    scrub(clip: Clip, position: number) {
      play(clip, { fade: 0.08 });
      const action = actions[clip];
      action.paused = true;
      action.time = clamp(position, 0, 0.9999) * action.getClip().duration;
    },

    look(yaw: number, pitch: number) {
      gaze.targetYaw = yaw;
      gaze.targetPitch = pitch;
    },

    update(dt: number) {
      const width = 1 - 0.02 * beat.value;
      model.scale.set(width, 1 + 0.035 * beat.value, width);

      // The mixer skips bones whose value did not change, so last frame's look is undone first.
      if (headWasTurned) {
        head.quaternion.copy(animatedHead);
      }
      mixer.update(dt);
      animatedHead.copy(head.quaternion);
      headWasTurned = true;

      if (afterwards && current && !actions[current].isRunning()) {
        play(afterwards, { fade: 0.2 });
      }
      gaze.yaw = damp(gaze.yaw, gaze.targetYaw, 7, dt);
      gaze.pitch = damp(gaze.pitch, gaze.targetPitch, 7, dt);
      if (Math.abs(gaze.yaw) + Math.abs(gaze.pitch) > 0.001) {
        turnHead();
      }
    },
  };
}
