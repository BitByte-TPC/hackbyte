import assert from "node:assert/strict";
import test from "node:test";
import { createFrameMonitor } from "../experience/core/quality.ts";
import { seamRows } from "../experience/core/seam.ts";
import { createGestureDetector, createStepBuffer } from "../experience/core/gesture.ts";
import { swarmCount } from "../experience/scenes/swarmCount.ts";

test("the scissor includes both possible seam samples and their filtered neighbours", () => {
  for (const [cssHeight, height] of [
    [390, 585],
    [844, 1266],
    [933, 1633],
    [900, 450],
  ]) {
    for (let step = 0; step <= 100; step++) {
      const progress = step / 100;
      const { rows, currentEnd, nextStart } = seamRows(cssHeight, height, progress);
      assert.ok(currentEnd <= height && nextStart >= 0);
      assert.ok(currentEnd - nextStart < height * 0.1);
      for (let y = 0; y < height; y++) {
        // Match seamPass with the full range of possible hash thresholds.
        const offset = (y + 0.5) / height - progress;
        const band = 0.3 * Math.sin(progress * 3.14159) + 0.0001;
        const position = (Math.floor(offset * rows) + 0.5) / rows / band + 0.5;
        const sample = Math.abs(offset) * height - 0.5;
        if (position > 0) assert.ok(Math.ceil(sample) < currentEnd);
        if (position <= 1) assert.ok(Math.floor(height - 1 - sample) >= nextStart);
      }
    }
  }
});

test("departing instances finish their flight and reappear on the first reverse frame", () => {
  for (const total of [6329, 2600]) {
    const count = (stat) => swarmCount(stat, 1.6, total, 450, 90);
    assert.deepEqual([0, 0.999, 1, 1.999, 2, 1.999, 1, 0.999].map(count), [
      total,
      total,
      450,
      450,
      90,
      450,
      450,
      total,
    ]);
    assert.equal(swarmCount(2, 2, total, 450, 90), 90);
    assert.equal(swarmCount(2, 2.1, total, 450, 90), total);
  }
});

test("quality needs sustained pressure, counts visible stalls and recovers one level at a time", () => {
  const monitor = createFrameMonitor();
  let now = 0;
  monitor.tick(now);
  const run = (frames, ms) => {
    for (let i = 0; i < frames; i++) monitor.tick((now += ms));
    return monitor.quality;
  };
  assert.equal(run(1, 550), 1);
  assert.equal(run(32, 16), 1);
  assert.equal(run(4, 250), 0.8);
  assert.equal(run(50, 30), 0.8);
  assert.equal(run(500, 30), 0.5);
  assert.equal(run(450, 16), 0.5);
  assert.equal(run(120, 16), 0.64);
  assert.equal(run(2000, 16), 1);
});

test("tab resume discards both the hidden interval and incomplete overload history", () => {
  const monitor = createFrameMonitor();
  monitor.tick(0);
  monitor.tick(510);
  monitor.reset();
  assert.equal(monitor.tick(61000), 0);
  monitor.tick(61510);
  assert.equal(monitor.quality, 1);
  monitor.tick(62020);
  assert.equal(monitor.quality, 0.8);
});

test("intermittent stalls at high refresh do not lower quality", () => {
  const monitor = createFrameMonitor();
  let now = 0;
  monitor.tick(now);
  for (let i = 1; i <= 1200; i++) {
    monitor.tick((now += i % 60 ? 1000 / 120 : 70));
  }
  assert.equal(monitor.quality, 1);
});

test("one late follow-up; reversal replaces stale direction, cancellation and expiry discard it", () => {
  const buffer = createStepBuffer();
  buffer.offer(1, 900, 1500);
  assert.equal(buffer.take(950), null);
  buffer.offer(1, 1350, 1500);
  buffer.offer(1, 1420, 1500);
  assert.equal(buffer.take(1600), 1);
  assert.equal(buffer.take(1610), null);
  buffer.offer(1, 1350, 1500);
  buffer.offer(-1, 1400, 1500);
  assert.equal(buffer.take(1600), -1);
  buffer.offer(1, 1500, 1500);
  buffer.clear();
  assert.equal(buffer.take(1600), null);
  buffer.offer(1, 1500, 1500);
  assert.equal(buffer.take(2300), null);
});

test("trackpad decay through the queue window does not become a second push", () => {
  const detect = createGestureDetector();
  assert.ok(detect(120, 0, true));
  for (let t = 16; t < 1600; t += 16) {
    assert.equal(detect(120 * Math.exp(-t / 350), t, t >= 1280), false);
  }
  assert.ok(detect(120, 1800, true));
});

test("a trackpad reversal can replace a late push without waiting for a pause", () => {
  const detect = createGestureDetector();
  const buffer = createStepBuffer();
  const push = (delta, time) => {
    if (detect(delta, time, buffer.canQueue(time, 1500))) {
      buffer.offer(Math.sign(delta), time, 1500);
    }
  };
  push(40, 1280);
  push(-2, 1296);
  push(-35, 1312);
  push(-24, 1328);
  assert.equal(buffer.take(1600), -1);
  assert.equal(buffer.take(1616), null);
});
