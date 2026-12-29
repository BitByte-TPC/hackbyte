/** Without any file arriving for this long, the page counts as stuck. Doubles with each reload. */
const PATIENCE_MS = 15_000;
/** Much shorter once a script is known to be lost, because the bundler asks again within a second. */
const PATIENCE_AFTER_LOSS_MS = 4000;

/**
 * Runs before anything else has loaded. When a script is lost twice, the bundler gives up for good, so
 * the page is loaded again. What did arrive comes out of the cache then.
 */
function rescueLostFiles(patienceMs: number, patienceAfterLossMs: number) {
  const KEY = "hb-reloads";
  let reloads = 0;
  try {
    reloads = Number(sessionStorage.getItem(KEY));
  } catch {
    // Storage is blocked. Every reload is then as patient as the first.
  }

  let hasLostScript = false;
  let imageTriesLeft = 10;
  const onLost = ({ target }: Event) => {
    if (target instanceof HTMLScriptElement) {
      hasLostScript = true;
    } else if (target instanceof HTMLImageElement && imageTriesLeft > 0) {
      imageTriesLeft -= 1;
      const { src } = target;
      setTimeout(() => (target.src = src), 2000);
    }
  };
  addEventListener("error", onLost, { capture: true });

  let isAsking = false;
  const reloadIfStuck = async () => {
    if (document.body?.classList.contains("started")) {
      clearInterval(timer);
      return;
    }
    const arrivals = performance
      .getEntriesByType("resource")
      .map(({ startTime, duration }) => startTime + duration);
    const patience = hasLostScript ? patienceAfterLossMs : patienceMs * 2 ** reloads;
    if (isAsking || performance.now() - Math.max(0, ...arrivals) < patience) {
      return;
    }
    // Reloading without internet would swap the page for the browser's error page.
    isAsking = true;
    const isReachable = await fetch(location.href, { cache: "no-store" }).then(
      ({ ok }) => ok,
      () => false,
    );
    isAsking = false;
    if (!isReachable) {
      return;
    }
    clearInterval(timer);
    try {
      sessionStorage.setItem(KEY, String(reloads + 1));
    } catch {
      // As above.
    }
    location.reload();
  };
  const timer = setInterval(reloadIfStuck, 1000);
}

/**
 * The greeting works without the ghost, so there he can wait for the code. Every other address
 * needs him at once. Only the browser knows the part after the #, so this cannot be in the HTML.
 */
function preloadGhost() {
  if (location.pathname === "/" && !location.hash) {
    return;
  }
  for (const href of ["/models/ghost.glb.gz", "/models/crowd.glb"]) {
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "fetch", crossOrigin: "anonymous", href });
    document.head.append(link);
  }
}

export function EarlyScript() {
  const rescue = `(${rescueLostFiles.toString()})(${PATIENCE_MS}, ${PATIENCE_AFTER_LOSS_MS});`;
  const preload = `(${preloadGhost.toString()})();`;
  return <script dangerouslySetInnerHTML={{ __html: rescue + preload }} />;
}
