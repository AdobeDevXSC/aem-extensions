import { findOverlap, linkManager } from './path';

beforeEach(() => localStorage.clear());

test('findOverlap returns the start of the path found in the adventures home', () => {
  const home = '/content/dam/gql-demo-template/site/en/adventures';
  expect(findOverlap(home, 'adventures/bali')).toBe('adventures');
  expect(findOverlap(home, 'xyz')).toBe('');
});

describe('linkManager', () => {
  const config = { adventuresHome: '/content/dam/gql-demo-template/site/en/adventures' };

  test('routes screens relative to the project', () => {
    expect(linkManager('/content/dam/gql-demo-template/site/en/magazine/magazine', config))
      .toBe('/site/en/magazine/magazine');
  });

  test('routes adventures through the project route', () => {
    expect(linkManager('/content/dam/gql-demo-template/site/en/adventures/bali/bali-surf-camp', config))
      .toBe('/gql-demo-template/site/en/adventures/bali/bali-surf-camp');
  });

  test('routes experience fragments to the English site', () => {
    expect(linkManager('/content/experience-fragments/wknd/language-masters/en/featured/guide', config))
      .toBe('/site/en/en/featured/guide');
  });

  test('uses the configured project', () => {
    localStorage.setItem('project', 'my-site');
    expect(linkManager('/content/dam/my-site/site/en/faq/faq', config)).toBe('/site/en/faq/faq');
  });

  test('ignores empty paths', () => {
    expect(linkManager('', config)).toBe('');
  });
});
