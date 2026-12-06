import type { Observation, Verdict } from "../../../shared/document";
import {
  angularDistance,
  altAz,
  campaignTilt,
  mainVisibility,
  parseUtc,
  ridgeHeight,
  siderealAt,
  skyTargets,
} from "../../scan";

/**
 * Verdicts are judged from what the *beam* actually covered at that instant,
 * using the same single tilt as the coverage certificate. Moving the source
 * out of the main lobe or behind the ridge makes the celestial claim wrong;
 * raising gain cannot change this.
 */
export function judge(observation: Observation, frequency: number, verdict: Verdict) {
  const time = (observation.start + observation.end) / 2;
  // A claimed celestial detection needs a celestial source whose line the
  // integration actually contained; the ground carrier is never celestial.
  if (Math.abs(1420.62 - frequency) < 0.055) return verdict === "terrestrial";
  const target = skyTargets.find(
    (item) => Math.abs(item.frequency + item.drift * time - frequency) < 0.055,
  );
  if (!target) return verdict === "terrestrial";
  const inBeam = angularDistance(observation.pointing, target.pointing) <= observation.beam.mainSigma;
  if (!inBeam) return false;
  const lst = siderealAt(
    parseUtc(observation.site.startIso),
    observation.site.longitude,
    time,
    observation.site.timeLapse,
  );
  const sky = altAz(target.pointing, observation.site.latitude, lst);
  return mainVisibility(sky.alt, ridgeHeight(sky.az, campaignTilt)) > 0.05;
}
