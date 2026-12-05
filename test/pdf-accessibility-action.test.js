jest.mock('node-fetch', () => jest.fn());
jest.mock('@adobe/aio-sdk', () => ({
  Core: { Logger: jest.fn(() => ({ info: jest.fn(), error: jest.fn() })) },
}));

const fetch = require('node-fetch');
const { main } = require('../src/aem-assets-assetsview-1/actions/check-pdf-accessibility');
const { FIELDS } = require('../src/aem-assets-assetsview-1/actions/check-pdf-accessibility/aem');

const HOST = 'https://author-demo.adobeaemcloud.com';
const ASSET = '/content/dam/wknd/Accessible Guide.PDF';
const ASSET_API = `${HOST}/api/assets/wknd/Accessible%20Guide.PDF`;
const METADATA_NODE = `${HOST}/content/dam/wknd/Accessible%20Guide.PDF/jcr:content/metadata`;
const TAG_ROOT = 'workflow:dam/accessibility-check';
const ALL_TAG_PATHS = [
  '/content/cq:tags/workflow/dam',
  '/content/cq:tags/workflow/dam/accessibility-check',
  '/content/cq:tags/workflow/dam/accessibility-check/accessibility-issues-found',
];
const params = {
  __ow_method: 'post',
  __ow_headers: { authorization: 'Bearer test-user-token' },
  operation: 'run',
  AEM_ASSETS_HOST: HOST,
  aemHost: HOST,
  assetPath: ASSET,
};
let existingTags;
let metadata;
let writes;
let worker;

function reply(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

beforeEach(() => {
  jest.clearAllMocks();
  process.env.__OW_API_HOST = 'https://runtime.example';
  process.env.__OW_NAMESPACE = 'test-namespace';
  process.env.__OW_API_KEY = 'test-ow-user:test-ow-pass';
  existingTags = new Set(ALL_TAG_PATHS);
  metadata = {};
  writes = [];
  worker = [];
  fetch.mockImplementation(async (url, init = {}) => {
    if (url.startsWith('https://runtime.example/')) {
      worker.push({ url, init });
      return reply(202, { activationId: 'a1' });
    }
    if (url.includes('/content/cq:tags/')) {
      return existingTags.has(new URL(url).pathname.replace(/\.json$/, '').replace('%3A', ':')) ? reply(200, {}) : reply(404, {});
    }
    if (url === `${HOST}/bin/tagcommand`) {
      const tag = new URLSearchParams(init.body).get('tag');
      existingTags.add(`/content/cq:tags/${tag.replace(':', '/')}`);
      writes.push({ tagcommand: Object.fromEntries(new URLSearchParams(init.body)) });
      return reply(200, {});
    }
    if (url === `${ASSET_API}.json`) return reply(200, { properties: { metadata } });
    if (url === ASSET_API && init.method === 'PUT') {
      const body = JSON.parse(init.body).properties.metadata;
      writes.push({ metadata: body });
      Object.assign(metadata, body);
      return reply(200, {});
    }
    if (url === METADATA_NODE && init.method === 'POST') {
      const fields = new URLSearchParams(init.body);
      writes.push({ clear: [...fields] });
      for (const name of fields.keys()) {
        if (name.endsWith('@Delete')) delete metadata[name.slice(0, -'@Delete'.length)];
      }
      if (fields.has('cq:tags')) metadata['cq:tags'] = fields.getAll('cq:tags');
      return reply(200, {});
    }
    throw new Error(`unexpected request ${init.method || 'GET'} ${url}`);
  });
});

test.each([
  [{ __ow_method: 'get' }, 405],
  [{ __ow_headers: {} }, 401],
  [{ operation: 'unknown' }, 400],
  [{ operation: 'start' }, 400],
  [{ assetPath: '/content/dam/wknd/photo.jpg' }, 400],
  [{ assetPath: '/content/dam/wknd/../private.pdf' }, 400],
  [{ assetPath: '/content/dam/wknd/%2e%2e/private.pdf' }, 400],
  [{ assetPath: '/content/dam/wknd/guide.pdf?x=.pdf' }, 400],
  [{ assetPath: '/content/dam//guide.pdf' }, 400],
  [{ assetPath: '/etc/guide.pdf' }, 400],
  [{ assetPath: undefined }, 400],
  [{ AEM_ASSETS_HOST: 'https://127.0.0.1' }, 503],
  [{ aemHost: 'https://author-other.adobeaemcloud.com' }, 403],
  [{ AEM_ASSETS_HOST: '', aemHost: 'https://127.0.0.1' }, 400],
  [{ AEM_ASSETS_HOST: '', aemHost: 'http://author-demo.adobeaemcloud.com' }, 400],
  [{ AEM_ASSETS_HOST: '', aemHost: 'https://author-demo.adobeaemcloud.com.evil.example' }, 400],
  [{ AEM_ASSETS_HOST: undefined, aemHost: undefined }, 400],
])('rejects invalid requests before touching AEM (%j)', async (override, code) => {
  expect((await main({ ...params, ...override })).error.statusCode).toBe(code);
  expect(fetch).not.toHaveBeenCalled();
});

test('without AEM_ASSETS_HOST, uses the author origin the Assets UI sent', async () => {
  const other = 'https://author-other.adobeaemcloud.com';
  fetch.mockImplementation(async (url) => {
    expect(url.startsWith(other)).toBe(true);
    return { ok: true, status: 200, json: async () => ({ properties: { metadata: {} } }) };
  });
  const result = await main({ ...params, AEM_ASSETS_HOST: '', aemHost: `${other}/`, operation: 'status' });
  expect(result.body).toEqual({ state: 'none' });
});

describe('status', () => {
  const status = () => main({ ...params, operation: 'status' });
  const minutesAgo = minutes => new Date(Date.now() - minutes * 60 * 1000).toISOString();

  test('reports that nothing has been recorded', async () => {
    expect((await status()).body).toEqual({ state: 'none' });
  });

  test('reports a run in progress with its stage', async () => {
    Object.assign(metadata, { pdfAccessibilityStatus: 'auto-tagging', pdfAccessibilityStartedAt: minutesAgo(1) });
    expect((await status()).body).toMatchObject({ state: 'running', stage: 'auto-tagging' });
  });

  test('a run that stopped reporting is an error, so the UI never waits forever', async () => {
    Object.assign(metadata, { pdfAccessibilityStatus: 'checking', pdfAccessibilityStartedAt: minutesAgo(30) });
    expect((await status()).body).toMatchObject({ state: 'error', stage: 'error' });
    Object.assign(metadata, { pdfAccessibilityStartedAt: undefined });
    expect((await status()).body.state).toBe('error');
  });

  test('reports a recorded failure', async () => {
    Object.assign(metadata, { pdfAccessibilityStatus: 'error', pdfAccessibilityError: 'Adobe could not check this PDF.' });
    expect((await status()).body).toMatchObject({ state: 'error', message: 'Adobe could not check this PDF.' });
  });

  test('a finished result includes the summary and the stored Adobe report', async () => {
    const report = { 'Detailed Report': { Document: [{ Status: 'Failed' }] } };
    Object.assign(metadata, {
      pdfAccessibilityStatus: 'auto-tagged',
      pdfAccessibilityFailed: 3,
      pdfAccessibilityNeedsManualCheck: 1,
      pdfAccessibilityPassed: 9,
      pdfAccessibilityCheckedAt: '2026-12-04T19:00:00.000Z',
      pdfAccessibilityAutoTaggedAt: '2026-12-04T19:01:00.000Z',
      pdfAccessibilityReport: JSON.stringify(report),
    });
    expect((await status()).body).toMatchObject({
      state: 'done',
      stage: 'auto-tagged',
      summary: { failed: 3, needsManualCheck: 1, passed: 9 },
      autoTaggedAt: '2026-12-04T19:01:00.000Z',
      report,
    });
  });

  test('never creates tags or starts work', async () => {
    existingTags.clear();
    await status();
    expect(worker).toEqual([]);
    expect(writes).toEqual([]);
  });
});

describe('clear', () => {
  const clear = () => main({ ...params, operation: 'clear' });

  test('deletes all check properties and status tags while retaining unrelated metadata and tags', async () => {
    metadata = {
      ...Object.fromEntries(Object.values(FIELDS).map(name => [name, 'saved'])),
      pdfAccessibilityStatus: 'auto-tagged',
      pdfAccessibilityReport: '{}',
      pdfAccessibilityFailed: 0,
      pdfAccessibilityFutureField: 'debug',
      'dc:title': 'Guide',
      'cq:tags': ['marketing:campaign', `${TAG_ROOT}/accessibility-issues-found`, `${TAG_ROOT}/check-completed`, `${TAG_ROOT}/check-in-progress`],
    };
    existingTags.clear();
    delete process.env.__OW_API_KEY;
    expect(await clear()).toEqual({ statusCode: 200, body: { state: 'none' } });
    expect(metadata).toEqual({ 'dc:title': 'Guide', 'cq:tags': ['marketing:campaign'] });
    expect(writes).toHaveLength(1);
    expect(writes[0].clear.filter(([name]) => name.endsWith('@Delete')).map(([name]) => name).sort()).toEqual([
      ...Object.values(FIELDS), 'pdfAccessibilityFutureField', 'cq:tags',
    ].map(name => `${name}@Delete`).sort());
    const request = fetch.mock.calls.find(([url]) => url === METADATA_NODE)[1];
    expect(request.headers.Authorization).toBe('Bearer test-user-token');
    expect(new URLSearchParams(request.body).get('cq:tags@TypeHint')).toBe('String[]');
    expect(worker).toEqual([]);
    expect((await main({ ...params, operation: 'status' })).body).toEqual({ state: 'none' });
  });

  test('removes the tags property when only accessibility tags remain, and is idempotent', async () => {
    metadata = { 'cq:tags': [`${TAG_ROOT}/accessibility-issues-found`] };
    expect((await clear()).statusCode).toBe(200);
    expect(metadata).toEqual({});
    expect((await clear()).statusCode).toBe(200);
    expect(writes).toHaveLength(1);
  });

  test.each(['checking', 'auto-tagging'])('refuses to clear a running %s job', async (stage) => {
    metadata = { pdfAccessibilityStatus: stage, pdfAccessibilityStartedAt: new Date().toISOString() };
    const result = await clear();
    expect(result.error.statusCode).toBe(409);
    expect(result.error.body.error).toContain('still running');
    expect(writes).toEqual([]);
    expect(worker).toEqual([]);
  });

  test.each([403, 200])('surfaces a rejected or unapplied deletion (HTTP %s)', async (status) => {
    metadata = { pdfAccessibilityStatus: 'passed' };
    const base = fetch.getMockImplementation();
    fetch.mockImplementation((url, init) => url === METADATA_NODE ? reply(status, {}) : base(url, init));
    const result = await clear();
    expect(result.error.statusCode).toBe(status === 403 ? 403 : 502);
    expect(metadata.pdfAccessibilityStatus).toBe('passed');
    expect(worker).toEqual([]);
  });
});

describe('run', () => {
  test('creates only the issues tag and missing parents before starting work', async () => {
    existingTags.clear();
    existingTags.add('/content/cq:tags/workflow/dam');
    const result = await main(params);
    expect(result.statusCode).toBe(202);
    const created = writes.filter(write => write.tagcommand).map(write => write.tagcommand);
    expect(created.map(tag => tag.tag)).toEqual([
      TAG_ROOT, `${TAG_ROOT}/accessibility-issues-found`,
    ]);
    expect(created.map(tag => tag['jcr:title'])).toEqual([
      'Accessibility Check', 'Accessibility Issues Found',
    ]);
    expect(created.every(tag => tag.cmd === 'createTag')).toBe(true);
    const firstMetadataWrite = writes.findIndex(write => write.metadata);
    expect(firstMetadataWrite).toBeGreaterThan(created.length - 1);
  });

  test('does not create tags that already exist', async () => {
    await main(params);
    expect(writes.filter(write => write.tagcommand)).toEqual([]);
  });

  test('stops with an error, without starting the worker, if a tag cannot be created', async () => {
    existingTags.delete('/content/cq:tags/workflow/dam/accessibility-check/accessibility-issues-found');
    fetch.mockImplementation(async (url) => {
      if (url.includes('/content/cq:tags/')) return reply(url.includes('accessibility-issues-found') ? 404 : 200, {});
      if (url.endsWith('/bin/tagcommand')) return reply(200, {});
      if (url === `${ASSET_API}.json`) return reply(200, { properties: { metadata } });
      throw new Error('unexpected');
    });
    const result = await main(params);
    expect(result.error.statusCode).toBe(503);
    expect(result.error.body.error).toContain('accessibility-issues-found');
    expect(worker).toEqual([]);
  });

  test.each(['check-in-progress', 'check-completed', 'accessibility-issues-found'])('clears %s, keeps unrelated tags, and starts without a progress tag', async (previousTag) => {
    metadata['cq:tags'] = ['marketing:campaign', `${TAG_ROOT}/${previousTag}`];
    metadata.pdfAccessibilityReport = '{"old":true}';
    const result = await main(params);

    expect(result).toMatchObject({ statusCode: 202, body: { state: 'running', stage: 'checking' } });
    const started = writes.find(write => write.metadata).metadata;
    expect(started).toMatchObject({
      pdfAccessibilityStatus: 'checking', pdfAccessibilityError: '', pdfAccessibilityReport: '',
      'cq:tags': ['marketing:campaign'],
    });
    expect(worker).toHaveLength(1);
    expect(worker[0].url).toBe('https://runtime.example/api/v1/namespaces/test-namespace/actions/aem/check-pdf-accessibility-worker?blocking=false');
    expect(worker[0].init.headers.Authorization).toBe(`Basic ${Buffer.from('test-ow-user:test-ow-pass').toString('base64')}`);
    expect(JSON.parse(worker[0].init.body)).toEqual({ aemHost: HOST, assetPath: ASSET, token: 'test-user-token' });
    expect(JSON.stringify(result)).not.toMatch(/test-user-token|test-ow-pass/);
  });

  test('a second request while a run is in progress does not start another', async () => {
    Object.assign(metadata, { pdfAccessibilityStatus: 'checking', pdfAccessibilityStartedAt: new Date().toISOString() });
    const result = await main(params);
    expect(result).toMatchObject({ statusCode: 202, body: { state: 'running', stage: 'checking' } });
    expect(worker).toEqual([]);
    expect(writes.filter(write => write.metadata)).toEqual([]);
  });

  test('a run that stopped reporting can be started again', async () => {
    Object.assign(metadata, { pdfAccessibilityStatus: 'checking', pdfAccessibilityStartedAt: '2020-01-01T00:00:00.000Z' });
    expect((await main(params)).statusCode).toBe(202);
    expect(worker).toHaveLength(1);
  });

  test.each([
    ['the worker request fails', () => {
      fetch.mockImplementation(async (url, init = {}) => {
        if (url.startsWith('https://runtime.example/')) return reply(500, {});
        if (url.includes('/content/cq:tags/')) return reply(200, {});
        if (url === `${ASSET_API}.json`) return reply(200, { properties: { metadata } });
        if (init.method === 'PUT') { Object.assign(metadata, JSON.parse(init.body).properties.metadata); return reply(200, {}); }
        throw new Error('unexpected');
      });
    }],
    ['namespace credentials are unavailable', () => { delete process.env.__OW_API_KEY; }],
  ])('records an error on the asset, instead of leaving it in progress, when %s', async (_name, arrange) => {
    arrange();
    const result = await main(params);
    expect([502, 503]).toContain(result.error.statusCode);
    expect(metadata.pdfAccessibilityStatus).toBe('error');
    expect(metadata['cq:tags'] || []).not.toContain(`${TAG_ROOT}/check-in-progress`);
  });
});
