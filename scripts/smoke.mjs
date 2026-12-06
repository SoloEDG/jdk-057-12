import { createServer } from 'vite';
const root = process.cwd();
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom' });
try {
  const cov = await server.ssrLoadModule('/src/features/scan/model/coverage.ts');
  const scene = await server.ssrLoadModule('/src/features/scan/model/scene.ts');
  const consts = await server.ssrLoadModule('/src/features/scan/model/constants.ts');
  const site = consts.defaultSite;
  const beam = consts.defaultBeam;
  const a = cov.analyzeInterval(
    { ra: 105, dec: -5 }, site, beam, 0.8,
    { levelIndex: 2, threshold: 0.5, weightError: 0.01, start: 0, end: 120 },
  );
  console.log('interval', a.low.toFixed(3), a.high.toFixed(3), a.status, 'segments', a.segments.length);
  const strip = scene.statusStrip({ ra: 105, dec: -5 }, site, beam, 0.8, 2, 0.5, 0.01, 0.55);
  console.log('strip', strip.map((s) => s.status[0]).join(''), 'coverage', strip[0].coverage.toFixed(2));
} finally {
  await server.close();
}
