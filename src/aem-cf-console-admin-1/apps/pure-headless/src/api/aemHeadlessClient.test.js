import AEMHeadless from '@adobe/aem-headless-client-js';
import aemHeadlessClient, { addAemHost, imageUrl, pageRefUrl } from './aemHeadlessClient';

jest.mock('@adobe/aem-headless-client-js', () => jest.fn());

const sessionConfig = window.WkndSessionConfig;

beforeEach(() => {
  sessionStorage.clear();
  sessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
});

test('images are served from the Publish host of the Author connection', () => {
  expect(addAemHost('/content/dam/a.jpg')).toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(addAemHost('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
});

test('images use original asset paths and support legacy Publish or Author URLs', () => {
  expect(imageUrl({ _path: '/content/dam/a.jpg', _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(imageUrl({ _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.jpg', _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(imageUrl({ _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(imageUrl({ _publishUrl: 'https://publish-demo.example/content/dam/p.jpg', _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/p.jpg');
  expect(imageUrl(null)).toBeUndefined();
  expect(imageUrl({ _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.webp' })).toBeUndefined();
});

test('page references are read from their model.json', () => {
  expect(pageRefUrl({ _authorUrl: 'https://author-demo.example/content/experience-fragments/x/master.html' }))
    .toBe('https://author-demo.example/content/experience-fragments/x/master.model.json');
});

describe('persisted query failures', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  // The SDK reports an AEM error response as "[object Object]"
  const failWith = (status, body) => {
    global.fetch = jest.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
    AEMHeadless.mockImplementation((options) => ({
      runPersistedQuery: async () => {
        await options.fetch('https://proxy.example/graphql/execute.json/wknd-shared/q');
        throw new Error('[AEMHeadless:API_ERROR] There was a problem with your API call: [object Object].');
      },
    }));
  };

  test('keep the reason of AEM and suggest a new token when it has expired', async () => {
    failWith(401, { title: 'Unauthorized', detail: 'Token is expired.' });

    await expect(aemHeadlessClient.runPersistedQuery('wknd-shared/q', {})).rejects.toThrow(
      'AEM responded with 401: Token is expired. Your temporary access token may have expired. Save a new one on the landing page.'
    );
  });

  test('keep the reason of other failures without a hint', async () => {
    failWith(404, { detail: 'No such query.' });

    await expect(aemHeadlessClient.runPersistedQuery('wknd-shared/q', {})).rejects.toThrow('AEM responded with 404: No such query.');
  });
});
