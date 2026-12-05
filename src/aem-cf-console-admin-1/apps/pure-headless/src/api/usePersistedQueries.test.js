import { act, renderHook, waitFor } from '@testing-library/react';
import AEMHeadless from '@adobe/aem-headless-client-js';
import { recordResponse } from './responseLog';
import { useAdventure, useArticle, useAuthor, useAuthorArticles, useNavigation, usePageRef, useScreen } from './usePersistedQueries';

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
  expect(runPersistedQuery).toHaveBeenNthCalledWith(2, 'session-namespace/gql-demo-screen', {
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

test.each([
  [null, 'gql-demo-adventure'],
  ['v1', 'gql-demo-adventure-v1'],
])('adventure queries use %s mode with the expected endpoint', async (mode, query) => {
  if (mode) localStorage.setItem('rda', mode);
  const adventure = { title: 'Bali Surf Camp' };
  runPersistedQuery
    .mockResolvedValueOnce({ data: {
      configurationByPath: { item: { adventuresHome: '/content/dam/gql-demo-template/en/adventures' } },
    } })
    .mockResolvedValueOnce({ data: { adventureByPath: { item: adventure } } });

  const { result } = renderHook(() => useAdventure('/gql-demo-template/en/adventures/bali-surf-camp/bali-surf-camp'));

  await waitFor(() => expect(result.current.adventure).toBe(adventure));
  expect(runPersistedQuery).toHaveBeenLastCalledWith(`session-namespace/${query}`, {
    path: '/content/dam/gql-demo-template/en/adventures/bali-surf-camp/bali-surf-camp',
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

test('article queries the article of the path next to the configuration', async () => {
  const article = { title: 'Ski Touring', main: { html: '<p>Text</p>' } };
  runPersistedQuery
    .mockResolvedValueOnce({ data: configuration })
    .mockResolvedValueOnce({ data: { articleByPath: { item: article } } });

  const { result } = renderHook(() => useArticle('/content/dam/wknd-shared/en/magazine/skitouring/skitouring'));

  await waitFor(() => expect(result.current.article).toBe(article));
  expect(runPersistedQuery).toHaveBeenLastCalledWith('session-namespace/article-by-path', { articlePath: '/content/dam/wknd-shared/en/magazine/skitouring/skitouring' });
  expect(recordResponse).toHaveBeenCalledWith('article', expect.anything());
});

test('an article that does not exist reaches the error state', async () => {
  runPersistedQuery
    .mockResolvedValueOnce({ data: configuration })
    .mockResolvedValueOnce({ data: { articleByPath: { item: null } } });

  const { result } = renderHook(() => useArticle('/content/dam/missing'));

  await waitFor(() => expect(result.current.error).toBe('Cannot find the article at /content/dam/missing'));
});

test('contributors load their own fragment through the saved namespace and record the response', async () => {
  const author = { _path: '/content/dam/authors/guide', firstName: 'Alex' };
  const response = { authorByPath: { item: author } };
  runPersistedQuery
    .mockResolvedValueOnce({ data: configuration })
    .mockResolvedValueOnce({ data: response });

  const { result } = renderHook(() => useAuthor(author._path));

  await waitFor(() => expect(result.current.author).toBe(author));
  expect(result.current.configuration).toBe(configuration.configurationByPath.item);
  expect(runPersistedQuery).toHaveBeenLastCalledWith('session-namespace/gql-demo-author', { path: author._path });
  expect(recordResponse).toHaveBeenCalledWith('author', response);
});

test('author articles use the shared query with the name of the author and record the response', async () => {
  const response = { articleList: { items: [{ _path: '/content/dam/article', title: 'Surf' }] } };
  runPersistedQuery.mockResolvedValueOnce({ data: response });

  const { result } = renderHook(() => useAuthorArticles({ firstName: 'Justin', lastName: 'Barr' }));

  await waitFor(() => expect(result.current.articles).toEqual(response.articleList.items));
  expect(runPersistedQuery).toHaveBeenCalledWith('session-namespace/article-by-author', { authorFirstName: 'Justin', authorLastName: 'Barr' });
  expect(recordResponse).toHaveBeenCalledWith('authorArticles', response);
});

test('author articles wait for the author and are empty without one', async () => {
  const { result } = renderHook(() => useAuthorArticles(undefined));

  await waitFor(() => expect(result.current.articles).toEqual([]));
  expect(runPersistedQuery).not.toHaveBeenCalled();
});

test('a missing contributor reaches the error state', async () => {
  runPersistedQuery
    .mockResolvedValueOnce({ data: configuration })
    .mockResolvedValueOnce({ data: { authorByPath: { item: null } } });

  const { result } = renderHook(() => useAuthor('/content/dam/missing'));

  await waitFor(() => expect(result.current.error).toBe('Cannot find the contributor at /content/dam/missing'));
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
