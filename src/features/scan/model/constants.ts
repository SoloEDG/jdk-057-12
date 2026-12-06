import type { Beam, Site } from "../../../shared/document";
export const defaultSite: Site = {
  latitude: 40,
  longitude: 116.4,
  startIso: "2026-12-06T18:00:00Z",
  timeLapse: 45,
};
export const defaultBeam: Beam = {
  mainSigma: 8,
  sideRadius: 26,
  sideLevelDb: -8,
  sideSigma: 2.5,
};
export const defaultTiltBound = 0.8;
/** Declared integration-weight error used by every enclosure. */
export const defaultWeightError = 0.01;
/** Candidate-detection threshold on the gain-corrected spectrum. */
export const defaultThreshold = 1.4;
/** Acceptance threshold for the certified integral weight (gameplay criterion). */
export const coverageThreshold = 0.5;
export const campaignSeconds = 120;
/** The single rigid tilt actually in force; never shown by the monitor. */
export const campaignTilt = 0.55;
export const integrationSeconds = 4;
export const reviewSeconds = 8;
