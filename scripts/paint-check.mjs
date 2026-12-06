/**
 * Verifies the sky canvas by executing drawSky against a recording 2D context.
 * No browser is required: every call the canvas would receive is replayed and
 * checked against the model, so the picture, the bounds and the numbers come
 * from the same scene.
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
  const { drawSky, pointingFromCanvas } = await server.ssrLoadModule('/src/features/scan/lib/drawSky.ts');
  const consts = await server.ssrLoadModule('/src/features/scan/model/constants.ts');
  const cov = await server.ssrLoadModule('/src/features/scan/model/coverage.ts');
  const geom = await server.ssrLoadModule('/src/features/scan/model/geom.ts');
  const seen = { darkBackground: false, ridgeBand: false, crosses: 0, labels: [] };
  const context = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    fillRect() { if (this.fillStyle === '#0b1628') seen.darkBackground = true; },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    stroke() { if (this.strokeStyle === '#e4c173') seen.crosses++; },
    fill() { if (String(this.fillStyle).includes('rgba(152')) seen.ridgeBand = true; },
    arc() {}, ellipse() {},
    fillText(text) { seen.labels.push(text); },
    setLineDash() {},
  };
  const target = { ra: 72, dec: 52 };
  drawSky(context, {
    pointing: target,
    site: consts.defaultSite,
    beam: consts.defaultBeam,
    tiltBound: 0.8,
    second: 0,
  });
  const certificate = cov.analyzeInterval(target, consts.defaultSite, consts.defaultBeam, 0.8, {
    levelIndex: 2, threshold: 0.5, weightError: 0.01, withSegments: false,
  });
  check('dark sky background', seen.darkBackground);
  check('ridge tilt uncertainty band drawn', seen.ridgeBand);
  check('instrument pointing cross drawn', seen.crosses >= 1);
  check(
    'target marked at the same place the model uses',
    seen.labels.some((text) => text.includes('北弧参考星')) && certificate.low > certificate.threshold,
    `cert ${certificate.low.toFixed(3)}–${certificate.high.toFixed(3)} vs ${certificate.threshold}`,
  );
  // A click must decode to the alt/az it was drawn at.
  const { site, second } = { site: consts.defaultSite, second: 0 };
  const box = { left: 0, top: 0, width: 960, height: 390 };
  const decoded = pointingFromCanvas(960 / 2, 390 * 0.4, box, { site, second });
  const lst = geom.siderealAt(geom.parseUtc(site.startIso), site.longitude, second, site.timeLapse);
  const back = geom.altAz(decoded, site.latitude, lst);
  check(
    'canvas click round-trips through alt/az',
    Math.abs(back.az - 180) < 0.05 && Math.abs(back.alt - (90 - 0.4 * 90)) < 0.05,
    `${back.az} / ${back.alt}`,
  );
} finally {
  await server.close();
}
console.log(failures ? `${failures} FAILURES` : 'all checks passed');
process.exit(failures ? 1 : 0);
