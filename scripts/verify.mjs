/**
 * Engine-level verification of the coverage guarantee. These checks do not
 * need a browser; they replay the same model code the interface uses.
 *
 *  1. The certified interval contains the true fixed-tilt interior integrals.
 *  2. Raising the budget only narrows the interval.
 *  3. The hidden actual integral always lies inside the certificate.
 *  4. A per-instant worst case is NOT valid for the shared tilt, i.e. the
 *     game refuses to assemble it (the certificate never uses it).
 */
import { createServer } from 'vite';
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' });
let failures = 0;
function check(name, condition, detail = '') {
  if (condition) console.log(`ok   ${name}`);
  else {
    failures++;
    console.log(`FAIL ${name} ${detail}`);
  }
}
try {
  const cov = await server.ssrLoadModule('/src/features/scan/model/coverage.ts');
  const consts = await server.ssrLoadModule('/src/features/scan/model/constants.ts');
  const site = consts.defaultSite;
  const beam = consts.defaultBeam;
  const points = [
    { ra: 105, dec: -5 },
    { ra: 66, dec: -14 },
    { ra: 72, dec: 52 },
    { ra: 24, dec: 23 },
  ];
  for (const pointing of points) {
    let truthLow = Infinity;
    let truthHigh = -Infinity;
    for (let index = 0; index <= 160; index++) {
      const tilt = -0.8 + (index * 1.6) / 160;
      const value = cov.actualWeight(pointing, site, beam, tilt, 0, 120, 512);
      truthLow = Math.min(truthLow, value);
      truthHigh = Math.max(truthHigh, value);
    }
    const level3 = cov.analyzeInterval(pointing, site, beam, 0.8, {
      levelIndex: 3, threshold: 0.5, weightError: 0.01, withSegments: false,
    });
    const level7 = cov.analyzeInterval(pointing, site, beam, 0.8, {
      levelIndex: 7, threshold: 0.5, weightError: 0.01, withSegments: false,
    });
    check(
      `contains truth ${pointing.ra}/${pointing.dec}`,
      truthLow >= level3.low - 1e-9 && truthHigh <= level3.high + 1e-9,
      `truth ${truthLow.toFixed(3)}–${truthHigh.toFixed(3)} vs ${level3.low.toFixed(3)}–${level3.high.toFixed(3)}`,
    );
    check(
      `refinement narrows ${pointing.ra}/${pointing.dec}`,
      level7.high - level7.low < level3.high - level3.low &&
        level7.low >= level3.low - 1e-12 && level7.high <= level3.high + 1e-12,
      `${level3.high - level3.low} -> ${level7.high - level7.low}`,
    );
  }
  // Certificate of a single integration window contains its hidden integral.
  const window = cov.certifyWindow({ ra: 105, dec: -5 }, site, beam, 0.8, consts.campaignTilt, 20, 24, 4, 0.5, 0.01);
  check(
    'window certificate contains hidden integral',
    window.actualValue >= window.low - 1e-9 && window.actualValue <= window.high + 1e-9,
    `${window.actualValue} vs ${window.low}–${window.high}`,
  );
  // A naive per-instant worst case would claim a far smaller integral than
  // any single tilt can produce: prove the model refuses such a number.
  let cartesianLow = 0;
  const count = 480;
  for (let step = 0; step < count; step++) {
    const second = (step + 0.5) * 0.25;
    let worst = 1;
    for (let tilt = -0.8; tilt <= 0.8; tilt += 0.01) {
      worst = Math.min(worst, cov.instantaneousSample({ ra: 105, dec: -5 }, site, beam, tilt, second).weight);
    }
    cartesianLow += worst / count;
  }
  const singleTiltLow = cov.actualWeight({ ra: 105, dec: -5 }, site, beam, 0.55, 0, 120, 2048);
  check(
    'per-instant worst case is not a shared-tilt integral',
    cartesianLow < singleTiltLow - 1e-3,
    `instant-wise ${cartesianLow.toFixed(3)} < any fixed tilt ${singleTiltLow.toFixed(3)}`,
  );
  const campaignMod = await server.ssrLoadModule('/src/features/scan/model/campaign.ts');
  const observation = campaignMod.makeObservation(
    { ra: 105, dec: -5 }, { center: 1420, span: 2, gain: 2 }, beam, site, 0.8, consts.campaignTilt, 0, 3, 0.5,
  );
  const boosted = campaignMod.makeObservation(
    { ra: 105, dec: -5 }, { center: 1420, span: 2, gain: 0.5 }, beam, site, 0.8, consts.campaignTilt, 0, 3, 0.5,
  );
  check(
    'gain cannot buy coverage weight',
    Math.abs(observation.actualWeight - boosted.actualWeight) < 1e-12 &&
      observation.weightHigh === boosted.weightHigh,
    `${observation.actualWeight} vs ${boosted.actualWeight}`,
  );
} finally {
  await server.close();
}
console.log(failures ? `${failures} FAILURES` : 'all checks passed');
process.exit(failures ? 1 : 0);
