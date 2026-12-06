import type {
  Beam,
  Candidate,
  Observation,
  Pointing,
  Receiver,
  Site,
  Spectrum,
} from "../../../shared/document";
import { binCount, frequencyAt } from "../../../shared/frequency";
import { mainVisibility, pointGain } from "./beam";
import { certifyWindow, instantaneousSample } from "./coverage";
import { altAz, angularDistance, parseUtc, siderealAt } from "./geom";
import { ridgeHeight } from "./ridge";
import { skyTargets, terrestrialCarrier, type SkyTarget } from "./targets";
import { coverageThreshold, defaultWeightError } from "./constants";

function hashNoise(time: number, index: number) {
  const hash = Math.sin(time * 127.31 + index * 311.17) * 43758.5453;
  return hash - Math.floor(hash);
}

export function targetResponse(
  pointing: Pointing,
  target: SkyTarget,
  site: Site,
  beam: Beam,
  tilt: number,
  second: number,
) {
  const sky = altAz(
    target.pointing,
    site.latitude,
    siderealAt(parseUtc(site.startIso), site.longitude, second, site.timeLapse),
  );
  const ridge = ridgeHeight(sky.az, tilt);
  const separation = angularDistance(pointing, target.pointing);
  return Math.max(0, pointGain(separation, beam) * mainVisibility(sky.alt, ridge));
}

export function buildSpectrum(
  pointing: Pointing,
  receiver: Receiver,
  beam: Beam,
  site: Site,
  tilt: number,
  time: number,
): Spectrum {
  const bins = Array.from({ length: binCount }, (_, index) => {
    const frequency = frequencyAt(receiver, index);
    let intensity = 0.5 + hashNoise(time, index) * 0.75;
    for (const target of skyTargets) {
      const response = targetResponse(pointing, target, site, beam, tilt, time);
      const pulse = target.period
        ? 0.08 +
          4 * Math.exp(-Math.pow(((time % target.period) / target.period - 0.3) / 0.13, 2))
        : 2;
      const width = Math.max(0.012, receiver.span / binCount);
      intensity +=
        pulse *
        target.strength *
        response *
        Math.exp(-Math.pow((frequency - target.frequency - target.drift * time) / width, 2));
    }
    const width = Math.max(0.012, receiver.span / binCount);
    intensity += 2 * Math.exp(-Math.pow((frequency - terrestrialCarrier.frequency) / width, 2));
    return intensity * receiver.gain;
  });
  const weight = instantaneousSample(pointing, site, beam, tilt, time).weight;
  return { time, bins, pointing: { ...pointing }, receiver: { ...receiver }, coverage: weight };
}

export function makeObservation(
  pointing: Pointing,
  receiver: Receiver,
  beam: Beam,
  site: Site,
  tiltBound: number,
  tilt: number,
  start: number,
  levelIndex: number,
  threshold: number,
): Observation {
  const rows: Spectrum[] = Array.from({ length: 16 }, (_, row) =>
    buildSpectrum(pointing, receiver, beam, site, tilt, start + (row + 0.5) * 0.25),
  );
  const certificate = certifyWindow(
    pointing,
    site,
    beam,
    tiltBound,
    tilt,
    start,
    start + 4,
    levelIndex,
    coverageThreshold,
    defaultWeightError,
  );
  // The displayed spectrum is gain-corrected exactly like the waterfall, so a
  // gain change cannot manufacture or suppress what the beam did not cover.
  const corrected = rows.map((row) => row.bins.map((value) => value / row.receiver.gain));
  const average = Array.from(
    { length: binCount },
    (_, index) => corrected.reduce((sum, values) => sum + values[index] / rows.length, 0),
  );
  const candidates: Candidate[] = average.flatMap((value, index) => {
    const before = index ? average[index - 1] : -Infinity;
    const after = index + 1 < binCount ? average[index + 1] : -Infinity;
    return value >= threshold && value >= before && value > after
      ? [{ frequency: frequencyAt(receiver, index), strength: value, index }]
      : [];
  });
  return {
    id: crypto.randomUUID(),
    start,
    end: start + 4,
    rows,
    pointing: { ...pointing },
    receiver: { ...receiver },
    beam: { ...beam },
    site: { ...site },
    tiltBound,
    actualWeight: certificate.actualValue,
    weightLow: certificate.low,
    weightHigh: certificate.high,
    status: certificate.status,
    candidates,
  };
}
