import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from './Footer';
import { useNavigation } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useNavigation: jest.fn() }));

beforeEach(() => {
  sessionStorage.clear();
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
  useNavigation.mockReturnValue({ navigation: {} });
});

const config = {
  copyright: '© WKND Adventures. All rights reserved.',
  siteLogo: { _path: '/content/dam/wknd_logo_light.png' },
};

function renderFooter(configuration) {
  return render(<MemoryRouter><Footer config={configuration} /></MemoryRouter>);
}

test('shows the logo of the configuration from Publish, and the copyright', () => {
  renderFooter(config);

  expect(screen.getByAltText('WKND logo')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/wknd_logo_light.png');
  expect(screen.getByText('© WKND Adventures. All rights reserved.')).toBeInTheDocument();
});

test('links to the navigation screens, in the order of their position', () => {
  useNavigation.mockReturnValue({
    navigation: {
      pos10: { name: 'Last', path: '/content/dam/gql-demo-template/site/en/last/last' },
      pos2: { name: 'FAQ', path: '/content/dam/gql-demo-template/site/en/faq/faq' },
      pos1: { name: 'Magazine', path: '/content/dam/gql-demo-template/site/en/magazine/magazine' },
    },
  });

  renderFooter(config);

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Magazine', 'FAQ', 'Last']);
  expect(screen.getByRole('link', { name: 'Magazine' })).toHaveAttribute('href', '/site/en/magazine/magazine');
});

test('leaves out what the configuration and the screens do not have', () => {
  useNavigation.mockReturnValue({ navigation: null });

  renderFooter({ siteLogo: null, copyright: null });

  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByRole('list')).toBeNull();
  expect(screen.getByText('version 1.0')).toBeInTheDocument();
});

test('opens the editor on the page of the app, including its path and route', () => {
  window.history.pushState({}, '', '/pure-headless/index.html#/site/en/about-us/about-us');

  renderFooter(config);

  expect(screen.getByRole('link', { name: 'Open in Editor' })).toHaveAttribute(
    'href',
    `https://experience.adobe.com/#/aem/editor/canvas/${window.location.host}/pure-headless/index.html#/site/en/about-us/about-us`
  );
});
