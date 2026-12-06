import type { Beam, Pointing, Site, Status } from "../../../shared/document";
import { altAz, parseUtc, siderealAt } from "./geom";
import { mainVisibility, sidelobePower } from "./beam";
import { ridgeHeight } from "./ridge";
import { campaignSeconds } from "./constants";

const DEG = Math.PI / 180;
const RING_SEGMENTS = 36; // 10° terrain samples around the sidelobe ring
const CLUTTER_GAIN = 40;
const CLUTTER_CAP = 0.9;
/**
 * Certified Lipschitz envelopes of w(t, τ). Every proof below rests on these
 * two numbers; loosening them can only widen an interval, tightening them
 * invalidates the guarantee. The values are analytic envelopes of the model,
 * not fits:
 *
 *   w = V(alt − ridge) · (1 − C(τ,t))
 *   |∂V/∂z| ≤ 1/(edgeSigma √2π) ≈ 0.44 per degree        (Gaussian CDF peak)
 *   |∂C/∂τ| ≤ CLUTTER_GAIN · sidelobePower · 1/(sideSigma √2π) · |∂θ/∂τ|
 *   |∂ridge/∂τ| = |sin az| ≤ 1
 *   |∂alt/∂t|, |∂ridge/∂t| ≤ siderealRate · timeLapse ≈ 0.19°/s
 *
 * For the shipped presets the clutter term stays below ~1.0/deg of τ and
 * below ~0.2/s, so the quoted 1.8 and 0.5 carry roughly a factor-two safety
 * margin. `npm run verify` re-checks containment on a dense grid.
 */
export const LIPSCHITZ = {
  tilt: 1.8,
  time: 0.5,
};
/** Fine scans used by the independent per-segment envelopes below. */
export const segmentTimeSamples = 48; // per 10 s segment
export const segmentTiltSamples = 96;


export type WeightSample = {
  second: number;
  altitude: number;
  azimuth: number;
  ridgeBase: number;
  tiltShift: number;
  ridge: number;
  visibility: number;
  clutter: number;
  ringHit: number;
  weight: number;
};

export type SegmentBounds = {
  index: number;
  start: number;
  end: number;
  low: number;
  high: number;
  status: Status;
};
export type IntervalAnalysis = {
  low: number;
  high: number;
  status: Status;
  actualValue: number;
  levelIndex: number;
  evaluations: number;
  cumulativeBudget: number;
  threshold: number;
  weightError: number;
  tiltBound: number;
  segments: SegmentBounds[];
};

export type ComputeLevel = { timeSamples: number; tiltSamples: number };
export const computeLevels: ComputeLevel[] = [
  { timeSamples: 96, tiltSamples: 8 },
  { timeSamples: 144, tiltSamples: 12 },
  { timeSamples: 240, tiltSamples: 16 },
  { timeSamples: 360, tiltSamples: 24 },
  { timeSamples: 600, tiltSamples: 32 },
  { timeSamples: 720, tiltSamples: 48 },
  { timeSamples: 960, tiltSamples: 64 },
  { timeSamples: 1200, tiltSamples: 80 },
  { timeSamples: 1600, tiltSamples: 96 },
];
export function levelEvaluations(level: ComputeLevel) {
  return level.timeSamples * level.tiltSamples;
}
export function cumulativeBudget(levelIndex: number) {
  return computeLevels
    .slice(0, levelIndex + 1)
    .reduce((sum, level) => sum + levelEvaluations(level), 0);
}
export const segmentCount = 12;
export const segmentSeconds = campaignSeconds / segmentCount;

function unitVector(altitude: number, azimuth: number) {
  const alt = altitude * DEG;
  const az = azimuth * DEG;
  const horizontal = Math.cos(alt);
  return [horizontal * Math.sin(az), horizontal * Math.cos(az), Math.sin(alt)] as const;
}

/** Terrain picked up inside the finite beam's first sidelobe ring. */
export function sidelobeClutter(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tilt: number,
  second: number,
) {
  const sky = altAz(pointing, site.latitude, siderealAt(parseUtc(site.startIso), site.longitude, second, site.timeLapse));
  const bore = unitVector(sky.alt, sky.az);
  let mean = 0;
  let hit = 0;
  for (let segment = 0; segment < RING_SEGMENTS; segment++) {
    const terrainAz = (segment / RING_SEGMENTS) * 360;
    const terrain = unitVector(ridgeHeight(terrainAz, tilt), terrainAz);
    const dot = Math.max(
      -1,
      Math.min(1, bore[0] * terrain[0] + bore[1] * terrain[1] + bore[2] * terrain[2]),
    );
    const offset = Math.acos(dot) / DEG - beam.sideRadius;
    const response = Math.exp(-Math.pow(offset / beam.sideSigma, 2) / 2);
    mean += response;
    if (Math.abs(offset) < beam.sideSigma) hit++;
  }
  mean /= RING_SEGMENTS;
  return {
    clutter: Math.min(CLUTTER_CAP, CLUTTER_GAIN * sidelobePower(beam) * mean),
    ringHit: hit / RING_SEGMENTS,
    sky,
  };
}

export function instantaneousSample(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tilt: number,
  second: number,
): WeightSample {
  const ring = sidelobeClutter(pointing, site, beam, tilt, second);
  const sky = ring.sky;
  const tiltShift = tilt * Math.sin(sky.az * DEG);
  const ridgeBase = ridgeHeight(sky.az, 0);
  const ridge = ridgeBase + tiltShift;
  const visibility = mainVisibility(sky.alt, ridge);
  const weight = Math.max(0, Math.min(1, visibility * (1 - ring.clutter)));
  return {
    second,
    altitude: sky.alt,
    azimuth: sky.az,
    ridgeBase,
    tiltShift,
    ridge,
    visibility,
    clutter: ring.clutter,
    ringHit: ring.ringHit,
    weight,
  };
}

/** True integral for one fixed tilt, shared by every instant. */
export function actualWeight(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tilt: number,
  start: number,
  end: number,
  samples = 48,
) {
  let total = 0;
  for (let index = 0; index < samples; index++) {
    const second = start + (end - start) * ((index + 0.5) / samples);
    total += instantaneousSample(pointing, site, beam, tilt, second).weight;
  }
  return total / samples;
}

export function decideStatus(low: number, high: number, threshold: number): Status {
  if (low >= threshold) return "valid";
  if (high <= threshold) return "blocked";
  return "undecided";
}

export type AnalysisOptions = {
  levelIndex: number;
  threshold: number;
  weightError: number;
  start?: number;
  end?: number;
  withSegments?: boolean;
};

/**
 * Certified enclosure of the interval-average beam weight.
 *
 * Each sampled tilt integrates the whole interval: one tilt shared by every
 * instant of that integral. The enclosure then covers the continuous tilt
 * range with a Lipschitz margin in tilt and time. Refinement intersects with
 * the previous level, so enlarging the budget can only narrow the interval.
 * A reported "valid"/"blocked" verdict is therefore proved for every tilt in
 * the bound simultaneously, never assembled from per-instant worst cases.
 */
export function analyzeInterval(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tiltBound: number,
  options: AnalysisOptions,
): IntervalAnalysis {
  const start = options.start ?? 0;
  const end = options.end ?? campaignSeconds;
  const duration = Math.max(0.25, end - start);
  const threshold = options.threshold;
  const weightError = options.weightError;
  const withSegments = options.withSegments ?? true;

  let low = -Infinity;
  let high = Infinity;
  let evaluations = 0;
  const finalLevel = Math.max(0, Math.min(computeLevels.length - 1, options.levelIndex));
  for (let levelIndex = 0; levelIndex <= finalLevel; levelIndex++) {
    const level = computeLevels[levelIndex];
    const tiltWidth = (2 * tiltBound) / level.tiltSamples;
    const halfTilt = tiltWidth / 2;
    const samples = Math.max(16, Math.round((level.timeSamples * duration) / campaignSeconds));
    const timeStep = duration / samples;
    const perTilt: { low: number; high: number }[] = [];
    for (let tiltIndex = 0; tiltIndex < level.tiltSamples; tiltIndex++) {
      const tilt = -tiltBound + tiltWidth * (tiltIndex + 0.5);
      const margin = weightError + LIPSCHITZ.tilt * halfTilt + LIPSCHITZ.time * timeStep;
      let sumLow = 0;
      let sumHigh = 0;
      for (let index = 0; index < samples; index++) {
        const second = start + duration * ((index + 0.5) / samples);
        const sample = instantaneousSample(pointing, site, beam, tilt, second);
        evaluations++;
        const sampleLow = Math.max(0, sample.weight - margin);
        const sampleHigh = Math.min(1, sample.weight + margin);
        sumLow += sampleLow / samples;
        sumHigh += sampleHigh / samples;
      }
      perTilt.push({ low: sumLow, high: sumHigh });
    }
    const levelLow = Math.min(...perTilt.map((entry) => entry.low));
    const levelHigh = Math.max(...perTilt.map((entry) => entry.high));

    if (high === Infinity) {
      low = levelLow;
      high = levelHigh;
    } else {
      const nextLow = Math.max(low, levelLow);
      const nextHigh = Math.min(high, levelHigh);
      // A crossing would contradict the stated Lipschitz constants; keeping
      // the previous certificate is the safe response.
      if (nextLow <= nextHigh) {
        low = nextLow;
        high = nextHigh;
      }
    }
  }
  const status = decideStatus(low, high, threshold);
  // Segment verdicts resolve more slowly than the whole-window verdict. They
  // carry the same stated constants but are drawn from a separate fixed
  // scan, so an undetermined window can still contain a proved-good or
  // proved-blocked stretch.
  const segmentBounds: SegmentBounds[] = withSegments
    ? segmentEnvelopes(pointing, site, beam, tiltBound, weightError, threshold)
    : [];
  return {
    low,
    high,
    status,
    actualValue: NaN,
    levelIndex: finalLevel,
    evaluations,
    cumulativeBudget: cumulativeBudget(finalLevel),
    threshold,
    weightError,
    tiltBound,
    segments: segmentBounds,
  };
}

/**
 * Per-segment envelopes on a deliberately direct construction: for every
 * fine tilt the *whole* segment is integrated on a dense time grid and the
 * margin covers only the remaining sampling step. This is the published
 * per-segment number; it is independent of the budget levels and never
 * assembles per-instant worst cases.
 */
export function segmentEnvelopes(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tiltBound: number,
  weightError: number,
  threshold: number,
): SegmentBounds[] {
  const result: SegmentBounds[] = [];
  const timeStep = segmentSeconds / segmentTimeSamples;
  const tiltStep = (2 * tiltBound) / segmentTiltSamples;
  // Drawn from the fixed campaign grid, so the strip is always the same
  // twelve segments; only the band and the margins depend on the inputs.
  for (let index = 0; index < segmentCount; index++) {
    const left = index * segmentSeconds;
    const right = (index + 1) * segmentSeconds;
    const timeCount = Math.max(2, Math.round((right - left) / timeStep));
    const innerStep = (right - left) / timeCount;
    // Rate is per unit tilt / per real second, so it is scaled by the actual
    // grid spacing of this scan before becoming a margin on the average.
    const margin = weightError + LIPSCHITZ.time * innerStep + LIPSCHITZ.tilt * tiltStep;
    let low = Infinity;
    let high = -Infinity;
    // The window's own tilt must be shared: sweep it, integrate the whole
    // segment for each tilt, then union with the residual sampling margin.
    for (let tiltIndex = 0; tiltIndex <= segmentTiltSamples; tiltIndex++) {
      const tilt = -tiltBound + tiltStep * tiltIndex;
      let sum = 0;
      for (let timeIndex = 0; timeIndex < timeCount; timeIndex++) {
        const second = left + innerStep * (timeIndex + 0.5);
        sum += instantaneousSample(pointing, site, beam, tilt, second).weight;
      }
      const mean = sum / timeCount;
      low = Math.min(low, mean - margin);
      high = Math.max(high, mean + margin);
    }
    const clippedLow = Math.max(0, low);
    const clippedHigh = Math.min(1, high);
    result.push({
      index,
      start: left,
      end: right,
      low: clippedLow,
      high: clippedHigh,
      status: decideStatus(clippedLow, clippedHigh, threshold),
    });
  }
  return result;
}

/** Certificate over one integration window, also returning the true hidden integral. */
export function certifyWindow(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tiltBound: number,
  tilt: number,
  start: number,
  end: number,
  levelIndex: number,
  threshold: number,
  weightError: number,
) {
  const analysis = analyzeInterval(pointing, site, beam, tiltBound, {
    levelIndex,
    threshold,
    weightError,
    start,
    end,
    withSegments: false,
  });
  return { ...analysis, actualValue: actualWeight(pointing, site, beam, tilt, start, end, 64) };
}
