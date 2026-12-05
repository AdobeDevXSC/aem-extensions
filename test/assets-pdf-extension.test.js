jest.mock('@adobe/uix-guest', () => ({ register: jest.fn(), attach: jest.fn() }));
const { register } = require('@adobe/uix-guest');
const { registerExtension } = require('../src/aem-assets-assetsview-1/web-src/src/extension');
const {
  POLL_INTERVAL_MS, requestCheck, startCheck, fetchStatus, viewModel, reportByStatus,
} = require('../src/aem-assets-assetsview-1/web-src/src/checker');
const originalFetch = global.fetch;
const originalWindow = global.window;
let connection;
let methods;

beforeEach(async () => {
  jest.clearAllMocks();
  connection = {
    host: {
      modal: { openDialog: jest.fn() },
      toast: { display: jest.fn() },
      discovery: { getAemHost: jest.fn().mockResolvedValue('https://author-demo.adobeaemcloud.com') },
      auth: {
        getIMSInfo: jest.fn().mockResolvedValue({ accessToken: 'current-token', imsOrg: 'current-org' }),
        getApiKey: jest.fn().mockResolvedValue('host-api-key'),
      },
    },
  };
  register.mockResolvedValue(connection);
  await registerExtension();
  methods = register.mock.calls[0][0].methods;
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalWindow === undefined) delete global.window;
  else global.window = originalWindow;
});

test.each([
  [],
  [{ path: '/content/dam/photo.jpg' }],
  [{ path: '/content/dam/guide.pdf' }, { path: '/content/dam/photo.jpg' }],
  [{ path: '/content/dam/one.pdf' }, null],
  [{ path: '/content/dam/folder' }],
  [{ path: '/etc/guide.pdf' }],
].map(resources => ({ resources })))('does not offer the checker for folders, non-PDFs, or mixed selections (%j)', ({ resources }) => {
  expect(methods.actionBar.getActions({ context: 'assets', resourceSelection: { resources } })).toEqual([]);
});

test.each(['assets', 'collections', 'recent', 'search'])('opens a multi-PDF dialog in %s with all selected paths', async (context) => {
  const resources = [{ path: '/content/dam/one.pdf' }, { path: '/content/dam/two.PDF' }];
  const actions = methods.actionBar.getActions({ context, resourceSelection: { resources } });
  await actions[0].onClick();
  expect(connection.host.modal.openDialog).toHaveBeenCalledWith({
    title: 'PDF accessibility', size: 'L',
    contentUrl: '/pdf-accessibility-extension.html#checker',
    payload: { assetPaths: ['/content/dam/one.pdf', '/content/dam/two.PDF'] },
  });
});

test('does not include duplicate paths in the dialog payload', async () => {
  const resources = [{ path: '/content/dam/one.pdf' }, { path: '/content/dam/one.pdf' }, { path: '/content/dam/two.pdf' }];
  const [action] = methods.actionBar.getActions({ context: 'assets', resourceSelection: { resources } });
  await action.onClick();
  expect(connection.host.modal.openDialog.mock.calls[0][0].payload).toEqual({
    assetPaths: ['/content/dam/one.pdf', '/content/dam/two.pdf'],
  });
});

test('opens a PDF-only dialog without copying credentials into its payload or URL', async () => {
  const resources = [{ path: '/content/dam/guide.PDF' }];
  const actions = methods.actionBar.getActions({ context: 'assets', resourceSelection: { resources } });
  await actions[0].onClick();
  expect(connection.host.modal.openDialog).toHaveBeenCalledWith({
    title: 'PDF accessibility', size: 'L',
    contentUrl: '/pdf-accessibility-extension.html#checker',
    payload: { assetPath: '/content/dam/guide.PDF' },
  });
  expect(methods.actionBar.getActions({ context: 'trash', resourceSelection: { resources } })).toEqual([]);
  expect(methods.actionBar.getHiddenBuiltInActions()).toEqual([]);
  expect(methods.actionBar.overrideBuiltInAction()).toBe(false);
  expect(methods.quickActions.getHiddenBuiltInActions()).toEqual([]);
  expect(methods.quickActions.overrideBuiltInAction()).toBe(false);
});

test('uses the current host authentication in headers for every checker request', async () => {
  global.fetch = jest.fn().mockImplementation(async () => new Response(JSON.stringify({ status: 'running' })));
  await requestCheck(connection, { operation: 'run', assetPath: '/content/dam/guide.pdf' });
  connection.host.auth.getIMSInfo.mockResolvedValue({ accessToken: 'refreshed-token', imsOrg: 'current-org' });
  await requestCheck(connection, { operation: 'run', job: {} });
  expect(global.fetch).toHaveBeenLastCalledWith('/api/v1/web/aem/check-pdf-accessibility', expect.objectContaining({
    method: 'POST',
    headers: {
      Authorization: 'Bearer refreshed-token',
      'x-api-key': 'host-api-key', 'x-gw-ims-org-id': 'current-org', 'Content-Type': 'application/json',
    },
  }));
});

test('missing authentication and action errors are surfaced to the dialog', async () => {
  global.fetch = jest.fn();
  connection.host.auth.getIMSInfo.mockResolvedValue({});
  await expect(requestCheck(connection, {})).rejects.toThrow('Sign in again');
  expect(global.fetch).not.toHaveBeenCalled();
  connection.host.auth.getIMSInfo.mockResolvedValue({ accessToken: 'token', imsOrg: 'org' });
  global.fetch.mockResolvedValue(new Response(
    JSON.stringify({ error: 'Configure PDF Services credentials on the Runtime action.' }),
    { status: 503 },
  ));
  await expect(requestCheck(connection, {})).rejects.toThrow('Configure PDF Services credentials');
});

test('registers a Details View panel for the checker', () => {
  expect(methods.detailSidePanel.getPanels()).toEqual([expect.objectContaining({
    id: 'pdf-accessibility',
    contentUrl: '/pdf-accessibility-extension.html#panel',
  })]);
});

describe('background check requests', () => {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const aemHost = 'https://author-demo.adobeaemcloud.com';

  test('starting a check only sends the host and asset path (the token travels in the request headers)', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ state: 'running', stage: 'checking' }, 202));
    expect(await startCheck(connection, '/content/dam/a.pdf')).toMatchObject({ state: 'running' });
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ operation: 'run', aemHost, assetPath: '/content/dam/a.pdf' });
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer current-token');
  });

  test('checking the status sends only the host and asset path', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ state: 'none' }));
    await fetchStatus(connection, '/content/dam/a.pdf');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ operation: 'status', aemHost, assetPath: '/content/dam/a.pdf' });
  });

  test('polls every 15 seconds', () => {
    expect(POLL_INTERVAL_MS).toBe(15000);
  });

  test.each([
    [{ state: 'none' }, { tone: 'neutral', label: 'Not checked yet' }],
    [{ state: 'running', stage: 'checking', startedAt: '2026-12-04T21:34:45.061Z' }, { tone: 'info', label: 'Check in progress', detail: 'Adobe is checking PDF accessibility. A failing PDF is auto-tagged, saved as a new version, and re-checked.' }],
    [{ state: 'running', stage: 'auto-tagging', startedAt: '2026-12-04T21:34:45.061Z' }, { tone: 'info', label: 'Auto-tagging' }],
    [{ state: 'error', message: 'Adobe could not check this PDF.' }, { tone: 'bad', label: 'Check did not complete', detail: 'Adobe could not check this PDF.' }],
    [{ state: 'done', stage: 'passed', summary: { failed: 0, needsManualCheck: 0, passed: 9 } }, { tone: 'ok', label: 'Passed automated checks', counts: { failed: 0, manual: 0, passed: 9 } }],
    [{ state: 'done', stage: 'needs-manual-check', summary: { failed: 0, needsManualCheck: 2, passed: 30 } }, { tone: 'warn', label: '', counts: { failed: 0, manual: 2, passed: 30 } }],
    [{ state: 'done', stage: 'failed', summary: { failed: 4 } }, { tone: 'bad', counts: { failed: 4, manual: 0, passed: 0 } }],
  ])('shows %j', (state, expected) => {
    expect(viewModel(state)).toMatchObject(expected);
  });

  test('timestamps are shown in local time, not raw ISO', () => {
    const { timestamps } = viewModel({
      state: 'done', stage: 'passed', summary: {}, checkedAt: '2026-12-04T21:34:45.061Z', autoTaggedAt: '2026-12-04T21:35:45.061Z',
    });
    expect(timestamps).toEqual([
      expect.stringMatching(/^Last checked: .+$/),
      expect.stringMatching(/^Auto-tagged: .+$/),
    ]);
    expect(timestamps.join(' ')).not.toMatch(/T21:34|\.061Z/);
  });

  test('unchecked PDFs show only the status bubble without explanatory text', () => {
    const view = viewModel({ state: 'none' });
    expect(view.label).toBe('Not checked yet');
    expect(view.detail).toBeUndefined();
  });

  test.each(['passed', 'failed', 'needs-manual-check'])('omits redundant report instructions for %s results', (stage) => {
    expect(viewModel({ state: 'done', stage }).note).toBe('');
  });

  test('an auto-tagged PDF is never shown as passing and says the counts predate tagging', () => {
    const view = viewModel({ state: 'done', stage: 'auto-tagged', summary: { failed: 18, needsManualCheck: 2, passed: 12 } });
    expect(view.tone).not.toBe('ok');
    expect(view.label).toBe('Auto-tagged');
    expect(view.note).toContain('before auto-tagging');
    expect(view.note).toContain('not been re-checked');
  });

  test('an unrecognized stage is never shown as passing', () => {
    expect(viewModel({ state: 'done', stage: 'something-new' }).tone).toBe('neutral');
  });
});

describe('reportByStatus', () => {
  const report = {
    'Detailed Report': {
      Document: [
        { Description: 'Accessibility permission flag must be set', Rule: 'Accessibility permission flag', Status: 'Passed' },
        { Description: 'Document is tagged PDF', Rule: 'Tagged PDF', Status: 'Failed' },
        { Description: 'Logical reading order', Rule: 'Logical Reading Order', Status: 'Needs manual check' },
      ],
      Forms: [{ Description: 'All form fields are tagged', Rule: 'Tagged form fields', Status: 'Passed manually' }],
      Tables: [
        { Description: 'Tables should have headers', Rule: 'Headers', Status: 'Failed' },
        { Description: 'Tables must have a summary', Rule: 'Summary', Status: 'Failed manually' },
      ],
    },
    Summary: { Description: 'The checker found problems.' },
  };

  test('groups every rule into Failed, Manual check and Passed tabs, across categories', () => {
    const groups = reportByStatus(report);
    expect(groups.map(group => [group.label, group.tone, group.rules.length])).toEqual([
      ['Failed', 'bad', 3], ['Manual check', 'warn', 1], ['Passed', 'ok', 2],
    ]);
    expect(groups[0].rules.map(rule => [rule.category, rule.rule, rule.status])).toEqual([
      ['Document', 'Tagged PDF', 'Failed'], ['Tables', 'Headers', 'Failed'], ['Tables', 'Summary', 'Failed manually'],
    ]);
    expect(groups[1].rules[0]).toMatchObject({ category: 'Document', description: 'Logical reading order' });
    expect(groups[2].rules.map(rule => rule.status)).toEqual(['Passed', 'Passed manually']);
  });

  test('leaves out tabs with no rules', () => {
    const groups = reportByStatus({ 'Detailed Report': { Document: [{ Rule: 'Tagged PDF', Status: 'Passed' }] } });
    expect(groups.map(group => [group.label, group.rules.length])).toEqual([['Passed', 1]]);
    const mixed = reportByStatus({
      'Detailed Report': { Document: [{ Rule: 'A', Status: 'Failed' }, { Rule: 'B', Status: 'Needs manual check' }] },
    });
    expect(mixed.map(group => group.label)).toEqual(['Failed', 'Manual check']);
  });

  test('statuses it does not know get their own Skipped tab, never counted as passed', () => {
    const groups = reportByStatus({
      'Detailed Report': { Document: [{ Rule: 'New rule', Status: 'Something new' }, { Rule: 'Old rule', Status: 'Passed' }] },
    });
    expect(groups.map(group => group.label)).toEqual(['Passed', 'Skipped']);
    expect(groups.find(group => group.label === 'Passed').rules.map(rule => rule.rule)).toEqual(['Old rule']);
    expect(groups.find(group => group.label === 'Skipped').rules.map(rule => rule.rule)).toEqual(['New rule']);
  });

  test.each([
    [null], [{}], [{ 'Detailed Report': [] }], [{ 'Detailed Report': {} }], [{ 'Detailed Report': { Document: 'nope' } }],
  ])('returns null for a report it cannot format so the raw tree is shown (%j)', (unknown) => {
    expect(reportByStatus(unknown)).toBeNull();
  });
});

test('local development calls the hosted checker instead of POSTing to the static dev server', async () => {
  global.window = { location: { hostname: 'localhost' } };
  global.fetch = jest.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'running' })));
  await requestCheck(connection, { operation: 'run', assetPath: '/content/dam/guide.pdf' });
  expect(global.fetch).toHaveBeenCalledWith(
    'https://102588-424goldmagpie.adobeio-static.net/api/v1/web/aem/check-pdf-accessibility',
    expect.objectContaining({ method: 'POST' }),
  );
});

test.each([
  ['', 405, 'empty response (HTTP 405)'],
  ['<html>Not found</html>', 404, 'non-JSON response (HTTP 404)'],
  ['{"status":', 200, 'non-JSON response (HTTP 200)'],
  ['null', 200, 'invalid response (HTTP 200)'],
])('surfaces malformed checker responses without an opaque JSON parsing error (%s)', async (body, status, message) => {
  global.fetch = jest.fn().mockResolvedValue(new Response(body, { status }));
  await expect(requestCheck(connection, {})).rejects.toThrow(message);
});
