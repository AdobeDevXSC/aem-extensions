/** @jest-environment jsdom */
/* eslint-env browser */
process.env.AIO_RUNTIME_NAMESPACE = 'test-ns';
jest.mock('@adobe/uix-guest', () => ({ attach: jest.fn() }));
const fs = require('fs');
const path = require('path');
const { attach } = require('@adobe/uix-guest');
const { openChecker, openPanel, POLL_INTERVAL_MS } = require('../src/aem-assets-assetsview-1/web-src/src/checker');

const html = fs.readFileSync(path.join(__dirname, '../src/aem-assets-assetsview-1/web-src/pdf-accessibility-extension.html'), 'utf8');
const originalFetch = global.fetch;
const originalTimeout = AbortSignal.timeout;
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;
const paths = ['/content/dam/one.pdf', '/content/dam/two.pdf', '/content/dam/three.pdf'];
const startedAt = '2026-12-04T21:34:45.061Z';
const report = { 'Detailed Report': { Document: [{ Rule: 'Reading order', Status: 'Needs manual check' }] } };
const done = { state: 'done', stage: 'needs-manual-check', checkedAt: startedAt, report };
const running = { state: 'running', stage: 'checking', startedAt };
const response = (body, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const roots = () => [...document.querySelectorAll('.asset-checker')];
const ref = (root, name) => root.querySelector(`[data-ref="${name}"]`);
const requests = operation => global.fetch.mock.calls.map(([, options]) => JSON.parse(options.body))
  .filter(body => body.operation === operation).map(body => body.assetPath);
let connection;

beforeEach(() => {
  jest.useFakeTimers();
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  AbortSignal.timeout = jest.fn();
  URL.createObjectURL = jest.fn().mockReturnValue('blob:report');
  URL.revokeObjectURL = jest.fn();
  connection = {
    host: {
      modal: { getPayload: jest.fn().mockResolvedValue({ assetPaths: paths.slice(0, 2) }), closeDialog: jest.fn() },
      details: { getCurrentResourceInfo: jest.fn().mockResolvedValue({ path: paths[0] }) },
      discovery: { getAemHost: jest.fn().mockResolvedValue('https://author-demo.adobeaemcloud.com') },
      auth: {
        getIMSInfo: jest.fn().mockResolvedValue({ accessToken: 'test-token', imsOrg: 'test-org' }),
        getApiKey: jest.fn().mockResolvedValue('test-key'),
      },
    },
  };
  attach.mockResolvedValue(connection);
  global.fetch = jest.fn().mockResolvedValue(response({ state: 'none' }));
});

afterEach(() => {
  window.dispatchEvent(new Event('pagehide'));
  jest.useRealTimers();
  jest.clearAllMocks();
  jest.restoreAllMocks();
  global.fetch = originalFetch;
  AbortSignal.timeout = originalTimeout;
  URL.createObjectURL = originalCreateObjectURL;
  URL.revokeObjectURL = originalRevokeObjectURL;
});

test('clear controls are hidden under About and reset only the selected PDF', async () => {
  global.fetch.mockImplementation(async (url, options) => response(
    JSON.parse(options.body).operation === 'clear' ? { state: 'none' } : { ...done, stage: 'auto-tagged', autoTaggedAt: startedAt },
  ));
  await openChecker();
  expect(document.getElementById('info').hidden).toBe(true);
  expect(document.getElementById('debug-controls').hidden).toBe(false);
  await document.getElementById('info-toggle').onclick();
  expect(document.getElementById('info').hidden).toBe(false);
  const buttons = [...document.querySelectorAll('#debug-checks button')];
  expect(buttons.map(button => button.textContent)).toEqual(['Clear check: one.pdf', 'Clear check: two.pdf']);
  await buttons[0].onclick();
  expect(requests('clear')).toEqual([paths[0]]);
  expect(ref(roots()[0], 'badge').textContent).toBe('Not checked yet');
  expect(ref(roots()[0], 'meta').textContent).toBe('');
  expect(ref(roots()[0], 'note').hidden).toBe(true);
  expect(ref(roots()[0], 'results').hidden).toBe(true);
  expect(ref(roots()[0], 'report').textContent).toBe('');
  expect(ref(roots()[0], 'download').hasAttribute('href')).toBe(false);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report');
  expect(ref(roots()[0], 'check').textContent).toBe('Check accessibility');
  expect(ref(roots()[1], 'badge').textContent).toBe('Auto-tagged');
  expect(requests('run')).toEqual([]);
});

test.each(['dialog', 'panel'])('hosted %s exposes clear controls under About and uses the same-origin action', async (mode) => {
  jest.spyOn(window, 'location', 'get').mockReturnValue({ hostname: 'example.adobeio-static.net' });
  await (mode === 'dialog' ? openChecker() : openPanel());
  expect(document.getElementById('info').hidden).toBe(true);
  await document.getElementById('info-toggle').onclick();
  expect(document.getElementById('info').hidden).toBe(false);
  expect(document.querySelectorAll('#debug-checks button')).toHaveLength(mode === 'dialog' ? 2 : 1);
  await document.querySelector('#debug-checks button').onclick();
  expect(requests('clear')).toEqual([paths[0]]);
  expect(global.fetch).toHaveBeenLastCalledWith('/api/v1/web/aem/check-pdf-accessibility', expect.objectContaining({
    method: 'POST',
  }));
});

test.each(['checking', 'auto-tagging'])('disables debug reset while %s', async (stage) => {
  global.fetch.mockResolvedValue(response({ ...running, stage }));
  await openChecker();
  const button = document.querySelector('#debug-checks button');
  expect(button.disabled).toBe(true);
  await button.onclick();
  expect(requests('clear')).toEqual([]);
});

test('a rejected debug reset keeps the report and shows the error', async () => {
  global.fetch.mockImplementation(async (url, options) => JSON.parse(options.body).operation === 'clear'
    ? response({ error: 'A check is still running.' }, 409) : response(done));
  await openChecker();
  const button = document.querySelector('#debug-checks button');
  await button.onclick();
  expect(ref(roots()[0], 'status').getAttribute('role')).toBe('alert');
  expect(ref(roots()[0], 'status').textContent).toContain('still running');
  expect(ref(roots()[0], 'results').hidden).toBe(false);
  expect(ref(roots()[0], 'report').textContent).toContain('Reading order');
  expect(button.disabled).toBe(false);
});

test('loads separate statuses and reports without starting checks', async () => {
  global.fetch.mockResolvedValueOnce(response({ state: 'none' })).mockResolvedValueOnce(response(done));
  await openChecker();
  const [first, second] = roots();
  expect(roots()).toHaveLength(2);
  expect(first.querySelector('h2').textContent).toBe('one.pdf');
  expect(second.querySelector('h2').textContent).toBe('two.pdf');
  expect(second.textContent).not.toContain(paths[1]);
  expect(ref(first, 'badge').textContent).toBe('Not checked yet');
  expect(ref(first, 'results').hidden).toBe(true);
  expect(ref(second, 'meta').querySelectorAll('.badge')).toHaveLength(1);
  expect(ref(second, 'meta').textContent).toMatch(/^Last checked:/);
  expect(ref(second, 'report').textContent).toContain('Reading order');
  expect(ref(second, 'results').open).toBe(false);
  expect(ref(second, 'download').download).toBe('two.pdf.accessibility.json');
  expect(requests('status')).toEqual(paths.slice(0, 2));
  expect(requests('run')).toEqual([]);
});

test.each(['dialog', 'panel'])('preserves the single-PDF %s layout and controls', async (mode) => {
  global.fetch.mockResolvedValue(response(done));
  connection.host.modal.getPayload.mockResolvedValue({ assetPath: paths[0] });
  await (mode === 'dialog' ? openChecker() : openPanel());
  expect(roots()).toHaveLength(1);
  expect(roots()[0].querySelector('h2')).toBeNull();
  expect(document.getElementById('batch').hidden).toBe(true);
  expect(ref(roots()[0], 'results').open).toBe(true);
  expect(ref(roots()[0], 'check').textContent).toBe('Check again');
  await document.getElementById('info-toggle').onclick();
  expect(document.getElementById('info').hidden).toBe(false);
});

test('checked and auto-tagged timestamps have separate bubbles from the outcome', async () => {
  global.fetch.mockResolvedValue(response({
    ...done, stage: 'auto-tagged', autoTaggedAt: '2026-12-04T21:35:45.061Z',
  }));
  await openChecker();
  const root = roots()[0];
  const bubbles = [...ref(root, 'meta').querySelectorAll('.badge')];
  expect(bubbles.map(bubble => bubble.textContent)).toEqual([
    expect.stringMatching(/^Last checked: .+$/),
    expect.stringMatching(/^Auto-tagged: .+$/),
  ]);
  expect(bubbles[0].textContent).not.toContain('Auto-tagged');
  expect(bubbles[1].textContent).not.toContain('Last checked');
  expect(ref(root, 'badge').textContent).toBe('Auto-tagged');
  expect(ref(root, 'note').hidden).toBe(false);
  expect(ref(root, 'note').textContent).toContain('not been re-checked');
});

test.each(['checking', 'auto-tagging'])('%s badges do not inherit the info button sizing or font', async (stage) => {
  const style = document.createElement('style');
  style.textContent = fs.readFileSync(path.join(__dirname, '../src/aem-assets-assetsview-1/web-src/src/styles.css'), 'utf8');
  document.head.append(style);
  try {
    global.fetch.mockResolvedValue(response({ ...running, stage }));
    await openChecker();
    const badgeStyle = getComputedStyle(ref(roots()[0], 'badge'));
    expect(badgeStyle.width).not.toBe('24px');
    expect(badgeStyle.fontStyle).not.toBe('italic');
    expect(getComputedStyle(document.getElementById('info-toggle')).width).toBe('24px');
  } finally {
    style.remove();
  }
});

test.each([
  { assetPaths: [] },
  { assetPaths: 'not-an-array' },
  { assetPaths: [paths[0], '/content/dam/photo.jpg'] },
  { assetPaths: [paths[0], null] },
])('rejects invalid multi-PDF payloads before making requests (%j)', async (payload) => {
  connection.host.modal.getPayload.mockResolvedValue(payload);
  await expect(openChecker()).rejects.toThrow('Select one or more PDF assets');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('deduplicates PDFs before reading their saved status', async () => {
  connection.host.modal.getPayload.mockResolvedValue({ assetPaths: [paths[0], paths[0], paths[1]] });
  await openChecker();
  expect(roots()).toHaveLength(2);
  expect(requests('status')).toEqual(paths.slice(0, 2));
});

test('batch starts are sequential, skip running PDFs and continue after per-asset failures', async () => {
  connection.host.modal.getPayload.mockResolvedValue({ assetPaths: paths });
  let release;
  let requested;
  const pending = new Promise((resolve) => { release = resolve; });
  const firstRun = new Promise((resolve) => { requested = resolve; });
  global.fetch.mockImplementation(async (url, options) => {
    const body = JSON.parse(options.body);
    if (body.operation === 'status') return response(body.assetPath === paths[0] ? running : { state: 'none' });
    if (body.assetPath === paths[1]) {
      requested();
      return pending;
    }
    return response(running, 202);
  });
  await openChecker();
  const all = document.getElementById('check-all');
  const batch = all.onclick();
  await firstRun;
  expect(all.disabled).toBe(true);
  expect(roots().every(root => ref(root, 'check').disabled)).toBe(true);
  expect(requests('run')).toEqual([paths[1]]);
  await all.onclick();
  await ref(roots()[1], 'check').onclick();
  expect(requests('run')).toEqual([paths[1]]);
  release(response({ error: 'You do not have write access.' }, 403));
  await batch;
  expect(requests('run')).toEqual(paths.slice(1));
  expect(ref(roots()[1], 'status').getAttribute('role')).toBe('alert');
  expect(ref(roots()[1], 'status').textContent).toContain('write access');
  expect(ref(roots()[1], 'check').disabled).toBe(false);
  expect(ref(roots()[2], 'badge').textContent).toBe('Check in progress');
  expect(document.getElementById('batch-status').textContent).toContain('1 started, 1 already running or busy, 1 failed');
  expect(document.getElementById('batch-status').getAttribute('role')).toBe('alert');
  expect(all.disabled).toBe(false);
});

test('an individual check and polling update only their own PDF report', async () => {
  global.fetch.mockImplementation(async (url, options) => {
    const body = JSON.parse(options.body);
    if (body.operation === 'run') return response(running, 202);
    return response(body.assetPath === paths[0] ? done : { state: 'none' });
  });
  await openChecker();
  await ref(roots()[1], 'check').onclick();
  expect(requests('run')).toEqual([paths[1]]);
  expect(ref(roots()[0], 'report').textContent).toContain('Reading order');
  expect(ref(roots()[1], 'badge').textContent).toBe('Check in progress');
  await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
  expect(requests('status')).toEqual([paths[0], paths[1], paths[1]]);
  expect(ref(roots()[0], 'results').hidden).toBe(false);
  expect(ref(roots()[1], 'badge').textContent).toBe('Not checked yet');
});

test('closing the dialog stops unsubmitted batch requests and polling', async () => {
  let release;
  let requested;
  const pending = new Promise((resolve) => { release = resolve; });
  const firstRun = new Promise((resolve) => { requested = resolve; });
  global.fetch.mockImplementation(async (url, options) => {
    if (JSON.parse(options.body).operation === 'status') return response({ state: 'none' });
    requested();
    return pending;
  });
  await openChecker();
  const batch = document.getElementById('check-all').onclick();
  await firstRun;
  window.dispatchEvent(new Event('pagehide'));
  release(response(running, 202));
  await batch;
  await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
  expect(requests('run')).toEqual([paths[0]]);
  expect(requests('status')).toEqual(paths.slice(0, 2));
});
