const fetch = require('node-fetch');
const {
  ActionError, FIELDS, aemFailure, deleteMetadataProperties, encodePath, readAssetMetadata, writeMetadata,
} = require('./aem');

const ROOT_ID = 'workflow:dam/accessibility-check';
const TAGS = {
  issues: { name: 'accessibility-issues-found', title: 'Accessibility Issues Found' },
};
const tagId = key => `${ROOT_ID}/${TAGS[key].name}`;
// Retired status tags are removed from assets, but never created or assigned.
const STATUS_TAG_IDS = [
  ...Object.keys(TAGS).map(tagId),
  `${ROOT_ID}/check-in-progress`,
  `${ROOT_ID}/check-completed`,
];
const TAXONOMY = [
  { id: 'workflow:dam', title: 'DAM' },
  { id: ROOT_ID, title: 'Accessibility Check' },
  ...Object.keys(TAGS).map(key => ({ id: tagId(key), title: TAGS[key].title })),
];
const RUNNING_STAGES = ['checking', 'auto-tagging'];
const STALE_MS = 15 * 60 * 1000;

function tagUrl(host, id) {
  const [namespace, path] = id.split(':');
  return `${host}/content/cq:tags/${encodeURIComponent(namespace)}/${encodePath(path).replace(/^\//, '')}.json`;
}

async function tagExists(host, token, id) {
  const response = await fetch(tagUrl(host, id), {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    redirect: 'error',
    timeout: 15000,
  });
  if (response.status === 404) return false;
  if (!response.ok) throw aemFailure(response, 'read the accessibility status tags');
  return true;
}

async function createTag(host, token, { id, title }) {
  const response = await fetch(`${host}/bin/tagcommand`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html' },
    body: new URLSearchParams({
      cmd: 'createTag', tag: id, 'jcr:title': title, 'jcr:description': '', _charset_: 'utf-8',
    }).toString(),
    redirect: 'error',
    timeout: 15000,
  });
  if (!response.ok) throw aemFailure(response, `create the tag ${id}`);
}

// Creates the issues tag and missing parents, in order, and verifies each exists afterwards.
async function ensureTaxonomy(host, token) {
  for (const tag of TAXONOMY) {
    if (await tagExists(host, token, tag.id)) continue;
    await createTag(host, token, tag);
    if (!(await tagExists(host, token, tag.id))) {
      throw new ActionError(503, `The tag ${tag.id} could not be created. Create it in AEM Tags and try again.`);
    }
  }
}

function asArray(value) {
  if (Array.isArray(value)) return value.filter(item => typeof item === 'string');
  return typeof value === 'string' && value ? [value] : [];
}

// Writes accessibility metadata and moves the asset to one status tag (or none), keeping its other tags.
async function setState(host, assetPath, token, fields, tag) {
  const current = asArray((await readAssetMetadata(host, assetPath, token))['cq:tags']);
  const next = current.filter(id => !STATUS_TAG_IDS.includes(id));
  if (tag) next.push(tagId(tag));
  const changed = next.length !== current.length || next.some(id => !current.includes(id));
  await writeMetadata(host, assetPath, token, changed ? { ...fields, 'cq:tags': next } : fields);
}

async function clearState(host, assetPath, token, metadata) {
  const names = Object.keys(metadata).filter(name => name.startsWith('pdfAccessibility'));
  const tags = asArray(metadata['cq:tags']);
  const remainingTags = tags.filter(id => !STATUS_TAG_IDS.includes(id));
  const tagsChanged = remainingTags.length !== tags.length;
  if (!names.length && !tagsChanged) return;
  await deleteMetadataProperties(host, assetPath, token, names, tagsChanged ? remainingTags : undefined);
  const saved = await readAssetMetadata(host, assetPath, token);
  if (Object.keys(saved).some(name => name.startsWith('pdfAccessibility')) ||
      asArray(saved['cq:tags']).some(id => STATUS_TAG_IDS.includes(id))) {
    throw new ActionError(502, 'AEM did not clear all accessibility check data. Refresh the status and try again.');
  }
}

function integer(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

// What the extension needs to show progress; a run that stopped reporting is treated as failed.
function describeState(metadata, now = Date.now()) {
  const stored = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    if (metadata[field] !== undefined && metadata[field] !== null && metadata[field] !== '') stored[key] = metadata[field];
  }
  const base = {
    summary: stored.failed === undefined ? undefined : {
      failed: integer(stored.failed), needsManualCheck: integer(stored.needsManualCheck), passed: integer(stored.passed),
    },
    startedAt: stored.startedAt,
    checkedAt: stored.checkedAt,
    autoTaggedAt: stored.autoTaggedAt,
  };
  if (!stored.status) return { state: 'none' };
  if (RUNNING_STAGES.includes(stored.status)) {
    const started = Date.parse(stored.startedAt);
    if (!Number.isFinite(started) || now - started > STALE_MS) {
      return { ...base, state: 'error', stage: 'error', message: 'The previous check did not finish. Run it again.' };
    }
    return { ...base, state: 'running', stage: stored.status };
  }
  if (stored.status === 'error') {
    return { ...base, state: 'error', stage: 'error', message: stored.error || 'The check failed.' };
  }
  let report;
  if (stored.report) {
    try {
      report = JSON.parse(stored.report);
    } catch (error) {
      report = undefined;
    }
  }
  return { ...base, state: 'done', stage: stored.status, report };
}

module.exports = {
  STALE_MS, RUNNING_STAGES, ensureTaxonomy, setState, clearState, describeState, tagId,
};
