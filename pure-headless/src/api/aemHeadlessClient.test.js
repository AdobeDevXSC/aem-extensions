import { addAemHost, imageUrl, pageRefUrl } from './aemHeadlessClient';

const sessionConfig = window.WkndSessionConfig;

beforeEach(() => {
  sessionStorage.clear();
  sessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
});

test('images are served from the Publish host of the Author connection', () => {
  expect(addAemHost('/content/dam/a.jpg')).toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(addAemHost('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
});

test('image references are resolved by path, dynamic URL, then Publish or Author URL', () => {
  expect(imageUrl({ _path: '/content/dam/a.jpg', _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(imageUrl({ _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.jpg', _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/adobe/dynamicmedia/deliver/dm-aid--1/a.jpg');
  expect(imageUrl({ _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/a.jpg');
  expect(imageUrl({ _publishUrl: 'https://publish-demo.example/content/dam/p.jpg', _authorUrl: 'https://author-demo.example/content/dam/a.jpg' }))
    .toBe('https://publish-demo.example/content/dam/p.jpg');
  expect(imageUrl(null)).toBeUndefined();
});

test('page references are read from their model.json', () => {
  expect(pageRefUrl({ _authorUrl: 'https://author-demo.example/content/experience-fragments/x/master.html' }))
    .toBe('https://author-demo.example/content/experience-fragments/x/master.model.json');
});
