import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from './Footer';

beforeEach(() => {
  sessionStorage.clear();
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
});

const footer = {
  __typename: 'FooterModel',
  copyright: '© WKND Adventures. All rights reserved.',
  image: { _path: '/content/dam/gql-demo-template/site/configuration/wknd_logo_light.png' },
  links: [
    { label: 'Magazine', url: '/site/en/magazine/magazine' },
    { label: 'Adobe', url: 'https://www.adobe.com' },
    { label: 'No URL', url: null },
  ],
};

function renderFooter(content) {
  return render(<MemoryRouter><Footer footer={content} /></MemoryRouter>);
}

test('shows the logo from Publish, the links and the copyright', () => {
  renderFooter(footer);

  expect(screen.getByAltText('WKND logo')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/gql-demo-template/site/configuration/wknd_logo_light.png');
  expect(screen.getByText('© WKND Adventures. All rights reserved.')).toBeInTheDocument();
});

test('routes links inside the app and opens other links in a new tab', () => {
  renderFooter(footer);

  expect(screen.getByRole('link', { name: 'Magazine' })).toHaveAttribute('href', '/site/en/magazine/magazine');
  const external = screen.getByRole('link', { name: 'Adobe' });
  expect(external).toHaveAttribute('href', 'https://www.adobe.com');
  expect(external).toHaveAttribute('target', '_blank');
  expect(screen.queryByText('No URL')).toBeNull();
});

test('leaves out what the fragment does not have', () => {
  renderFooter({ __typename: 'FooterModel', image: null, links: null, copyright: null });

  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByRole('list')).toBeNull();
  expect(screen.getByText('version 1.0')).toBeInTheDocument();
});
