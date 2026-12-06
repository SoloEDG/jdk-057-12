const DEG = Math.PI / 180;
export const ridgeSamples = 1440;
/**
 * Hull of the ridge above the horizon before instrument tilt.
 * The tilt is one rigid term: hull + τ sin(az), so raising one end lowers the other.
 */
export function ridgeHullHeight(azimuth: number) {
  const angle = ((azimuth % 360) + 360) % 360;
  const bump = (center: number, width: number, height: number) => {
    const delta = ((angle - center + 540) % 360) - 180;
    return height * Math.exp(-Math.pow(delta / width, 2));
  };
  return 14.2 + bump(205, 58, 4.6) + bump(20, 34, 2.4) + bump(330, 40, 1.5);
}
export function ridgeHeight(azimuth: number, tilt: number) {
  return ridgeHullHeight(azimuth) + tilt * Math.sin(azimuth * DEG);
}
export function ridgeProfile(samples = ridgeSamples, tilt = 0) {
  return Array.from({ length: samples + 1 }, (_, index) => {
    const azimuth = (index / samples) * 360;
    return {
      azimuth,
      hull: ridgeHullHeight(azimuth),
      tiltShift: tilt * Math.sin(azimuth * DEG),
      height: ridgeHeight(azimuth, tilt),
    };
  });
}
