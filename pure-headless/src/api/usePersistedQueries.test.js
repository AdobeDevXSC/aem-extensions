import { act, renderHook, waitFor } from '@testing-library/react';
import AEMHeadless from '@adobe/aem-headless-client-js';
import { recordResponse } from './responseLog';
import { useFooterLinks, useNavigation, usePageRef, useScreen } from './usePersistedQueries';

jest.mock('@adobe/aem-headless-client-js', () => jest.fn());
jest.mock('./responseLog', () => ({ recordResponse: jest.fn() }));

const sessionConfig = window.WkndSessionConfig;
const runPersistedQuery = jest.fn();
const config = {
  aemHost: 'https://author-demo.example',
  graphqlEndpoint: 'session-namespace',
  authToken: 'temporary-demo-token',
};
const configuration = {
  configurationByPath: { item: { homePage: { _path: '/content/dam/gql-demo-template/site/en/home/home' } } },
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  sessionConfig.save(config, '/');
  AEMHeadless.mockImplementation(() => ({ runPersistedQuery }));
  runPersistedQuery.mockReset();
});

test('screen queries use the proxy with the session token and namespace', async () => {
  const screen = { screen: { body: { _metadata: { stringMetadata: [{ name: 'title', value: 'Home' }] }, block: [] } } };
  runPersistedQuery.mockResolvedValueOnce({ data: configuration }).mockResolvedValueOnce({ data: screen });

  const { result } = renderHook(() => useScreen(''));

  await waitFor(() => expect(result.current.screen).toBe(screen.screen.body));
  expect(AEMHeadless).toHaveBeenCalledWith(expect.objectContaining({
    serviceURL: sessionConfig.defaultProxyURL,
    auth: config.authToken,
  }));
  expect(runPersistedQuery).toHaveBeenNthCalledWith(1, 'session-namespace/gql-demo-configuration', {
    path: '/content/dam/gql-demo-template/site/configuration/configuration',
  });
  // without a path, the screen is the home page of the configuration
  expect(runPersistedQuery).toHaveBeenNthCalledWith(2, 'session-namespace/gql-demo-screen-v2', {
    path: '/content/dam/gql-demo-template/site/en/home/home',
  });
  expect(result.current.title).toBe('Home');
  expect(recordResponse).toHaveBeenCalledWith('screen', screen);
});

test('the configured project and version select the content and the queries', async () => {
  localStorage.setItem('project', 'my-site');
  localStorage.setItem('version', 'v2');
  runPersistedQuery.mockResolvedValue({ data: { configurationByPath: { item: { homePage: { _path: '/home' } } }, screen: { body: [{ block: [] }] } } });

  const { result } = renderHook(() => useScreen('/content/dam/my-site/site/en/about'));

  await waitFor(() => expect(result.current.screen).toEqual({ block: [] }));
  expect(runPersistedQuery).toHaveBeenNthCalledWith(1, 'session-namespace/gql-demo-configuration', {
    path: '/content/dam/my-site/site/configuration/configuration',
  });
  expect(runPersistedQuery).toHaveBeenNthCalledWith(2, 'session-namespace/gql-demo-screen-v3', {
    path: '/content/dam/my-site/site/en/about',
  });
});

test('navigating clears the previous screen and ignores outdated responses', async () => {
  const screenOf = (title) => ({ data: { screen: { body: { _metadata: { stringMetadata: [{ name: 'title', value: title }] }, block: [] } } } });
  let resolveOutdated;
  const outdated = new Promise((resolve) => { resolveOutdated = resolve; });
  runPersistedQuery.mockImplementation(async (name, { path }) => {
    if (name.endsWith('gql-demo-configuration')) return { data: configuration };
    if (path === '/outdated') return outdated;
    return screenOf(path === '/current' ? 'Current' : 'Home');
  });

  const { result, rerender } = renderHook(({ path }) => useScreen(path), { initialProps: { path: '' } });
  await waitFor(() => expect(result.current.title).toBe('Home'));

  rerender({ path: '/outdated' });
  expect(result.current.screen).toBeUndefined();
  rerender({ path: '/current' });
  await waitFor(() => expect(result.current.title).toBe('Current'));
  await act(async () => resolveOutdated(screenOf('Outdated')));
  expect(result.current.title).toBe('Current');
});

test('a missing browser session reaches the error state used by the UI', async () => {
  sessionStorage.clear();
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});

  const { result } = renderHook(() => useScreen(''));

  await waitFor(() => expect(result.current.error).toMatch(/Configure and save/));
  expect(runPersistedQuery).not.toHaveBeenCalled();
  log.mockRestore();
});

test('query errors name the failing persisted query', async () => {
  const error = new Error('Failed to fetch');
  error.toJSON = () => ({ code: 'REQUEST_ERROR', message: 'General Request error: Failed to fetch.' });
  runPersistedQuery.mockRejectedValue(error);
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});

  const { result } = renderHook(() => useScreen(''));

  await waitFor(() => expect(result.current.error).toBe(
    'Error with gql-demo-configuration request:\n General Request error: Failed to fetch.'
  ));
  expect(log).toHaveBeenCalledWith(error);
  log.mockRestore();
});

test('footer links are the screens of the current project, ordered by their position in the footer', async () => {
  const item = (path, positionInFooter, title) => ({
    _path: path, positionInFooter, _metadata: { stringMetadata: [{ name: 'title', value: title }] },
  });
  runPersistedQuery.mockResolvedValue({
    data: {
      screenList: {
        items: [
          item('/content/dam/gql-demo-template/site/en/faq/faq', 'pos10', 'Last'),
          item('/content/dam/gql-demo-template/site/en/about-us/about-us', 'pos2', 'About Us'),
          item('/content/dam/gql-demo-template/site/en/home/home', null, 'Home'),
          item('/content/dam/other-project/site/en/faq/faq', 'pos1', 'Other project'),
          item('/content/dam/gql-demo-template/site/en/magazine/magazine', 'pos1', 'Magazine'),
        ],
      },
    },
  });

  const { result } = renderHook(() => useFooterLinks());

  await waitFor(() => expect(result.current.links).toEqual([
    { name: 'Magazine', path: '/content/dam/gql-demo-template/site/en/magazine/magazine' },
    { name: 'About Us', path: '/content/dam/gql-demo-template/site/en/about-us/about-us' },
    { name: 'Last', path: '/content/dam/gql-demo-template/site/en/faq/faq' },
  ]));
  expect(runPersistedQuery).toHaveBeenCalledWith('session-namespace/gql-demo-footer-links', { locale: 'en' });
  expect(recordResponse).toHaveBeenCalledWith('footerLinks', expect.anything());
});

test('navigation lists the screens of the current project by position', async () => {
  const item = (path, positionInNavigation, title) => ({
    _path: path, positionInNavigation, _metadata: { stringMetadata: [{ name: 'title', value: title }] },
  });
  runPersistedQuery.mockResolvedValue({
    data: {
      screenList: {
        items: [
          item('/content/dam/gql-demo-template/site/en/magazine', 'pos1', 'Magazine'),
          item('/content/dam/other-project/site/en/faq', 'pos2', 'Other'),
          item('/content/dam/gql-demo-template/site/en/faq', 'pos4', 'FAQ'),
        ],
      },
    },
  });

  const { result } = renderHook(() => useNavigation());

  await waitFor(() => expect(result.current.navigation).toEqual({
    pos1: { name: 'Magazine', path: '/content/dam/gql-demo-template/site/en/magazine' },
    pos4: { name: 'FAQ', path: '/content/dam/gql-demo-template/site/en/faq' },
  }));
  expect(runPersistedQuery).toHaveBeenCalledWith('session-namespace/gql-demo-navigation', { locale: 'en' });
});

describe('page references', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  test('are read through the proxy with the session token and walked to their content', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ':items': { root: { ':items': { container: { ':items': { title: { text: 'Hello' } } } } } } }),
    });

    const pageRef = { _authorUrl: 'https://author-demo.example/content/experience-fragments/wknd/footer/master.html' };
    const { result } = renderHook(() => usePageRef(pageRef, [':items', 'root', ':items', 'container', ':items']));

    await waitFor(() => expect(result.current.json).toEqual({ title: { text: 'Hello' } }));
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe(`${sessionConfig.defaultProxyURL}/content/experience-fragments/wknd/footer/master.model.json?aemHost=https%3A%2F%2Fauthor-demo.example`);
    expect(options.headers.get('Authorization')).toBe('Bearer temporary-demo-token');
  });

  test('report failed requests', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });

    const pageRef = { _authorUrl: 'https://author-demo.example/content/experience-fragments/wknd/footer/master.html' };
    const { result } = renderHook(() => usePageRef(pageRef, []));

    await waitFor(() => expect(result.current.error).toMatch(/failed with status 403/));
  });
});
