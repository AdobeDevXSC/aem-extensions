jest.mock('node-fetch', () => jest.fn());
jest.mock('@adobe/aio-sdk', () => ({
  Core: { Logger: jest.fn(() => ({ info: jest.fn(), error: jest.fn() })) },
}));
jest.mock('@adobe/pdfservices-node-sdk', () => ({
  PDFServices: jest.fn(),
  ServicePrincipalCredentials: jest.fn(),
  ClientConfig: jest.fn(),
  MimeType: { PDF: 'application/pdf' },
  PDFAccessibilityCheckerJob: jest.fn(),
  PDFAccessibilityCheckerResult: jest.fn(),
  AutotagPDFJob: jest.fn(),
  AutotagPDFResult: jest.fn(),
}));

const fetch = require('node-fetch');
const { Readable } = require('node:stream');
const sdk = require('@adobe/pdfservices-node-sdk');
const { main } = require('../src/aem-assets-assetsview-1/actions/check-pdf-accessibility-worker');

const HOST = 'https://author-demo.adobeaemcloud.com';
const ASSET = '/content/dam/wknd/Accessible Guide.PDF';
const ASSET_API = `${HOST}/api/assets/wknd/Accessible%20Guide.PDF`;
const TAG_ROOT = 'workflow:dam/accessibility-check';
const params = {
  AEM_ASSETS_HOST: HOST,
  aemHost: HOST,
  assetPath: ASSET,
  token: 'test-user-token',
  PDF_SERVICES_CLIENT_ID: 'test-client',
  PDF_SERVICES_CLIENT_SECRET: 'test-secret',
};
const failing = {
  'Detailed Report': { Document: [{ Rule: 'Tagged PDF', Status: 'Failed' }, { Rule: 'Primary language', Status: 'Passed' }] },
};
const passing = {
  'Detailed Report': { Document: [{ Rule: 'Tagged PDF', Status: 'Passed' }, { Rule: 'Colour', Status: 'Needs manual check' }] },
};
let service;
let metadata;
let calls;
let original;

function reply(status, body = {}, extra = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => body, ...extra };
}

beforeEach(() => {
  jest.clearAllMocks();
  metadata = { 'cq:tags': ['marketing:campaign', `${TAG_ROOT}/check-in-progress`], pdfAccessibilityStatus: 'checking' };
  calls = [];
  original = Buffer.from('%PDF-1.7\noriginal');
  fetch.mockImplementation(async (url, init = {}) => {
    calls.push({ url, init });
    if (url.endsWith('/jcr:content/renditions/original')) {
      return reply(200, {}, {
        headers: new Map([['content-type', 'application/pdf']]),
        body: { destroy: jest.fn() },
        buffer: async () => original,
      });
    }
    if (url === `${ASSET_API}.json`) return reply(200, { properties: { metadata } });
    if (url === ASSET_API && init.method === 'PUT') {
      Object.assign(metadata, JSON.parse(init.body).properties.metadata);
      return reply(200);
    }
    if (url.endsWith('.initiateUpload.json')) {
      return reply(200, {
        completeURI: '/content/dam/wknd.completeUpload.json',
        files: [{ fileName: 'Accessible Guide.PDF', uploadToken: 'upload-token', uploadURIs: ['https://storage.example/part-1'] }],
      });
    }
    if (url === 'https://storage.example/part-1' || url.endsWith('.completeUpload.json')) return reply(200);
    throw new Error(`unexpected request ${init.method || 'GET'} ${url}`);
  });
  service = {
    upload: jest.fn().mockResolvedValue({ assetId: 'input' }),
    submit: jest.fn().mockResolvedValue('https://pdf-services-ue1.adobe.io/operation/x/test-job/status'),
    getJobResult: jest.fn().mockImplementation(async ({ resultType }) => ({
      result: resultType === sdk.AutotagPDFResult ? { taggedPDF: { assetId: 'tagged' } } : { report: { assetId: 'report' } },
    })),
    getContent: jest.fn().mockImplementation(async ({ asset }) => ({
      readStream: Readable.from([asset.assetId === 'tagged' ? Buffer.from('%PDF-1.7\ntagged') : JSON.stringify(failing)]),
    })),
  };
  sdk.PDFServices.mockImplementation(() => service);
});

const saved = () => calls.filter(({ url, init }) => url === ASSET_API && init.method === 'PUT')
  .map(({ init }) => JSON.parse(init.body).properties.metadata);

test.each([
  ['passed', { 'Detailed Report': { Document: [{ Rule: 'Tagged PDF', Status: 'Passed' }] } }, 0],
  ['needs-manual-check', passing, 1],
])('a %s result clears issues and legacy tags without assigning a completed tag or modifying the PDF', async (status, report, manual) => {
  metadata['cq:tags'].push(`${TAG_ROOT}/accessibility-issues-found`, `${TAG_ROOT}/check-completed`);
  service.getContent.mockResolvedValue({ readStream: Readable.from([JSON.stringify(report)]) });
  expect(await main(params)).toEqual({ status });

  expect(sdk.AutotagPDFJob).not.toHaveBeenCalled();
  expect(calls.some(({ url }) => url.includes('Upload'))).toBe(false);
  const [recorded] = saved();
  expect(recorded).toMatchObject({
    pdfAccessibilityStatus: status,
    pdfAccessibilityFailed: 0,
    pdfAccessibilityNeedsManualCheck: manual,
    pdfAccessibilityPassed: 1,
    pdfAccessibilityError: '',
    'cq:tags': ['marketing:campaign'],
  });
  expect(JSON.parse(recorded.pdfAccessibilityReport)).toEqual(report);
});

test('reads the original once with the caller token, reuses Adobe assets, and never exposes credentials', async () => {
  await main(params);
  expect(calls[0]).toMatchObject({
    url: `${HOST}/content/dam/wknd/Accessible%20Guide.PDF/jcr:content/renditions/original`,
    init: { headers: { Authorization: 'Bearer test-user-token', Accept: 'application/pdf' }, redirect: 'error' },
  });
  expect(service.upload).toHaveBeenCalledWith(expect.objectContaining({ mimeType: 'application/pdf' }));
  expect(service.upload).toHaveBeenCalledTimes(1);
  expect(calls.filter(({ url }) => url.endsWith('/jcr:content/renditions/original'))).toHaveLength(1);
  expect(sdk.PDFAccessibilityCheckerJob).toHaveBeenCalledWith({ inputAsset: { assetId: 'input' } });
  expect(sdk.PDFAccessibilityCheckerJob).toHaveBeenLastCalledWith({ inputAsset: { assetId: 'tagged' } });
  expect(sdk.PDFAccessibilityCheckerJob).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(saved())).not.toMatch(/test-secret|test-user-token/);
});

test.each([
  ['failed', failing, 1, 0],
  ['needs-manual-check', passing, 0, 1],
  ['passed', { 'Detailed Report': { Document: [{ Rule: 'Tagged PDF', Status: 'Passed' }] } }, 0, 0],
])('a failed check is auto-tagged, saved as a new version and re-checked as %s', async (status, report, failed, manual) => {
  const stages = [];
  let reports = 0;
  service.getContent.mockImplementation(async ({ asset }) => ({
    readStream: Readable.from([asset.assetId === 'tagged'
      ? Buffer.from('%PDF-1.7\ntagged')
      : JSON.stringify(reports++ === 0 ? failing : report)]),
  }));
  const base = fetch.getMockImplementation();
  fetch.mockImplementation(async (url, init = {}) => {
    const response = await base(url, init);
    if (url === ASSET_API && init.method === 'PUT') {
      stages.push([metadata.pdfAccessibilityStatus, metadata['cq:tags'].filter(tag => tag.startsWith(TAG_ROOT))]);
    }
    return response;
  });

  expect(await main(params)).toEqual({ status });

  expect(stages).toEqual([[status, failed ? [`${TAG_ROOT}/accessibility-issues-found`] : []]]);
  expect(sdk.AutotagPDFJob).toHaveBeenCalledWith({ inputAsset: { assetId: 'input' } });
  expect(sdk.AutotagPDFJob).toHaveBeenCalledTimes(1);
  const upload = calls.filter(({ url }) => url === 'https://storage.example/part-1')[0];
  expect(upload.init.headers).toBeUndefined();
  expect(upload.init.body).toEqual(Buffer.from('%PDF-1.7\ntagged'));
  const complete = calls.find(({ url }) => url.endsWith('.completeUpload.json'));
  const completed = new URLSearchParams(complete.init.body);
  expect(completed.get('createVersion')).toBe('true');
  expect(completed.get('versionLabel')).toMatch(/^PDF accessibility auto-tag \(Adobe PDF Services\) \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  expect(metadata.pdfAccessibilityAutoTaggedAt).toBeDefined();
  expect(JSON.parse(metadata.pdfAccessibilityReport)).toEqual(report);
  expect(metadata.pdfAccessibilityFailed).toBe(failed);
  expect(metadata.pdfAccessibilityNeedsManualCheck).toBe(manual);
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test.each(['save', 'check'])('saving and re-checking start in parallel and wait for both when %s finishes first', async (first) => {
  const saveStarted = deferred();
  const checkStarted = deferred();
  const saveFinished = deferred();
  const checkFinished = deferred();
  const baseFetch = fetch.getMockImplementation();
  fetch.mockImplementation(async (url, init) => {
    if (url.endsWith('.completeUpload.json')) {
      saveStarted.resolve();
      await saveFinished.promise;
    }
    return baseFetch(url, init);
  });
  const baseResult = service.getJobResult.getMockImplementation();
  let checks = 0;
  service.getJobResult.mockImplementation(async (args) => {
    if (args.resultType === sdk.PDFAccessibilityCheckerResult && ++checks === 2) {
      checkStarted.resolve();
      await checkFinished.promise;
    }
    return baseResult(args);
  });

  const run = main(params);
  await Promise.all([saveStarted.promise, checkStarted.promise]);
  expect(metadata.pdfAccessibilityStatus).toBe('checking');
  const finished = first === 'save' ? saveFinished : checkFinished;
  finished.resolve();
  await new Promise(resolve => setImmediate(resolve));
  expect(metadata.pdfAccessibilityStatus).toBe('checking');
  expect(metadata.pdfAccessibilityAutoTaggedAt).toBeUndefined();
  saveFinished.resolve();
  checkFinished.resolve();
  expect(await run).toEqual({ status: 'failed' });
});

test.each(['save', 'check'])('records an error instead of success when the tagged PDF %s fails', async (branch) => {
  if (branch === 'save') {
    const base = fetch.getMockImplementation();
    fetch.mockImplementation((url, init) => url.endsWith('.completeUpload.json')
      ? Promise.resolve(reply(500))
      : base(url, init));
  } else {
    service.getJobResult
      .mockResolvedValueOnce({ result: { report: { assetId: 'report' } } })
      .mockResolvedValueOnce({ result: { taggedPDF: { assetId: 'tagged' } } })
      .mockRejectedValueOnce(new Error('re-check failed'));
  }
  const result = await main(params);
  expect(result.error.statusCode).toBe(502);
  expect(metadata.pdfAccessibilityStatus).toBe('error');
  expect(metadata['cq:tags']).toEqual(['marketing:campaign']);
  expect(metadata.pdfAccessibilityAutoTaggedAt).toBeUndefined();
  expect(sdk.PDFAccessibilityCheckerJob).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenCalledWith(
    `${HOST}/content/dam/wknd.completeUpload.json`,
    expect.objectContaining({ method: 'POST' }),
  );
});

test('records an error and clears the in-progress tag when Adobe fails, without leaking the SDK error', async () => {
  service.submit.mockRejectedValue(new Error('test-secret https://private.example/signed'));
  const result = await main(params);

  expect(result.error.statusCode).toBe(502);
  expect(metadata.pdfAccessibilityStatus).toBe('error');
  expect(metadata['cq:tags']).toEqual(['marketing:campaign']);
  expect(JSON.stringify({ result, metadata })).not.toMatch(/test-secret|private\.example/);
});

test('an auto-tag failure leaves the PDF untouched and records the error', async () => {
  service.getJobResult.mockImplementation(async ({ resultType }) => {
    if (resultType === sdk.AutotagPDFResult) throw new Error('boom');
    return { result: { report: { assetId: 'report' } } };
  });
  await main(params);
  expect(calls.some(({ url }) => url.includes('Upload'))).toBe(false);
  expect(metadata.pdfAccessibilityStatus).toBe('error');
});

test('a tagged file that is not a PDF is never uploaded to AEM', async () => {
  service.getContent.mockImplementation(async ({ asset }) => ({
    readStream: Readable.from([asset.assetId === 'tagged' ? '<html>nope</html>' : JSON.stringify(failing)]),
  }));
  await main(params);
  expect(calls.some(({ url }) => url.includes('Upload'))).toBe(false);
  expect(metadata.pdfAccessibilityStatus).toBe('error');
});

test('a report without recognizable rule results is an error, never a pass', async () => {
  service.getContent.mockResolvedValue({ readStream: Readable.from([JSON.stringify({ Document: { Language: 'Passed' } })]) });
  await main(params);
  expect(metadata.pdfAccessibilityStatus).toBe('error');
  expect(metadata['cq:tags']).toEqual(['marketing:campaign']);
});

test('rejects the original when it is not a PDF or is too large, before contacting Adobe', async () => {
  original = Buffer.from('<html>not a PDF</html>');
  await main(params);
  expect(service.upload).not.toHaveBeenCalled();
  expect(metadata.pdfAccessibilityStatus).toBe('error');
});

test.each([
  [{ PDF_SERVICES_CLIENT_SECRET: '' }, 'Configure PDF Services credentials'],
  [{ token: '' }, 'bearer token'],
  [{ assetPath: '/content/dam/wknd/photo.jpg' }, 'bearer token'],
])('records a configuration error instead of silently stopping (%j)', async (override, message) => {
  const result = await main({ ...params, ...override });
  expect(result.error.body.error).toContain(message);
  expect(service.upload).not.toHaveBeenCalled();
});

test('refuses a host that is not the configured author origin, without touching AEM', async () => {
  const result = await main({ ...params, aemHost: 'https://author-other.adobeaemcloud.com' });
  expect(result.error.statusCode).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
