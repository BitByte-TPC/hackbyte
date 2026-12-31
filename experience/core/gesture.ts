/**
 * Tells one push of the wheel or trackpad from the next.
 *
 * A trackpad keeps sending events after the fingers lift. Those only fade, so a push counts when it
 * follows a real pause or clearly gets stronger again. A busy browser delivers events late or
 * merged, so events after an odd gap are not judged.
 */
const PAUSE_MS = 700;
const SHORT_PAUSE_MS = 150;
const RISING_EVENTS = 3;

export function createGestureDetector() {
  let lastStamp = -Infinity;
  let direction = 0;
  let eventGap = 16;
  let level = 0;
  let floor = 0;
  let peak = 0;
  let rising = 0;

  /**
   * @param delta scroll distance of this event
   * @param stamp the event's own time in milliseconds
   * @param canStep a new push can be accepted now, including a late follow-up
   * @returns true when a new gesture starts
   */
  return (delta: number, stamp: number, canStep: boolean) => {
    const gap = stamp - lastStamp;
    const size = Math.abs(delta);
    const sign = Math.sign(delta);
    lastStamp = stamp;

    const paused = gap > PAUSE_MS || (gap > SHORT_PAUSE_MS && size >= peak * 0.95);
    const turned = sign !== direction && size > 8;
    if (paused || turned) {
      direction = sign;
      level = floor = peak = size;
      rising = 0;
      eventGap = 16;
      return canStep;
    }
    if (sign !== direction) {
      return false;
    }

    const isLate = gap > Math.max(34, eventGap * 2.2);
    if (!isLate) {
      eventGap += (gap - eventGap) * 0.2;
      peak = Math.max(size, peak * Math.exp(-gap / 900));
      level += (size - level) * 0.3;
      if (!canStep || level < floor) {
        floor = level;
      }
      rising = canStep && size >= 4 && level > floor * 1.6 + 2 ? rising + 1 : 0;
    }
    if (rising < RISING_EVENTS) {
      return false;
    }
    floor = level;
    rising = 0;
    return true;
  };
}

type Direction = 1 | -1;

/** A single fresh push can survive the last part of a step and its cooldown. */
export function createStepBuffer() {
  let pending: Direction | null = null;
  let expires = 0;
  const canQueue = (now: number, end: number) => now >= end - 220;
  return {
    canQueue,
    clear() {
      pending = null;
    },
    offer(direction: Direction, now: number, end: number) {
      if (canQueue(now, end)) {
        pending = direction;
        expires = now + 450;
      }
    },
    take(now: number) {
      const result = now <= expires ? pending : null;
      pending = null;
      return result;
    },
  };
}
