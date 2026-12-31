/** A group leaves over the whole interval between two stats. Use the animated
 * value in both directions; on ultrawide screens the outer ring can stay visible. */
export function swarmCount(
  stat: number,
  aspect: number,
  total: number,
  accepted: number,
  built: number,
) {
  if (aspect > 2 || stat < 1) return total;
  return Math.min(total, stat < 2 ? accepted : built);
}
