const fetch = require('node-fetch');

const MAX_PDF_BYTES = 100 * 1024 * 1024;
const FIELDS = {
  status: 'pdfAccessibilityStatus',
  failed: 'pdfAccessibilityFailed',
  needsManualCheck: 'pdfAccessibilityNeedsManualCheck',
  passed: 'pdfAccessibilityPassed',
  startedAt: 'pdfAccessibilityStartedAt',
  checkedAt: 'pdfAccessibilityCheckedAt',
  autoTaggedAt: 'pdfAccessibilityAutoTaggedAt',
  error: 'pdfAccessibilityError',
  report: 'pdfAccessibilityReport',
};
const VERSION_LABEL = 'PDF accessibility auto-tag (Adobe PDF Services)';

// Labels must be unique in a version history, so each one carries the UTC time it was made.
const versionLabel = () => `${VERSION_LABEL} ${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}`;

class ActionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

function assetApiUrl(host, assetPath) {
  return `${host}/api/assets${encodePath(assetPath.slice('/content/dam'.length))}`;
}

function aemFailure(response, action) {
  const status = [401, 403, 404].includes(response.status) ? response.status : 502;
  return new ActionError(status, `Unable to ${action} in AEM (HTTP ${response.status}).`);
}

async function readOriginalPdf(host, assetPath, token) {
  const response = await fetch(`${host}${encodePath(assetPath)}/jcr:content/renditions/original`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' },
    redirect: 'error',
    timeout: 15000,
    size: MAX_PDF_BYTES,
  });
  if (!response.ok) throw aemFailure(response, 'read the selected asset');
  if ((response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/pdf') {
    response.body.destroy();
    throw new ActionError(415, 'Only assets with the application/pdf MIME type can be checked.');
  }
  if (Number(response.headers.get('content-length')) > MAX_PDF_BYTES) {
    response.body.destroy();
    throw new ActionError(413, 'PDF files must be no larger than 100 MiB.');
  }
  const bytes = await response.buffer();
  if (!bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
    throw new ActionError(415, 'The selected asset does not contain a PDF header.');
  }
  return bytes;
}

async function formPost(url, token, fields, action) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(fields).toString(),
    redirect: 'error',
    timeout: 15000,
  });
  if (!response.ok) throw aemFailure(response, action);
  return response;
}

// Direct binary upload; createVersion keeps the previous binary in the asset's version history.
async function uploadNewVersion({ host, assetPath, token, bytes }) {
  const slash = assetPath.lastIndexOf('/');
  const folder = assetPath.slice(0, slash);
  const fileName = assetPath.slice(slash + 1);
  const initiated = await (await formPost(
    `${host}${encodePath(folder)}.initiateUpload.json`,
    token,
    { fileName, fileSize: String(bytes.length) },
    'start the upload of the tagged PDF',
  )).json();
  const file = initiated?.files?.[0];
  const uris = file?.uploadURIs;
  if (!file || !Array.isArray(uris) || !uris.length || typeof file.uploadToken !== 'string' ||
      typeof initiated.completeURI !== 'string' ||
      !/^\/content\/dam\/[^?#]*\.completeUpload\.json$/.test(initiated.completeURI) ||
      !uris.every(uri => typeof uri === 'string' && uri.startsWith('https://'))) {
    throw new ActionError(502, 'AEM returned an unexpected upload response.');
  }
  const partSize = Math.ceil(bytes.length / uris.length);
  if ((file.maxPartSize && partSize > file.maxPartSize) || (file.minPartSize && uris.length > 1 && partSize < file.minPartSize)) {
    throw new ActionError(502, 'AEM returned upload parts that do not fit the tagged PDF.');
  }
  for (let index = 0; index < uris.length; index += 1) {
    const part = bytes.subarray(index * partSize, (index + 1) * partSize);
    // Presigned storage URLs must not receive the AEM bearer token.
    const response = await fetch(uris[index], { method: 'PUT', body: part, redirect: 'error', timeout: 60000 });
    if (!response.ok) throw new ActionError(502, `Unable to upload the tagged PDF to AEM storage (HTTP ${response.status}).`);
  }
  await formPost(`${host}${initiated.completeURI}`, token, {
    fileName,
    fileSize: String(bytes.length),
    mimeType: 'application/pdf',
    uploadToken: file.uploadToken,
    createVersion: 'true',
    versionLabel: versionLabel(),
    versionComment: 'Tagged by Adobe PDF Services Auto-Tag from the PDF accessibility extension.',
  }, 'complete the upload of the tagged PDF');
}

async function writeMetadata(host, assetPath, token, properties) {
  const response = await fetch(assetApiUrl(host, assetPath), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ class: 'asset', properties: { metadata: properties } }),
    redirect: 'error',
    timeout: 15000,
  });
  if (!response.ok) throw aemFailure(response, 'save the accessibility metadata');
}

async function deleteMetadataProperties(host, assetPath, token, names, remainingTags) {
  const fields = new URLSearchParams(names.map(name => [`${name}@Delete`, 'true']));
  if (remainingTags !== undefined) {
    fields.set('cq:tags@Delete', 'true');
    fields.set('cq:tags@TypeHint', 'String[]');
    remainingTags.forEach(tag => fields.append('cq:tags', tag));
  }
  await formPost(`${host}${encodePath(assetPath)}/jcr:content/metadata`, token, fields, 'clear the accessibility check');
}

// Returns the asset's jcr:content/metadata properties as exposed by the Assets HTTP API.
async function readAssetMetadata(host, assetPath, token) {
  const response = await fetch(`${assetApiUrl(host, assetPath)}.json`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    redirect: 'error',
    timeout: 15000,
  });
  if (!response.ok) throw aemFailure(response, 'read the asset metadata');
  const data = await response.json();
  const all = data && typeof data.properties === 'object' && data.properties ? data.properties : {};
  return all.metadata && typeof all.metadata === 'object' ? all.metadata : {};
}

const AUTHOR_ORIGIN = /^https:\/\/author-[a-zA-Z0-9-]+\.adobeaemcloud\.com\/?$/;

// The host comes from the Assets UI that sent the request. AEM_ASSETS_HOST optionally pins it to one author origin.
function authorHost(params) {
  const configuredHost = params.AEM_ASSETS_HOST;
  if (configuredHost === undefined || configuredHost === null || configuredHost === '') {
    if (typeof params.aemHost !== 'string' || !AUTHOR_ORIGIN.test(params.aemHost)) {
      throw new ActionError(400, 'The request must include the HTTPS AEM Cloud author origin it came from.');
    }
    return new URL(params.aemHost).origin;
  }
  if (typeof configuredHost !== 'string' || !AUTHOR_ORIGIN.test(configuredHost)) {
    throw new ActionError(503, 'AEM_ASSETS_HOST, when set, must be your HTTPS AEM Cloud author origin.');
  }
  const host = new URL(configuredHost).origin;
  if (params.aemHost !== host && params.aemHost !== `${host}/`) {
    throw new ActionError(403, 'The current AEM host does not match AEM_ASSETS_HOST.');
  }
  return host;
}

function pdfPath(path) {
  return typeof path === 'string' && path.startsWith('/content/dam/') &&
    /\.pdf$/i.test(path) && !/[%\\?#]/.test(path) &&
    !Array.from(path).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) &&
    !path.slice(1).split('/').some(part => part === '.' || part === '..' || part === '');
}

module.exports = {
  ActionError,
  FIELDS,
  MAX_PDF_BYTES,
  aemFailure,
  authorHost,
  deleteMetadataProperties,
  encodePath,
  pdfPath,
  readAssetMetadata,
  readOriginalPdf,
  uploadNewVersion,
  writeMetadata,
};
