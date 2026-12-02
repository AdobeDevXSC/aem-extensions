/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

// Use the AEM Headless SDK to make the GraphQL requests
import AEMHeadless from '@adobe/aem-headless-client-js';

// The connection saved on the landing page is shared with the other apps through session-config.js.
function sessionConfig() {
  const api = window.WkndSessionConfig;
  if (!api) throw new Error('Connection settings could not load. Reload the page.');
  return api;
}

// Explains a failed response with the reason AEM gave, and what to do about an expired or rejected token
async function describeFailure(response) {
  let reason = '';
  try {
    const body = await response.json();
    reason = (body.detail || body.title || body.message || '').replace(/\.$/, '');
  } catch {
    reason = response.statusText;
  }
  const hint = response.status === 401 || response.status === 403
    ? ' Your temporary access token may have expired. Save a new one on the landing page.'
    : '';
  return `AEM responded with ${response.status}${reason ? `: ${reason}` : ''}.${hint}`;
}

export function getAemConfig() {
  const api = sessionConfig();
  return api.requireConfig(api.appRootPath('pure-headless'));
}

// Initialize the AEM Headless Client for every call so a changed session takes effect immediately
const aemHeadlessClient = {
  async runPersistedQuery(name, variables) {
    const config = getAemConfig();
    const options = sessionConfig().clientOptions(config);
    const sessionFetch = options.fetch;
    let failure;
    // The SDK reduces an AEM error response to "[object Object]", so keep AEM's reason
    options.fetch = async (...args) => {
      const response = await sessionFetch(...args);
      if (!response.ok) failure = await describeFailure(response.clone());
      return response;
    };

    try {
      return await new AEMHeadless(options).runPersistedQuery(name, variables);
    } catch (e) {
      if (failure) e.message = failure;
      throw e;
    }
  },

  // Experience fragment pages are read through the same proxy, with the session token.
  async fetchPageRef(url) {
    const config = getAemConfig();
    const { pathname, search } = new URL(url);
    const response = await sessionConfig().fetchRequest(config.proxyURL + pathname + search, { method: 'get' }, config);
    if (!response.ok) throw new Error(`Request for ${pathname} failed with status ${response.status}.`);
    return response.json();
  },
};

// Images and page references are always served from Publish, even when the AEM host is Author
export function publishHost() {
  return getAemConfig().aemHost.replace('://author-', '://publish-').replace(/\/+$/, '');
}

// Prefix URLs with the AEM Publish host
export function addAemHost(url) {
  return url && url.startsWith('/') ? publishHost() + url : url;
}

// Serves an image reference from AEM Publish.
export function imageUrl(image) {
  if (!image) return undefined;
  if (image._path) return addAemHost(image._path);
  if (image._dynamicUrl) return addAemHost(image._dynamicUrl);
  return image._publishUrl || image._authorUrl?.replace('://author-', '://publish-');
}

// The .model.json URL of an experience fragment page reference
export function pageRefUrl({ _authorUrl, _publishUrl }) {
  return (_authorUrl || _publishUrl).replace('.html', '.model.json');
}

export default aemHeadlessClient;
