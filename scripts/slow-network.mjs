// Puts the built site behind a bad internet connection, to see what visitors on one see.
//   npm run build && npm start      in one terminal
//   npm run slow -- 3g              in another, then open the address it prints
import { createServer } from "node:http";
import { brotliCompressSync, constants } from "node:zlib";

/**
 * `kbps` is shared by everything that downloads at once, and `ping` is one round trip. `breaks` and
 * `stalls` are the share of files that lose their connection halfway, or go quiet and never finish.
 * `offline` is [seconds of signal, seconds without], over and over.
 */
const NETWORKS = {
  fast: { kbps: 40_000, ping: 20 },
  "4g": { kbps: 1600, ping: 150 },
  "3g": { kbps: 700, ping: 300 },
  "2g": { kbps: 250, ping: 600 },
  flaky: { kbps: 1600, ping: 200, breaks: 0.2, stalls: 0.08 },
  outage: { kbps: 1600, ping: 200, offline: [5, 9] },
};

const [name = "3g", port = "4000", origin = "http://localhost:3000"] = process.argv.slice(2);
const network = NETWORKS[name];
if (!network) {
  console.error(`Pick a network: ${Object.keys(NETWORKS).join(", ")}`);
  process.exit(1);
}

const TICK_MS = 20;
const HANDSHAKE_ROUND_TRIPS = 2;
const COMPRESSED = /javascript|json|css|html|svg|gltf|text/;
const startedAt = Date.now();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Repeatable, so two runs on the same network fail in the same places. */
let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function isOffline() {
  if (!network.offline) {
    return false;
  }
  const [on, off] = network.offline;
  return ((Date.now() - startedAt) / 1000) % (on + off) > on;
}

const downloads = new Set();
setInterval(() => {
  if (isOffline()) {
    // A phone without signal does not wait: whatever was on its way is lost.
    downloads.forEach((download) => download.fail());
    return;
  }
  let budget = (network.kbps * 1000 * TICK_MS) / 8000;
  const share = budget / Math.max(1, downloads.size);
  for (const download of downloads) {
    budget -= download.send(Math.min(share, budget));
  }
}, TICK_MS);

function sendSlowly(response, body, failAt) {
  return new Promise((resolve) => {
    let sent = 0;
    const finish = (action) => {
      downloads.delete(download);
      action();
      resolve();
    };
    const download = {
      fail: () => finish(() => response.destroy()),
      send(bytes) {
        const end = Math.min(body.length, failAt?.byte ?? Infinity, sent + bytes);
        const chunk = body.subarray(Math.floor(sent), Math.floor(end));
        const used = end - sent;
        sent = end;
        response.write(chunk);
        if (sent >= body.length) {
          finish(() => response.end());
        } else if (failAt && sent >= failAt.byte) {
          finish(() => failAt.isStall || response.destroy());
        }
        return used;
      },
    };
    response.on("close", () => finish(() => {}));
    downloads.add(download);
  });
}

/** Files as Vercel would send them. */
const files = new Map();
async function getFile(url) {
  if (!files.has(url)) {
    const response = await fetch(origin + url, {
      headers: { "accept-encoding": "identity" },
      redirect: "manual",
    });
    let body = Buffer.from(await response.arrayBuffer());
    const headers = Object.fromEntries(response.headers);
    delete headers["transfer-encoding"];
    delete headers.connection;
    delete headers["keep-alive"];
    if (COMPRESSED.test(headers["content-type"] ?? "")) {
      const params = { [constants.BROTLI_PARAM_QUALITY]: 5 };
      body = brotliCompressSync(body, { params });
      headers["content-encoding"] = "br";
    }
    headers["content-length"] = String(body.length);
    files.set(url, { status: response.status, headers, body });
  }
  return files.get(url);
}

const knownSockets = new WeakSet();

createServer(async (request, response) => {
  try {
    const { status, headers, body } = await getFile(request.url);
    const roundTrips = knownSockets.has(request.socket) ? 1 : 1 + HANDSHAKE_ROUND_TRIPS;
    knownSockets.add(request.socket);
    await wait(network.ping * roundTrips);
    if (isOffline()) {
      response.destroy();
      return;
    }
    const { breaks = 0, stalls = 0 } = network;
    const luck = random();
    // The page itself always arrives. Without it there is nothing to test.
    const isUnlucky = luck < breaks + stalls && !headers["content-type"]?.includes("html");
    const failAt = isUnlucky ? { byte: body.length * random(), isStall: luck >= breaks } : null;
    response.writeHead(status, headers);
    await sendSlowly(response, body, failAt);
  } catch (error) {
    console.error(`${request.url} could not be read from ${origin}.`, error.message);
    response.destroy();
  }
}).listen(Number(port), () => {
  console.log(`${origin} on a "${name}" network: http://localhost:${port}`);
});
