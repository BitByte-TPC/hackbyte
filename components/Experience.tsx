"use client";

import { useEffect } from "react";

const hasWebGL = () => document.createElement("canvas").getContext("webgl2") !== null;

/** React runs effects twice in development, and the 3D must only start once. */
let hasStarted = false;

async function start() {
  if (hasStarted) {
    return;
  }
  hasStarted = true;
  try {
    if (!hasWebGL()) {
      throw new Error("This browser has no WebGL 2.");
    }
    const { startExperience } = await import("@/experience");
    await startExperience();
  } catch (error) {
    console.error(error);
    document.body.classList.add("failed");
  }
}

/** Loads the 3D after the page itself is on screen, so three.js never delays the first paint. */
export function Experience() {
  useEffect(() => {
    void start();
  }, []);

  return <canvas id="stage" className="stage" aria-hidden="true" />;
}
