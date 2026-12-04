// A time-based fade: new frames update the destination without restarting the
// fade or snapping the displayed pixels. 95% of a change settles in ~0.9 seconds.
export function fadePixels(displayed, target, elapsedMs) {
  const blend = -Math.expm1(-Math.max(0, elapsedMs) / 300);
  let moving = false;
  for (let i = 0; i < displayed.length; i++) {
    const difference = target[i] - displayed[i];
    if (Math.abs(difference) <= 0.1) displayed[i] = target[i];
    else {
      displayed[i] += difference * blend;
      moving = true;
    }
  }
  return moving;
}
