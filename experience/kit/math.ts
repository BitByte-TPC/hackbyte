export const TAU = Math.PI * 2;

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const smooth = (from: number, to: number, value: number) => {
  const x = clamp((value - from) / (to - from));
  return x * x * (3 - 2 * x);
};

/** Eases `current` towards `target` at the same speed on every frame rate. */
export const damp = (current: number, target: number, speed: number, dt: number) =>
  mix(current, target, 1 - Math.exp(-speed * dt));

/** Ease out that overshoots a little before it settles. */
export const easeOutBack = (t: number) => {
  const k = t - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** Repeatable random numbers, so a scene is laid out the same way on every visit. */
export const seededRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};

export const pickRandom = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];
