const { Core } = require('@adobe/aio-sdk');
const fetch = require('node-fetch');
const { errorResponse, getBearerToken } = require('../utils');
const {
  ActionError, FIELDS, authorHost, pdfPath, readAssetMetadata,
} = require('./aem');
const { ensureTaxonomy, setState, clearState, describeState } = require('./taxonomy');

const OPERATIONS = ['run', 'status', 'clear'];
const WORKER_PATH = 'aem/check-pdf-accessibility-worker';

// Starts the long-running worker without waiting for it (an HTTP request cannot outlast about a minute).
async function startWorker(host, assetPath, token) {
  const { __OW_API_HOST: apiHost, __OW_NAMESPACE: namespace, __OW_API_KEY: apiKey } = process.env;
  if (!apiHost || !namespace || !apiKey) {
    throw new ActionError(503, 'The Runtime action cannot start the background worker (namespace credentials are unavailable).');
  }
  const base = /^https?:\/\//.test(apiHost) ? apiHost : `https://${apiHost}`;
  const response = await fetch(
    `${base}/api/v1/namespaces/${encodeURIComponent(namespace)}/actions/${WORKER_PATH}?blocking=false`,
    {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(apiKey).toString('base64')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ aemHost: host, assetPath, token }),
      timeout: 15000,
    },
  );
  if (response.status !== 200 && response.status !== 202) {
    throw new ActionError(502, `Unable to start the background check (HTTP ${response.status}).`);
  }
}

async function main(params) {
  const logger = Core.Logger('check-pdf-accessibility', { level: params.LOG_LEVEL || 'info' });
  const token = getBearerToken(params);
  if (params.__ow_method !== 'post') return errorResponse(405, 'Use POST for PDF accessibility checks.', logger);
  if (!token || !token.trim()) return errorResponse(401, 'An Adobe bearer token is required.', logger);
  if (!OPERATIONS.includes(params.operation)) return errorResponse(400, 'operation must be run, status or clear.', logger);
  const { assetPath } = params;
  if (!pdfPath(assetPath)) {
    return errorResponse(400, 'Select one .pdf asset under /content/dam/ with a valid path.', logger);
  }

  try {
    const host = authorHost(params);
    const metadata = await readAssetMetadata(host, assetPath, token);
    const current = describeState(metadata);
    if (params.operation === 'status') return { statusCode: 200, body: current };
    if (params.operation === 'clear') {
      if (current.state === 'running') {
        throw new ActionError(409, 'A check is still running. Wait for it to finish before clearing its data.');
      }
      await clearState(host, assetPath, token, metadata);
      return { statusCode: 200, body: { state: 'none' } };
    }

    // The issues tag must exist before the worker can flag accessibility issues.
    await ensureTaxonomy(host, token);
    if (current.state === 'running') {
      return { statusCode: 202, body: { state: 'running', stage: current.stage, startedAt: current.startedAt } };
    }
    const startedAt = new Date().toISOString();
    await setState(host, assetPath, token, {
      [FIELDS.status]: 'checking', [FIELDS.startedAt]: startedAt, [FIELDS.error]: '', [FIELDS.report]: '',
    }, null);
    try {
      await startWorker(host, assetPath, token);
    } catch (error) {
      const message = error instanceof ActionError ? error.message : 'Unable to start the background check.';
      await setState(host, assetPath, token, { [FIELDS.status]: 'error', [FIELDS.error]: message }, null)
        .catch(() => logger.error('Unable to record the failure on the asset.'));
      throw error;
    }
    return { statusCode: 202, body: { state: 'running', stage: 'checking', startedAt } };
  } catch (error) {
    logger.error('PDF accessibility request failed.');
    if (error instanceof ActionError) return errorResponse(error.status, error.message, logger);
    return errorResponse(502, 'The PDF accessibility request could not be completed. Verify AEM access, then try again.', logger);
  }
}

module.exports = { main };
