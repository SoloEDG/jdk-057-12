/**
 * Renders the whole Workspace in jsdom with a recording canvas context and
 * exercises the real UI: observe an integration, read the certificate,
 * refine the budget, watch the bound only narrow, click a blocked segment,
 * and never let gain change the coverage verdict.
 */
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no 2D context: provide a recording stub.
const recorded = { calls: 0 };
const methods = ['fillRect','strokeRect','beginPath','moveTo','lineTo','closePath','stroke','fill','arc','ellipse','fillText','setLineDash','clearRect','save','restore','translate','scale','measureText','createLinearGradient','putImageData'];
const contextStub = {};
for (const method of methods) {
  contextStub[method] = (...args) => { recorded.calls += 1; return method === 'measureText' ? { width: 0 } : undefined; };
}
window.HTMLCanvasElement.prototype.getContext = function () { return contextStub; };
window.HTMLCanvasElement.prototype.getBoundingClientRect = function () {
  return { left: 0, top: 0, width: 960, height: 390, right: 960, bottom: 390, x: 0, y: 0 };
};
if (!globalThis.crypto.randomUUID) {
  globalThis.crypto.randomUUID = () => Math.random().toString(16).slice(2) + Date.now();
}
globalThis.URL.createObjectURL = () => 'blob:x';

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createServer } from 'vite';

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' });
const failures = [];
function check(name, condition, detail = '') {
  if (condition) console.log(`ok   ${name}`);
  else { failures.push(name); console.log(`FAIL ${name} ${detail}`); }
}
function parse(text) {
  return Number.parseFloat(text.replace(/[^\d.-]/g, ''));
}
try {
  const { Workspace } = await server.ssrLoadModule('/src/app/Workspace.tsx');
  const container = document.getElementById('root');
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(Workspace));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 500)); });

  const textOf = (id) => container.querySelector(`[data-testid="${id}"]`)?.textContent ?? '';
  const low0 = parse(textOf('weight-low'));
  const high0 = parse(textOf('weight-high'));
  check('initial certificate rendered', high0 <= 1 && high0 >= low0, `${low0}–${high0}`);

  const observeButton = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('积分观测'));
  await act(async () => { observeButton.click(); await new Promise((r) => setTimeout(r, 400)); });
  const remaining = parse(textOf('remaining'));
  check('integration consumed 4 s', remaining <= 116, `remaining ${remaining}`);

  const refine = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('扩大计算预算'));
  const beforeLow = parse(textOf('weight-low'));
  const beforeHigh = parse(textOf('weight-high'));
  await act(async () => { refine.click(); await new Promise((r) => setTimeout(r, 400)); });
  const afterLow = parse(textOf('weight-low'));
  const afterHigh = parse(textOf('weight-high'));
  check(
    'larger budget only narrows the window bound',
    afterLow >= beforeLow - 1e-9 && afterHigh <= beforeHigh + 1e-9 && afterHigh > afterLow,
    `${beforeLow}–${beforeHigh} -> ${afterLow}–${afterHigh}`,
  );

  // Return to the full campaign, then spend more front-end budget so the
  // segment strip can actually resolve a blocked stretch.
  const restore = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('恢复整段'));
  await act(async () => { restore.click(); await new Promise((r) => setTimeout(r, 500)); });
  for (let step = 0; step < 5; step++) {
    const refineAgain = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('扩大计算预算'));
    await act(async () => { refineAgain.click(); await new Promise((r) => setTimeout(r, 700)); });
  }
  const allCampaign = [...container.querySelectorAll('.status-strip button')];
  check('twelve campaign segments rendered', allCampaign.length === 12, `${allCampaign.length}`);
  // Jump to a target that sets behind the ridge late in the campaign.
  const midSky = [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === '中天弱连续源');
  await act(async () => { midSky.click(); await new Promise((r) => setTimeout(r, 600)); });
  const afterJump = [...container.querySelectorAll('.status-strip button')];
  const blocked = afterJump.find((button) => button.className.includes('strip-blocked'));
  check('a target crossing the ridge yields a blocked segment', Boolean(blocked), afterJump.map((b) => b.className).join(','));
  if (blocked) {
    await act(async () => { blocked.click(); await new Promise((r) => setTimeout(r, 500)); });
    const low = parse(textOf('weight-low'));
    const high = parse(textOf('weight-high'));
    const windowText = container.querySelector('[data-testid="window"]')?.textContent ?? '';
    check('blocked segment certificate stays below threshold', high > 0 && high < 0.5, `${low}–${high}`);
    check('certificate follows the clicked segment', windowText.includes('T+'), windowText);
  }

  const gain = container.querySelector('input[aria-label="接收增益"]');
  const coverageBefore = container.querySelector('p.coverage-note')?.textContent ?? '';
  const gainValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  await act(async () => {
    gainValueSetter.call(gain, '2');
    gain.dispatchEvent(new window.Event('input', { bubbles: true }));
    gain.dispatchEvent(new window.Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
  });
  const coverageAfter = container.querySelector('p.coverage-note')?.textContent ?? '';
  const boundsBefore = coverageBefore.match(/0\.\d+ ≤ W̄ ≤ 0\.\d+/) ?? coverageBefore.match(/≤ W̄ ≤/);
  const boundsAfter = coverageAfter.match(/0\.\d+ ≤ W̄ ≤ 0\.\d+/);
  check(
    'gain changes the spectrum note but not the coverage bound',
    Boolean(boundsAfter) && boundsBefore && boundsBefore[0] === boundsAfter[0],
    `${boundsBefore?.[0]} vs ${boundsAfter?.[0]}`,
  );
  await act(async () => { root.unmount(); });
} finally {
  await server.close();
}
console.log(failures.length ? `${failures.length} FAILURES` : 'all UI checks passed');
process.exit(failures.length ? 1 : 0);
