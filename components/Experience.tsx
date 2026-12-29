"use client";

import { useEffect } from "react";

const RETRY_MS = 2000;

const hasWebGL = () => document.createElement("canvas").getContext("webgl2") !== null;

/** Tries until it is there. Only a lost connection makes this fail, and that passes. */
async function loadExperience() {
  for (;;) {
    try {
      return await import("@/experience");
    } catch (error) {
      if (!(error instanceof Error && error.name === "ChunkLoadError")) {
        throw error;
      }
      console.info("The 3D code did not arrive. Trying again.", error);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

/** React runs effects twice in development, and the 3D must only start once. */
let hasStarted = false;

async function start() {
  if (hasStarted) {
    return;
  }
  hasStarted = true;
  const { classList } = document.body;
  const showConnection = () => classList.toggle("offline", !navigator.onLine);
  addEventListener("online", showConnection);
  addEventListener("offline", showConnection);
  showConnection();
  try {
    if (!hasWebGL()) {
      throw new Error("This browser has no WebGL 2.");
    }
    const { startExperience } = await loadExperience();
    // From here on nothing is left for EarlyScript to do.
    classList.add("started");
    await startExperience();
  } catch (error) {
    console.error(error);
    classList.add("started", "failed");
  }
}

/** Loads the 3D after the page itself is on screen, so three.js never delays the first paint. */
export function Experience() {
  useEffect(() => {
    void start();
  }, []);

  return <canvas id="stage" className="stage" aria-hidden="true" />;
}
