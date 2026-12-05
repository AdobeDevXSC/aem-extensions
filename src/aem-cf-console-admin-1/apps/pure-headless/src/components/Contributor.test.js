import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Contributor from './Contributor';
import { useAuthor, useAuthorArticles } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useAuthor: jest.fn(), useAuthorArticles: jest.fn() }));
jest.mock('./Header', () => () => <header data-testid="header" />);
jest.mock('./Footer', () => () => <footer data-testid="footer" />);

const author = {
  _path: '/content/dam/authors/guide',
  firstName: 'Alex',
  lastName: 'River',
  profilePicture: { _path: '/content/dam/portrait.jpg' },
  biography: { html: '<p>Exploring <a href="/trails">trails</a>.</p>' },
};

function renderContributor(state, articles = []) {
  useAuthorArticles.mockReturnValue({ articles });
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/contributor/content/dam/authors/guide', state }]}>
      <Routes><Route path="/contributor/*" element={<Contributor />} /></Routes>
    </MemoryRouter>
  );
}

test('loads a contributor from the route without needing card navigation state', () => {
  useAuthor.mockReturnValue({});

  renderContributor();

  expect(useAuthor).toHaveBeenCalledWith('/content/dam/authors/guide');
  expect(screen.getByAltText('Loading...')).toBeInTheDocument();
});

test('renders original portraits, authored biography links, the title and a return link', async () => {
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
  useAuthor.mockReturnValue({ configuration: {}, author });

  renderContributor({ from: '/site/en/a-team-page' });

  expect(screen.getByRole('heading', { name: 'Alex River' })).toBeInTheDocument();
  expect(screen.getByAltText('Alex River')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/portrait.jpg');
  expect(screen.getByRole('link', { name: 'trails' })).toHaveAttribute('href', '/trails');
  expect(screen.getByRole('link', { name: /Back to WKND/ })).toHaveAttribute('href', '/site/en/a-team-page');
  expect(document.title).toBe('WKND: Alex River');
  expect(await screen.findByTestId('footer')).toBeInTheDocument();
});

test('supports partial names, missing optional content and direct-visit return navigation', () => {
  useAuthor.mockReturnValue({ configuration: {}, author: { _path: author._path, lastName: 'River' } });

  const { container } = renderContributor();

  expect(screen.getByRole('heading', { name: 'River' })).toBeInTheDocument();
  expect(screen.getByAltText('Not available')).toBeInTheDocument();
  expect(container.querySelector('.contributor-biography')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Back to WKND/ })).toHaveAttribute('href', '/');
});

test('surfaces query failures instead of showing an empty profile', () => {
  useAuthor.mockReturnValue({ error: 'Cannot find the contributor at /content/dam/missing' });

  renderContributor();

  expect(screen.getByRole('alert')).toHaveTextContent('Cannot find the contributor');
  expect(screen.queryByTestId('header')).not.toBeInTheDocument();
});

test('shows the articles of the contributor as cards with their featured image', () => {
  useAuthor.mockReturnValue({ configuration: {}, author });

  renderContributor(undefined, [{ _path: '/content/dam/wknd-shared/en/magazine/surf/surf', title: 'Surf Spots', featuredImage: { _path: '/content/dam/surf.jpg' } }]);

  expect(useAuthorArticles).toHaveBeenCalledWith(author);
  expect(screen.getByRole('heading', { name: 'Authored Articles' })).toBeInTheDocument();
  const card = screen.getByRole('link', { name: /Surf Spots/ });
  expect(card).toHaveAttribute('href', '/article/content/dam/wknd-shared/en/magazine/surf/surf');
  expect(card).toContainElement(screen.getByAltText('Surf Spots'));
  expect(screen.getByAltText('Surf Spots')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/surf.jpg');
});

test('hides the articles section when the contributor has no articles', () => {
  useAuthor.mockReturnValue({ configuration: {}, author });

  renderContributor();

  expect(screen.queryByRole('heading', { name: 'Authored Articles' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Alex River' })).toBeInTheDocument();
});
