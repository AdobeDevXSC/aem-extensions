const { main } = require('../src/workfront/actions/proxy');

const originalFetch = global.fetch;
const origin = 'https://main--aem-apps--adobe-rnd.aem.live';
const params = {
  WORKFRONT_ORIGIN: 'https://tenant.my.workfront.com',
  ALLOWED_ORIGINS: origin,
  __ow_method: 'get',
  __ow_path: '/attask/api/v21.0/user/current',
  __ow_headers: { origin, authorization: 'Bearer author-token' },
};

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    status: 200,
    headers: { get: () => 'application/json' },
    text: async () => '{"data":{"ID":"user-id"}}',
  });
});

afterEach(() => {
  global.fetch = originalFetch;
});

test('answers an allowed preflight without a tenant or bearer token', async () => {
  const result = await main({
    ALLOWED_ORIGINS: ` https://other.example, ${origin} `,
    __ow_method: 'options',
    __ow_headers: { origin },
  });
  expect(result.statusCode).toBe(204);
  expect(result.headers).toMatchObject({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    Vary: 'Origin',
  });
  expect(global.fetch).not.toHaveBeenCalled();
});

test.each([
  [origin, origin, 200],
  ['https://*.aem.live', origin, 200],
  ['https://*.aem.live', 'https://nested.host.aem.live', 403],
  [origin, `${origin}.attacker.example`, 403],
  [origin, undefined, 403],
  ['', origin, 403],
])('enforces origin allowlist %s for %s', async (allowed, requestOrigin, status) => {
  const result = await main({
    ...params,
    ALLOWED_ORIGINS: allowed,
    __ow_headers: { ...params.__ow_headers, origin: requestOrigin },
  });
  expect(result.statusCode).toBe(status);
  expect(result.headers['Access-Control-Allow-Origin']).toBe(status === 200 ? requestOrigin : undefined);
  expect(global.fetch).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
});

test('forwards the fixed tenant, raw query and only permitted headers', async () => {
  const result = await main({
    ...params,
    __ow_query: 'fields=ID%2Cname&name=a%2Bb',
    __ow_headers: {
      ...params.__ow_headers,
      accept: 'application/json',
      cookie: 'session=do-not-forward',
      'x-api-key': 'do-not-forward',
    },
  });
  expect(global.fetch).toHaveBeenCalledWith(
    new URL(`${params.WORKFRONT_ORIGIN}${params.__ow_path}?fields=ID%2Cname&name=a%2Bb`),
    {
      method: 'GET',
      headers: { authorization: 'Bearer author-token', accept: 'application/json' },
      redirect: 'manual',
      body: undefined,
    },
  );
  expect(result).toMatchObject({
    statusCode: 200,
    body: '{"data":{"ID":"user-id"}}',
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
    },
  });
});

test.each([
  ['post', 'application/x-www-form-urlencoded; charset=UTF-8', 'name=a%2Bb', 'name=a%2Bb'],
  ['put', 'application/json', Buffer.from('{"name":"demo"}').toString('base64'), Buffer.from('{"name":"demo"}')],
])('forwards %s %s bodies using Runtime raw-http encoding', async (method, contentType, raw, expected) => {
  await main({
    ...params,
    __ow_method: method,
    __ow_headers: { ...params.__ow_headers, 'content-type': contentType },
    __ow_body: raw,
  });
  expect(global.fetch).toHaveBeenCalledWith(expect.any(URL), {
    method: method.toUpperCase(),
    headers: { authorization: 'Bearer author-token', 'content-type': contentType },
    body: expected,
    redirect: 'manual',
  });
});

test.each([
  [{ __ow_method: 'delete' }, 405, 'Method not allowed.'],
  [{ WORKFRONT_ORIGIN: '' }, 500, 'The proxy is not configured.'],
  [{ __ow_path: '/attask/api/v21.0/../../../admin' }, 404, 'Not found.'],
  [{ __ow_path: '/attask/api/v21.0/%2e%2e/%2e%2e/admin' }, 404, 'Not found.'],
  [{ __ow_path: '//attacker.example/attask/api/v21.0/user/current' }, 404, 'Not found.'],
  [{ __ow_headers: { origin } }, 401, 'A bearer token is required.'],
  [{ __ow_headers: { origin, authorization: 'Basic token' } }, 401, 'A bearer token is required.'],
  [{
    __ow_method: 'post',
    __ow_headers: { ...params.__ow_headers, 'content-type': 'text/plain' },
    __ow_body: 'unsupported',
  }, 415, 'Only form or JSON request bodies are supported.'],
])('rejects invalid requests %j before contacting Workfront', async (overrides, statusCode, message) => {
  const result = await main({ ...params, ...overrides });
  expect(result.statusCode).toBe(statusCode);
  expect(JSON.parse(result.body)).toEqual({ error: { message } });
  expect(result.headers['Access-Control-Allow-Origin']).toBe(origin);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('passes upstream authentication errors through with CORS headers', async () => {
  global.fetch.mockResolvedValue({
    status: 401,
    headers: { get: () => 'application/json' },
    text: async () => '{"error":"invalid token"}',
  });
  const result = await main(params);
  expect(result.statusCode).toBe(401);
  expect(result.body).toBe('{"error":"invalid token"}');
  expect(result.headers['Access-Control-Allow-Origin']).toBe(origin);
});

test.each([301, 302, 307, 308])('rejects upstream redirect %s', async (status) => {
  global.fetch.mockResolvedValue({ status });
  const result = await main(params);
  expect(result.statusCode).toBe(502);
  expect(JSON.parse(result.body).error.message).toBe('Workfront returned an unexpected redirect.');
  expect(result.headers['Access-Control-Allow-Origin']).toBe(origin);
});

test('reports network failures with CORS headers', async () => {
  global.fetch.mockRejectedValue(new Error('Connection failed'));
  const result = await main(params);
  expect(result.statusCode).toBe(502);
  expect(JSON.parse(result.body).error.message).toBe('Workfront could not be reached.');
  expect(result.headers['Access-Control-Allow-Origin']).toBe(origin);
});
