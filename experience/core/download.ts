/**
 * Downloads that survive bad internet. A few run at a time, the most needed ones first. One that
 * breaks or goes quiet is tried again for as long as the page is open, from where it stopped if the
 * server can do that.
 */

/** Most needed first. */
const ORDER = ["model", "preview", "picture", "effect", "music"] as const;
export type Need = (typeof ORDER)[number];

const MAX_AT_ONCE = 6;
/** Without a single new byte for this long, a connection counts as dead. */
const QUIET_MS = 12_000;
const RETRY_DELAYS_MS = [300, 1000, 2500, 5000];

interface Turn {
  rank: number;
  start: () => void;
}

const running = new Set<Turn>();
const queue: Turn[] = [];

/** Nothing starts next to something that is needed more, because the two would share the internet. */
const canStart = ({ rank }: Turn) =>
  running.size < MAX_AT_ONCE && [...running].every((other) => other.rank >= rank);

function startNext() {
  while (queue.length > 0 && canStart(queue[0])) {
    const turn = queue.shift()!;
    running.add(turn);
    turn.start();
  }
}

function takeTurn(need: Need) {
  return new Promise<Turn>((resolve) => {
    const turn: Turn = { rank: ORDER.indexOf(need), start: () => resolve(turn) };
    queue.push(turn);
    queue.sort((a, b) => a.rank - b.rank);
    startNext();
  });
}

function endTurn(turn: Turn) {
  running.delete(turn);
  startNext();
}

/** Waits a little longer each time, but goes on at once when the internet comes back. */
function waitToRetry(attempt: number) {
  const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      removeEventListener("online", done);
      resolve();
    };
    const timer = setTimeout(done, delay);
    addEventListener("online", done);
  });
}

/** The server has answered, and trying again would not change what it says. */
class RefusedError extends Error {}

interface Partial {
  chunks: Uint8Array<ArrayBuffer>[];
  received: number;
  /** Unknown when the server compresses the file on the way. Such a file cannot be resumed. */
  total: number | null;
}

function startOver(partial: Partial) {
  Object.assign(partial, { chunks: [], received: 0, total: null });
}

function readTotal({ headers }: Response) {
  return headers.has("Content-Encoding") ? null : Number(headers.get("Content-Length")) || null;
}

/** Adds to `partial` until the file is complete. Throws when the connection is lost. */
async function readInto(partial: Partial, url: string, onProgress?: (share: number) => void) {
  const controller = new AbortController();
  let timer = 0;
  const expectBytes = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => controller.abort(), QUIET_MS);
  };
  expectBytes();
  try {
    const canResume = partial.total !== null && partial.received > 0;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: canResume ? { Range: `bytes=${partial.received}-` } : {},
    });
    if (response.status >= 400 && response.status < 500) {
      throw new RefusedError(`${url} answered ${response.status}`);
    }
    if (!response.ok || !response.body) {
      throw new Error(`${url} answered ${response.status}`);
    }
    const isRest = response.headers.get("Content-Range")?.endsWith(`/${partial.total}`);
    if (!isRest) {
      startOver(partial);
      partial.total = readTotal(response);
    }
    const reader = response.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      expectBytes();
      partial.chunks.push(part.value);
      partial.received += part.value.length;
      if (partial.total) {
        onProgress?.(partial.received / partial.total);
      }
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function download(url: string, need: Need, onProgress?: (share: number) => void) {
  const partial: Partial = { chunks: [], received: 0, total: null };
  for (let attempt = 0; ; attempt++) {
    const turn = await takeTurn(need);
    try {
      await readInto(partial, url, onProgress);
      return new Blob(partial.chunks);
    } catch (error) {
      if (error instanceof RefusedError) {
        throw error;
      }
      console.info(`${url} did not arrive. Trying again.`, error);
    } finally {
      endTurn(turn);
    }
    await waitToRetry(attempt);
  }
}
