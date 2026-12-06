import type { Beam } from "../../../shared/document";
/** Softness of the beam edge as it crosses the ridge line, in degrees. */
export const edgeSigma = 0.9;
export const beamPresets: { name: string; beam: Beam }[] = [
  { name: "默认主旁瓣", beam: { mainSigma: 8, sideRadius: 26, sideLevelDb: -8, sideSigma: 2.5 } },
  { name: "窄主瓣 / 强旁瓣", beam: { mainSigma: 6, sideRadius: 22, sideLevelDb: -5, sideSigma: 2 } },
  { name: "宽主瓣 / 弱旁瓣", beam: { mainSigma: 11, sideRadius: 30, sideLevelDb: -14, sideSigma: 3.5 } },
];
/** Sidelobe power comes from the dB level; gain scaling is deliberately absent. */
export function sidelobePower(beam: Beam) {
  return Math.pow(10, beam.sideLevelDb / 10);
}
export function pointGain(offset: number, beam: Beam) {
  return Math.exp(-Math.pow(Math.max(0, offset) / beam.mainSigma, 2) / 2);
}
export function erf(value: number) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return sign * y;
}
export function normalCdf(value: number) {
  return 0.5 * (1 + erf(value / Math.SQRT2));
}
/** Fraction of the main lobe that clears the ridge line. */
export function mainVisibility(altitude: number, ridge: number) {
  return normalCdf((altitude - ridge) / edgeSigma);
}
