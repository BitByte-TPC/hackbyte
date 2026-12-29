/** Everything that can happen to the picture as a whole. The numbers fade out on their own. */
import { crtPass } from "./postprocessing";
import { prefersReducedMotion } from "./viewport";

const CUT_SECONDS = 0.32;

const { uniforms } = crtPass;
const flashElement = document.getElementById("flash")!;
let flash = 0;

export const glass = {
  /** Tears the signal, for a hard cut between two scenes. */
  cut(strength: number) {
    uniforms.cut.value = prefersReducedMotion ? 0 : strength;
  },

  shake() {
    uniforms.shake.value = prefersReducedMotion ? 0 : 1;
  },

  /** Sends ripples out from a point on the glass, 0 to 1 from the bottom left. */
  knock(x: number, y: number) {
    uniforms.knock.value.set(x, y);
    uniforms.knockAge.value = 0;
  },

  /** A camera flash over the whole page. */
  flash(strength: number) {
    if (!prefersReducedMotion) {
      flash = strength;
    }
  },

  /** 1 is behind the tube, 0 is out in the open. */
  setAmount(amount: number) {
    uniforms.glass.value = amount;
    uniforms.glow.value = amount;
  },

  /** Lightens what the glass does while a scene without glass scrolls in or out. */
  blendTowardsFull(amount: number) {
    uniforms.glass.value = 1 + (uniforms.glass.value - 1) * amount;
    uniforms.glow.value = 1 + (uniforms.glow.value - 1) * amount;
  },

  pulseGlow(beat: number) {
    uniforms.glow.value *= 1 + 0.07 * beat;
  },

  tick(time: number, dt: number) {
    // Wrapped, because the shader hashes lose precision on large numbers.
    uniforms.time.value = time % 600;
    uniforms.knockAge.value += dt;
    uniforms.cut.value = Math.max(0, uniforms.cut.value - dt / CUT_SECONDS);
    uniforms.shake.value = Math.max(0, uniforms.shake.value - dt * 4);
    if (flash > 0) {
      flash = Math.max(0, flash - dt * 2.6);
      flashElement.style.opacity = String(flash);
    }
  },
};
