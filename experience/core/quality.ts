const LEVELS = [1, 0.8, 0.64, 0.5];
const WINDOW_MS = 500;

/** Use visible wall time, independent of the step limit on the simulation. */
export function createFrameMonitor() {
  let level = 0;
  let last: number | null = null;
  let elapsed = 0;
  let frames = 0;
  let slow = 0;
  let overloaded = 0;
  let stable = 0;
  let cooldown = 0;

  function reset() {
    last = null;
    elapsed = frames = slow = overloaded = stable = 0;
  }

  return {
    reset,
    get quality() {
      return LEVELS[level];
    },
    tick(now: number) {
      const interval = last === null ? 0 : now - last;
      last = now;
      if (interval <= 0) return 0;
      if (cooldown > 0) {
        cooldown = Math.max(0, cooldown - interval);
        return interval;
      }
      elapsed += interval;
      frames++;
      if (interval > 22) slow++;
      if (elapsed >= WINDOW_MS) {
        const share = slow / frames;
        overloaded = share > 0.2 ? overloaded + 1 : 0;
        stable = share < 0.05 ? stable + elapsed : 0;
        if (overloaded >= 2 || stable >= 8500) {
          const next = level + (overloaded >= 2 ? 1 : -1);
          if (next >= 0 && next < LEVELS.length) {
            level = next;
            cooldown = 1500;
          }
          overloaded = stable = 0;
        }
        elapsed = frames = slow = 0;
      }
      return interval;
    },
  };
}
