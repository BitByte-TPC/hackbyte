/**
 * One audio graph. Effects go straight to the master bus. The music passes two filters first, so
 * each scene can change how it is heard. Nothing loads until someone turns the monitor on, and a
 * choice to mute is remembered.
 */
import type { SceneId } from "../types";
import { prefersReducedMotion } from "./viewport";

const EFFECTS = [
  "alarm",
  "boom",
  "boop",
  "clunk",
  "crack",
  "cut",
  "fall",
  "key",
  "knock",
  "peel",
  "ping",
  "power",
  "press",
  "shatter",
  "shutter",
  "slap",
  "slide",
  "swarm",
  "tick",
  "whirr",
  "win",
] as const;

export type Effect = (typeof EFFECTS)[number];

const EFFECT_GAIN: Partial<Record<Effect, number>> = {
  alarm: 0.45,
  boom: 1.1,
  boop: 0.65,
  clunk: 0.7,
  cut: 0.5,
  fall: 0.55,
  key: 0.55,
  ping: 0.7,
  press: 0.5,
  slide: 0.6,
  tick: 0.22,
  whirr: 0.35,
};

/** Effects that push the music down for a moment, and how far. */
const MUSIC_DUCK: Partial<Record<Effect, number>> = {
  alarm: 0.5,
  knock: 0.7,
  power: 0.6,
  win: 0.55,
};

/**
 * "Enter the Party" by Kevin MacLeod, CC BY 4.0, 120 bpm. See CREDITS.md. The intro plays once, then
 * the 40 bars between `loopStart` and `loopEnd` repeat.
 */
const TRACK = {
  url: "/music/party.mp3",
  loopStart: 32.442,
  loopEnd: 112.442,
  firstBeat: 0.442,
  beatSeconds: 0.5,
  level: 0.6,
};

interface Mood {
  lowpass: number;
  highpass: number;
  level: number;
  speed: number;
}

const OPEN_AIR: Mood = { lowpass: 20000, highpass: 20, level: 1, speed: 1 };
const BROKEN_GLASS: Mood = { ...OPEN_AIR, level: 1.3 };

/** The schedule page borrows the hero's room, but not its muffled music. */
export type MusicScene = SceneId | "schedule";

/** How each scene hears the music. Scenes that are not listed hear it in full. */
const MOODS: Partial<Record<MusicScene, Mood>> = {
  boot: { ...OPEN_AIR, lowpass: 300, level: 0 },
  room: { ...OPEN_AIR, lowpass: 900, level: 0.9 },
  lid: { ...OPEN_AIR, lowpass: 9000, highpass: 240, level: 0.9 },
  ouija: { ...OPEN_AIR, lowpass: 520, level: 1.1, speed: 0.92 },
  menu: { ...OPEN_AIR, lowpass: 3000, highpass: 480, level: 0.75 },
  crew: { ...OPEN_AIR, level: 0.8 },
  photos: { ...OPEN_AIR, level: 0.8 },
  out: { ...OPEN_AIR, lowpass: 700, level: 0.9 },
};

const STORAGE_KEY = "hb-sound";

interface Graph {
  context: AudioContext;
  master: GainNode;
  effects: GainNode;
  lowpass: BiquadFilterNode;
  highpass: BiquadFilterNode;
  duck: GainNode;
  level: GainNode;
}

const buffers = new Map<Effect, AudioBuffer>();
const lastPlayed = new Map<Effect, number>();
let graph: Graph | null = null;
let music: AudioBufferSourceNode | null = null;
let musicPosition = 0;
let musicClock = 0;
let currentMood = "";
let enabled = false;
let onChange: ((enabled: boolean) => void) | null = null;

function savePreference(value: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    console.info("Storage is blocked, so the sound choice lasts for this visit only.");
  }
}

function readPreference() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

function buildGraph(): Graph {
  const context = new AudioContext();
  const createGain = (value: number) => {
    const node = context.createGain();
    node.gain.value = value;
    return node;
  };
  const createFilter = (type: BiquadFilterType, frequency: number) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = 0.6;
    return node;
  };

  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 4;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;

  const master = createGain(0);
  const effects = createGain(0.5);
  const lowpass = createFilter("lowpass", 300);
  const highpass = createFilter("highpass", 20);
  const duck = createGain(1);
  const level = createGain(0);

  master.connect(limiter).connect(context.destination);
  effects.connect(master);
  lowpass.connect(highpass).connect(duck).connect(level).connect(master);
  return { context, master, effects, lowpass, highpass, duck, level };
}

async function loadBuffer({ context }: Graph, url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return context.decodeAudioData(await response.arrayBuffer());
}

function loadSounds(target: Graph) {
  for (const name of EFFECTS) {
    loadBuffer(target, `/sfx/${name}.mp3`)
      .then((buffer) => buffers.set(name, buffer))
      .catch((error) => console.warn(`Sound "${name}" is missing.`, error));
  }
  loadBuffer(target, TRACK.url)
    .then((buffer) => startMusic(target, buffer))
    .catch((error) => console.warn("The music is missing.", error));
}

function startMusic({ context, lowpass }: Graph, buffer: AudioBuffer) {
  music = context.createBufferSource();
  music.buffer = buffer;
  music.loop = true;
  music.loopStart = TRACK.loopStart;
  music.loopEnd = Math.min(TRACK.loopEnd, buffer.duration);
  music.connect(lowpass);
  music.start();
  musicPosition = 0;
  musicClock = context.currentTime;
  currentMood = "";
}

function moodFor(scene: MusicScene, progress: number, glassBroken: boolean): Mood {
  if (glassBroken) {
    return BROKEN_GLASS;
  }
  const mood = MOODS[scene] ?? OPEN_AIR;
  if (scene !== "room") {
    return mood;
  }
  // The closer he walks to the glass, the clearer the music gets.
  const opening = Math.min(1, Math.max(0, progress * 1.6 - 0.5));
  return { ...mood, lowpass: mood.lowpass * 22 ** opening };
}

/** 1 on every beat, falling back to 0. Ghosts bounce on it. */
export const beat = { value: 0 };

export const sound = {
  get enabled() {
    return enabled;
  },

  onChange(listener: (enabled: boolean) => void) {
    onChange = listener;
  },

  /** The monitor is on: start with sound, unless this visitor muted the site before. */
  start() {
    sound.setEnabled(readPreference(), false);
  },

  setEnabled(value: boolean, remember = true) {
    enabled = value;
    onChange?.(value);
    if (remember) {
      savePreference(value);
    }
    if (value && !graph) {
      graph = buildGraph();
      loadSounds(graph);
    }
    if (!graph) {
      return;
    }
    const { context, master } = graph;
    master.gain.setTargetAtTime(value ? 1 : 0, context.currentTime, value ? 0.08 : 0.04);
    if (value) {
      void context.resume();
    } else {
      setTimeout(() => !enabled && void context.suspend(), 260);
    }
  },

  play(name: Effect) {
    const buffer = buffers.get(name);
    if (!enabled || !buffer || graph?.context.state !== "running") {
      return;
    }
    const { context, effects, duck } = graph;
    const now = context.currentTime;
    if (now - (lastPlayed.get(name) ?? -1) < 0.05) {
      return;
    }
    lastPlayed.set(name, now);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    const gain = context.createGain();
    gain.gain.value = EFFECT_GAIN[name] ?? 1;
    source.connect(gain).connect(effects);
    source.start();

    const duckTo = MUSIC_DUCK[name];
    if (duckTo !== undefined) {
      duck.gain.cancelScheduledValues(now);
      duck.gain.setTargetAtTime(duckTo, now, 0.02);
      duck.gain.setTargetAtTime(1, now + 0.3, 0.25);
    }
  },

  /** The music stops dead when the glass is hit, and comes back wide open once it breaks. */
  hitGlass(broke: boolean) {
    if (!graph || !music || !enabled) {
      return;
    }
    const { context, duck } = graph;
    const now = context.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setTargetAtTime(0, now, 0.006);
    duck.gain.setTargetAtTime(1, now + (broke ? 0.5 : 0.22), broke ? 0.01 : 0.05);
    if (broke) {
      setTimeout(() => sound.play("boom"), 480);
    }
  },

  /** Runs every frame: follows the beat, and changes the mood when the scene does. */
  tick(scene: MusicScene, progress: number, glassBroken: boolean) {
    beat.value = 0;
    if (!graph || !music || !enabled) {
      return;
    }
    const { context, lowpass, highpass, level, duck } = graph;
    const now = context.currentTime;
    musicPosition += (now - musicClock) * music.playbackRate.value;
    musicClock = now;
    while (musicPosition >= TRACK.loopEnd) {
      musicPosition -= TRACK.loopEnd - TRACK.loopStart;
    }
    if (context.state === "running" && !prefersReducedMotion) {
      const heardAt = musicPosition - (context.outputLatency || 0) - TRACK.firstBeat;
      const phase = (((heardAt / TRACK.beatSeconds) % 1) + 1) % 1;
      const loudness = Math.min(1, level.gain.value / TRACK.level) * duck.gain.value;
      beat.value = Math.exp(-phase * 5) * loudness;
    }

    const mood = moodFor(scene, progress, glassBroken);
    const key = [Math.round(Math.log2(mood.lowpass) * 6), mood.highpass, mood.level, mood.speed];
    if (key.join() === currentMood) {
      return;
    }
    currentMood = key.join();
    lowpass.frequency.setTargetAtTime(mood.lowpass, now, glassBroken ? 0.02 : 0.25);
    highpass.frequency.setTargetAtTime(mood.highpass, now, 0.2);
    level.gain.setTargetAtTime(mood.level * TRACK.level, now, glassBroken ? 0.02 : 0.35);
    music.playbackRate.setTargetAtTime(mood.speed, now, 0.5);
  },
};

// A wheel or a swipe cannot start audio in a browser, so the first real press does.
for (const type of ["pointerup", "keydown", "click"]) {
  addEventListener(
    type,
    () => {
      if (enabled && graph?.context.state === "suspended" && !document.hidden) {
        void graph.context.resume();
      }
    },
    { passive: true, capture: true },
  );
}

document.addEventListener("visibilitychange", () => {
  if (!graph || !enabled) {
    return;
  }
  void (document.hidden ? graph.context.suspend() : graph.context.resume());
});
