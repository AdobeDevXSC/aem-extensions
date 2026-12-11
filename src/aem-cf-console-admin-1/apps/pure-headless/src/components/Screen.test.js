import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Screen from './Screen';
import { useScreen } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useScreen: jest.fn() }));
jest.mock('./Header', () => ({ content }) => <header data-testid="header">{content.name}</header>);
jest.mock('./Footer', () => () => <footer data-testid="footer-content" />);
jest.mock('./ModelManager', () => ({ content }) => <section>{content.title}</section>);

const configuration = {
  copyright: '© WKND',
  homePage: { _path: '/content/dam/gql-demo-template/site/en/home/home' },
};
const body = {
  header: { name: 'Header' },
  block: [{ __typename: 'TeaserModel', title: 'Featured' }, null, { __typename: 'ImageListModel', title: 'List' }],
};

function renderScreen(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/*" element={<Screen />} /></Routes>
    </MemoryRouter>
  );
}

beforeEach(() => jest.clearAllMocks());

test('requests the home page when no path is routed and shows a loader meanwhile', () => {
  useScreen.mockReturnValue({});

  renderScreen('/');

  expect(useScreen).toHaveBeenCalledWith('');
  expect(screen.getByAltText('Loading...')).toBeInTheDocument();
});

test('maps a route to the screen of the project', () => {
  useScreen.mockReturnValue({});

  renderScreen('/site/en/magazine/magazine');

  expect(useScreen).toHaveBeenCalledWith('/content/dam/gql-demo-template/site/en/magazine/magazine');
});

test('renders the header and the blocks of the screen, and sets the title', async () => {
  useScreen.mockReturnValue({ configuration, screen: body, title: 'Home' });

  renderScreen('/');

  expect(screen.getByTestId('header')).toHaveTextContent('Header');
  expect(await screen.findByText('Featured')).toBeInTheDocument();
  expect(await screen.findByText('List')).toBeInTheDocument();
  expect(document.title).toBe('WKND: Home');
});

test('renders the error of a failed request', () => {
  useScreen.mockReturnValue({ error: 'Error with gql-demo-screen request' });

  renderScreen('/');

  expect(screen.getByRole('alert')).toHaveTextContent('Error with gql-demo-screen request');
  expect(screen.getByText('Configure Settings')).toHaveAttribute('href', '../?settings');
});

test.each([
  ['/', body, configuration.homePage._path],
  ['/site/en/magazine/magazine', body, '/content/dam/gql-demo-template/site/en/magazine/magazine'],
  ['/', { ...body, _path: '/content/dam/returned-screen' }, '/content/dam/returned-screen'],
])('targets the resolved screen fragment for authoring at %s', (url, content, expectedPath) => {
  useScreen.mockReturnValue({ configuration, screen: content });

  const { container } = renderScreen(url);
  const editable = container.querySelector('[data-aue-type="container"]');

  expect(editable).toHaveAttribute('data-aue-resource', `urn:aemconnection:${expectedPath}/jcr:content/data/master`);
  expect(editable).toHaveAttribute('data-aue-prop', 'block');
  expect(editable).toHaveAttribute('data-aue-filter', 'screen');
});
