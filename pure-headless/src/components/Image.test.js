import { render, screen } from '@testing-library/react';
import Image from './Image';

beforeEach(() => {
  sessionStorage.clear();
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
});

test('serves the image of an asset from Publish', () => {
  render(<Image asset={{ _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/a.png' }} alt="Logo" />);

  expect(screen.getByAltText('Logo')).toHaveAttribute('src', 'https://publish-demo.example/adobe/dynamicmedia/deliver/dm-aid--1/a.png');
});

test.each([
  ['a missing asset', null],
  ['an asset AEM could not resolve to an image', {}],
])('shows the placeholder for %s', (name, asset) => {
  render(<Image asset={asset} alt="Logo" />);

  expect(screen.getByAltText('Not available')).toBeInTheDocument();
  expect(screen.queryByAltText('Logo')).toBeNull();
});
