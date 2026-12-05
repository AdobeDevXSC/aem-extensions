import { render, screen } from '@testing-library/react';
import Image from './Image';

beforeEach(() => {
  sessionStorage.clear();
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
});

test('serves the image of an asset from Publish', () => {
  render(<Image asset={{ _path: '/content/dam/logo.png', _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.webp' }} alt="Logo" />);

  const image = screen.getByAltText('Logo');
  expect(image).toHaveAttribute('src', 'https://publish-demo.example/content/dam/logo.png');
  expect(image).not.toHaveAttribute('srcset');
  expect(image).not.toHaveAttribute('sizes');
});

test.each([
  ['a missing asset', null],
  ['an asset AEM could not resolve to an image', {}],
])('shows the placeholder for %s', (name, asset) => {
  render(<Image asset={asset} alt="Logo" />);

  expect(screen.getByAltText('Not available')).toBeInTheDocument();
  expect(screen.queryByAltText('Logo')).toBeNull();
});
