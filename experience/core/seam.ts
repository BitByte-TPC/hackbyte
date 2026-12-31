/** Rows sampled by seamPass, in bottom-up render-target coordinates. */
export function seamRows(cssHeight: number, height: number, progress: number) {
  const rows = Math.max(1, Math.round(cssHeight / 14));
  const split = height * (1 - progress);
  // The shader mirrors both pictures into a blend band. Its half-width,
  // .15 * sin(πp), fits in either visible slice. Allow a whole snapped cell
  // plus two texels for rounding and linear filtering at the split.
  const margin = Math.ceil(height / rows) + 2;
  return {
    rows,
    currentEnd: Math.min(height, Math.ceil(split) + margin),
    nextStart: Math.max(0, Math.floor(split) - margin),
  };
}
