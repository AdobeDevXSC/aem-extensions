/* eslint-env browser */
const { attach } = require('@adobe/uix-guest');
const { extensionId, isPdfSelection } = require('./extension');

const checkerPath = '/api/v1/web/aem/check-pdf-accessibility';
const POLL_INTERVAL_MS = 15000;

// Parcel inlines these variables at build time from the environment or .env.
function previewCheckerUrl() {
  const namespace = process.env.AIO_RUNTIME_NAMESPACE || process.env.AIO_runtime_namespace;
  if (!namespace) throw new Error('Set AIO_RUNTIME_NAMESPACE in .env to preview locally.');
  return `https://${namespace}.adobeio-static.net${checkerPath}`;
}

function isLocalPreview() {
  return typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
}

async function requestCheck(connection, body) {
  const { accessToken } = await connection.host.auth.getIMSInfo();
  if (!accessToken) throw new Error('The AEM session is unavailable. Sign in again.');
  const response = await fetch(isLocalPreview() ? previewCheckerUrl() : checkerPath, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(`Checker returned an empty response (HTTP ${response.status}). Verify that the checker Runtime action is deployed.`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error(`Checker returned a non-JSON response (HTTP ${response.status}). Verify the checker Runtime endpoint.`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Checker returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Checker request failed (HTTP ${response.status}).`);
  return data;
}

// The action does the work in the background; these only send the host, asset path and token (via the SDK).
async function startCheck(connection, assetPath) {
  const aemHost = await connection.host.discovery.getAemHost();
  return requestCheck(connection, { operation: 'run', aemHost, assetPath });
}

async function fetchStatus(connection, assetPath) {
  const aemHost = await connection.host.discovery.getAemHost();
  return requestCheck(connection, { operation: 'status', aemHost, assetPath });
}

async function clearCheck(connection, assetPath) {
  const aemHost = await connection.host.discovery.getAemHost();
  return requestCheck(connection, { operation: 'clear', aemHost, assetPath });
}

const STAGES = {
  checking: {
    tone: 'info',
    label: 'Check in progress',
    detail: 'Adobe is checking PDF accessibility. A failing PDF is auto-tagged, saved as a new version, and re-checked.',
  },
  'auto-tagging': {
    tone: 'info',
    label: 'Auto-tagging',
    detail: 'The PDF failed the check. Adobe is auto-tagging it, saving a new version in AEM, and re-checking the tagged PDF.',
  },
  passed: { tone: 'ok', label: 'Passed automated checks' },
  failed: { tone: 'bad', label: '' },
  'needs-manual-check': { tone: 'warn', label: '' },
  'auto-tagged': { tone: 'warn', label: 'Auto-tagged' },
};

function formatTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

// What the panel shows for a status response: a badge, optional counts, and secondary text.
function viewModel(state) {
  if (!state || state.state === 'none') {
    return { tone: 'neutral', label: 'Not checked yet' };
  }
  const counts = state.summary && {
    failed: state.summary.failed ?? 0, manual: state.summary.needsManualCheck ?? 0, passed: state.summary.passed ?? 0,
  };
  if (state.state === 'error') {
    return { tone: 'bad', label: 'Check did not complete', detail: state.message || 'The check failed.', counts };
  }
  const stage = STAGES[state.stage] || { tone: 'neutral', label: 'Unknown status' };
  if (state.state === 'running') {
    return {
      tone: stage.tone,
      label: stage.label,
      detail: stage.detail,
      meta: `Started ${formatTime(state.startedAt)}. It runs in the background, so you can close this and come back.`,
    };
  }
  const timestamps = [];
  if (state.checkedAt) timestamps.push(`Last checked: ${formatTime(state.checkedAt)}`);
  if (state.autoTaggedAt) timestamps.push(`Auto-tagged: ${formatTime(state.autoTaggedAt)}`);
  const note = state.stage === 'auto-tagged'
    ? 'These counts are from before auto-tagging. The tagged PDF was saved as a new version and has not been re-checked; run the check again to verify it.'
    : '';
  return { tone: stage.tone, label: stage.label, counts, timestamps, note };
}

const RULE_TONES = {
  Failed: 'bad', 'Failed manually': 'bad', 'Needs manual check': 'warn', Passed: 'ok', 'Passed manually': 'ok', Skipped: 'neutral',
};
const STATUS_TABS = [
  { tone: 'bad', label: 'Failed' },
  { tone: 'warn', label: 'Manual check' },
  { tone: 'ok', label: 'Passed' },
  { tone: 'neutral', label: 'Skipped' },
];

// Groups every rule in Adobe's "Detailed Report" by result: Failed, Manual check, Passed, and Skipped for any
// status it does not recognize. Empty groups are left out. Rules keep Adobe's order and note their category.
// Returns null for any other shape.
function reportByStatus(report) {
  const detailed = report && typeof report === 'object' ? report['Detailed Report'] : undefined;
  if (!detailed || typeof detailed !== 'object' || Array.isArray(detailed)) return null;
  const rules = [];
  for (const [category, items] of Object.entries(detailed)) {
    if (!Array.isArray(items)) return null;
    items
      .filter(item => item && typeof item === 'object' && typeof item.Status === 'string')
      .forEach(item => rules.push({
        category,
        status: item.Status,
        tone: RULE_TONES[item.Status] || 'neutral',
        rule: String(item.Rule ?? ''),
        description: String(item.Description ?? ''),
      }));
  }
  if (!rules.length) return null;
  return STATUS_TABS
    .map(tab => ({ ...tab, rules: rules.filter(rule => rule.tone === tab.tone) }))
    .filter(tab => tab.rules.length);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderRules(rules) {
  const list = element('ul', 'rules');
  rules.forEach((rule) => {
    const item = element('li', `rule ${rule.tone}`);
    item.append(element('span', `status ${rule.tone}`, rule.status));
    const body = element('div', 'rule-body');
    body.append(element('strong', '', rule.rule));
    if (rule.description) body.append(element('span', 'rule-description', rule.description));
    body.append(element('span', 'rule-category', rule.category));
    item.append(body);
    list.append(item);
  });
  return list;
}

// One tab per result (Failed, Manual check, Passed); arrow keys, Home and End move between tabs.
function renderTabs(groups, container) {
  const tablist = element('div', 'tabs');
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', 'Report results');
  const tabs = [];
  const panels = [];
  const prefix = `report-${Math.random().toString(36).slice(2, 8)}`;

  function select(index, focus) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (focus) tabs[index].focus();
  }

  groups.forEach((group, index) => {
    const tab = element('button', `tab ${group.tone}`);
    tab.type = 'button';
    tab.id = `${prefix}-tab-${index}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', `${prefix}-panel-${index}`);
    tab.append(element('span', 'tab-name', group.label), element('span', `chip ${group.tone}`, String(group.rules.length)));
    tab.onclick = () => select(index, false);
    tabs.push(tab);
    tablist.append(tab);

    const panel = element('div', 'tabpanel');
    panel.id = `${prefix}-panel-${index}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.append(renderRules(group.rules));
    panels.push(panel);
  });

  tablist.onkeydown = (event) => {
    const current = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
    const moves = {
      ArrowRight: (current + 1) % tabs.length,
      ArrowLeft: (current - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(moves[event.key], true);
  };

  // Opens on the first tab, so a failing PDF opens on its failures.
  select(0, false);
  container.append(tablist, ...panels);
}

// Readable report in Failed / Manual check / Passed tabs. Falls back to a plain tree for unknown shapes.
function renderFormattedReport(report, container) {
  const groups = reportByStatus(report);
  if (!groups) {
    renderReport(report, container);
    return;
  }
  const description = report.Summary && typeof report.Summary.Description === 'string' ? report.Summary.Description : '';
  if (description) container.append(element('p', 'muted', description));
  renderTabs(groups, container);
}

function renderReport(value, container) {
  if (value !== null && typeof value === 'object') {
    const list = document.createElement('dl');
    for (const [key, child] of Object.entries(value)) {
      const term = document.createElement('dt');
      term.textContent = key;
      const description = document.createElement('dd');
      renderReport(child, description);
      list.append(term, description);
    }
    container.append(list);
  } else {
    const text = document.createElement('span');
    text.textContent = value === null ? 'Not specified' : String(value);
    container.append(text);
  }
}

function mountChecker(connection, assetPath, root, clearButton) {
  const get = name => root.querySelector(`[data-ref="${name}"]`);
  const status = get('status');
  const updated = get('updated');
  const check = get('check');
  const refresh = get('refresh');
  const badge = get('badge');
  const detail = get('detail');
  const meta = get('meta');
  const note = get('note');
  const results = get('results');
  const reportContainer = get('report');
  const download = get('download');
  download.download = `${assetPath.split('/').pop()}.accessibility.json`;
  let closed = false;
  let timer;
  let busy = false;
  let running = false;
  let queued = false;
  let reportUrl;
  window.addEventListener('pagehide', () => {
    closed = true;
    clearTimeout(timer);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
  }, { once: true });

  function syncControls() {
    check.disabled = busy || running || queued || closed;
    refresh.disabled = busy || queued || closed;
    clearButton.disabled = busy || running || queued || closed;
  }

  function showReport(report) {
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = undefined;
    results.hidden = !report;
    reportContainer.replaceChildren();
    download.removeAttribute('href');
    if (!report) return;
    renderFormattedReport(report, reportContainer);
    reportUrl = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    download.href = reportUrl;
  }

  function render(state) {
    const view = viewModel(state);
    running = state.state === 'running';
    status.setAttribute('role', 'status');
    status.textContent = '';
    badge.textContent = view.label;
    badge.hidden = !view.label;
    badge.className = `badge ${view.tone}`;
    detail.textContent = view.detail || '';
    meta.textContent = view.meta || '';
    if (view.timestamps) meta.append(...view.timestamps.map(text => element('span', 'badge neutral', text)));
    note.hidden = !view.note;
    note.textContent = view.note || '';
    updated.textContent = running ? `Status updated ${new Date().toLocaleTimeString()}. Refreshes every 15 seconds.` : '';
    check.textContent = state.state === 'none' ? 'Check accessibility' : 'Check again';
    refresh.hidden = !running;
    showReport(running ? undefined : state.report);
    clearTimeout(timer);
    if (running && !closed) timer = setTimeout(update, POLL_INTERVAL_MS);
  }

  // Used by the 15-second timer and the manual button.
  async function update() {
    if (busy || closed) return;
    clearTimeout(timer);
    busy = true;
    syncControls();
    try {
      const state = await fetchStatus(connection, assetPath);
      if (!closed) render(state);
    } catch (error) {
      if (closed) return;
      status.setAttribute('role', 'alert');
      status.textContent = `Unable to read the check status. ${error.message}`;
      if (running) timer = setTimeout(update, POLL_INTERVAL_MS);
    } finally {
      busy = false;
      syncControls();
    }
  }

  async function start() {
    if (busy || running || closed) return 'skipped';
    clearTimeout(timer);
    busy = true;
    syncControls();
    status.setAttribute('role', 'status');
    status.textContent = 'Starting the check...';
    try {
      const state = await startCheck(connection, assetPath);
      if (!closed) render(state);
      return 'started';
    } catch (error) {
      if (!closed) {
        status.setAttribute('role', 'alert');
        status.textContent = error.message;
      }
      return 'failed';
    } finally {
      busy = false;
      syncControls();
    }
  }

  check.onclick = start;
  refresh.onclick = update;
  clearButton.onclick = async () => {
    if (busy || running || queued || closed) return;
    clearTimeout(timer);
    busy = true;
    syncControls();
    status.setAttribute('role', 'status');
    status.textContent = 'Clearing the saved check...';
    try {
      const state = await clearCheck(connection, assetPath);
      if (!closed) render(state);
    } catch (error) {
      if (!closed) {
        status.setAttribute('role', 'alert');
        status.textContent = `Unable to clear the check. ${error.message}`;
      }
    } finally {
      busy = false;
      syncControls();
    }
  };
  status.textContent = 'Reading the saved status...';
  return {
    update,
    start,
    setQueued(value) {
      queued = value;
      syncControls();
    },
  };
}

// Each asset has its own report, polling timer and error state; only request submissions are sequential.
async function mountCheckers(connection, assetPaths) {
  const multiple = assetPaths.length > 1;
  const template = document.getElementById('check-template');
  const container = document.getElementById('checks');
  const debugChecks = document.getElementById('debug-checks');
  const checkers = assetPaths.map((assetPath) => {
    const root = element('section', 'asset-checker');
    if (multiple) {
      root.setAttribute('aria-label', assetPath);
      root.append(element('h2', 'asset-name', assetPath.split('/').pop()));
    }
    root.append(template.content.cloneNode(true));
    root.querySelector('[data-ref="results"]').open = !multiple;
    container.append(root);
    const clearButton = element('button', 'debug-clear', multiple ? `Clear check: ${assetPath.split('/').pop()}` : 'Clear check');
    clearButton.type = 'button';
    clearButton.disabled = true;
    clearButton.setAttribute('aria-label', `Clear check for ${assetPath}`);
    debugChecks.append(clearButton);
    return mountChecker(connection, assetPath, root, clearButton);
  });
  document.getElementById('checker').hidden = false;
  const status = document.getElementById('status');
  document.querySelector('#checker .top').after(status);
  status.textContent = '';
  const infoToggle = document.getElementById('info-toggle');
  const info = document.getElementById('info');
  infoToggle.onclick = () => {
    info.hidden = !info.hidden;
    infoToggle.setAttribute('aria-expanded', String(!info.hidden));
  };

  let closed = false;
  window.addEventListener('pagehide', () => { closed = true; }, { once: true });
  const checkAll = document.getElementById('check-all');
  const batchStatus = document.getElementById('batch-status');
  document.getElementById('batch').hidden = !multiple;
  document.getElementById('selection').textContent = `${assetPaths.length} PDF selected`;
  let starting = false;
  checkAll.onclick = async () => {
    if (starting || closed) return;
    starting = true;
    checkAll.disabled = true;
    checkers.forEach(checker => checker.setQueued(true));
    const counts = { started: 0, skipped: 0, failed: 0 };
    batchStatus.setAttribute('role', 'status');
    try {
      for (const [index, checker] of checkers.entries()) {
        if (closed) break;
        batchStatus.textContent = `Starting checks: ${index + 1} of ${checkers.length}...`;
        counts[await checker.start()]++;
      }
      if (!closed) {
        batchStatus.setAttribute('role', counts.failed ? 'alert' : 'status');
        batchStatus.textContent = `${counts.started} started, ${counts.skipped} already running or busy, ${counts.failed} failed to start.` +
          (counts.failed ? ' See the errors below.' : '');
      }
    } finally {
      starting = false;
      checkAll.disabled = closed;
      checkers.forEach(checker => checker.setQueued(false));
    }
  };

  for (const checker of checkers) {
    if (closed) break;
    await checker.update();
  }
  checkAll.disabled = closed;
}

async function openChecker() {
  const connection = await attach({ id: extensionId });
  const payload = await connection.host.modal.getPayload();
  const assetPaths = payload?.assetPaths ?? [payload?.assetPath];
  if (!Array.isArray(assetPaths) || !isPdfSelection(assetPaths.map(path => ({ path })))) {
    throw new Error('Select one or more PDF assets to check.');
  }
  const closeButton = document.getElementById('close');
  closeButton.hidden = false;
  closeButton.onclick = async () => {
    try {
      await connection.host.modal.closeDialog();
    } catch (error) {
      document.getElementById('status').textContent = 'Unable to close the dialog. Try again.';
    }
  };
  await mountCheckers(connection, [...new Set(assetPaths)]);
}

async function openPanel() {
  const connection = await attach({ id: extensionId });
  const { path } = await connection.host.details.getCurrentResourceInfo();
  if (!isPdfSelection([{ path }])) {
    document.getElementById('status').textContent = 'The PDF accessibility check is available for PDF assets only.';
    return;
  }
  await mountCheckers(connection, [path]);
}

module.exports = {
  POLL_INTERVAL_MS, openChecker, openPanel, requestCheck, startCheck, fetchStatus, renderReport, reportByStatus, viewModel,
};
