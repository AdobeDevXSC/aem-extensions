import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from './Footer';
import { useFooterLinks } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useFooterLinks: jest.fn() }));

beforeEach(() => {
  sessionStorage.clear();
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
  useFooterLinks.mockReturnValue({ links: [] });
});

const footer = {
  __typename: 'FooterModel',
  copyright: '© WKND Adventures. All rights reserved.',
  image: { _path: '/content/dam/gql-demo-template/site/configuration/wknd_logo_light.png' },
};

function renderFooter(content) {
  return render(<MemoryRouter><Footer footer={content} config={{}} /></MemoryRouter>);
}

test('shows the logo from Publish and the copyright', () => {
  renderFooter(footer);

  expect(screen.getByAltText('WKND logo')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/gql-demo-template/site/configuration/wknd_logo_light.png');
  expect(screen.getByText('© WKND Adventures. All rights reserved.')).toBeInTheDocument();
});

test('links to the screens that have a position in the footer', () => {
  useFooterLinks.mockReturnValue({
    links: [
      { name: 'Magazine', path: '/content/dam/gql-demo-template/site/en/magazine/magazine' },
      { name: 'FAQ', path: '/content/dam/gql-demo-template/site/en/faq/faq' },
    ],
  });

  renderFooter(footer);

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Magazine', 'FAQ']);
  expect(screen.getByRole('link', { name: 'Magazine' })).toHaveAttribute('href', '/site/en/magazine/magazine');
});

test('leaves out what the fragment and the screens do not have', () => {
  useFooterLinks.mockReturnValue({ links: null });

  renderFooter({ __typename: 'FooterModel', image: null, copyright: null });

  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByRole('list')).toBeNull();
  expect(screen.getByText('version 1.0')).toBeInTheDocument();
});
