import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Article from './Article';
import { useArticle } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useArticle: jest.fn() }));
jest.mock('./Header', () => ({ content }) => <header data-testid="header">{content.teaser.title} | {content.teaser.preTitle}</header>);
jest.mock('./Footer', () => () => <div data-testid="footer" />);

const article = {
  _path: '/content/dam/wknd-shared/en/magazine/skitouring/skitouring',
  title: 'Ski Touring',
  featuredImage: { _path: '/content/dam/hero.jpg' },
  main: { json: [{ nodeType: 'paragraph', content: [{ nodeType: 'text', value: 'First paragraph.' }] }, { nodeType: 'paragraph', content: [{ nodeType: 'text', value: 'Second paragraph.' }] }] },
  authorFragment: { firstName: 'Sofia', lastName: 'Sjöberg', biography: { html: '<p>Writes about snow.</p>' }, profilePicture: null },
};

function renderArticle() {
  return render(
    <MemoryRouter initialEntries={['/article/content/dam/wknd-shared/en/magazine/skitouring/skitouring']}>
      <Routes><Route path="/article/*" element={<Article />} /></Routes>
    </MemoryRouter>
  );
}

test('asks for the article of the route and shows a loader meanwhile', () => {
  useArticle.mockReturnValue({});

  renderArticle();

  expect(useArticle).toHaveBeenCalledWith('/content/dam/wknd-shared/en/magazine/skitouring/skitouring');
  expect(screen.getByAltText('Loading...')).toBeInTheDocument();
});

test('shows the hero with the title and author, the text and the author', async () => {
  useArticle.mockReturnValue({ configuration: {}, article });

  renderArticle();

  expect(screen.getByTestId('header')).toHaveTextContent('Ski Touring | By Sofia Sjöberg');
  expect(screen.getByText('First paragraph.')).toBeInTheDocument();
  expect(screen.getByText('Second paragraph.')).toBeInTheDocument();
  expect(screen.getByText('Writes about snow.')).toBeInTheDocument();
  expect(await screen.findByTestId('footer')).toBeInTheDocument();
  expect(document.title).toBe('WKND: Ski Touring');
});

test('leaves out the author when the article has none', () => {
  useArticle.mockReturnValue({ configuration: {}, article: { ...article, authorFragment: null } });

  renderArticle();

  expect(screen.queryByText('Written by')).toBeNull();
  expect(screen.getByTestId('header')).toHaveTextContent('Ski Touring |');
});

test('serves the author portrait from its original asset path', () => {
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
  useArticle.mockReturnValue({
    configuration: {},
    article: {
      ...article,
      authorFragment: {
        ...article.authorFragment,
        profilePicture: { _path: '/content/dam/portrait.jpg', _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/portrait.webp' },
      },
    },
  });

  renderArticle();

  expect(screen.getByAltText('Sofia Sjöberg')).toHaveAttribute('src', 'https://publish-demo.example/content/dam/portrait.jpg');
});

test('shows the error of a failed request', () => {
  useArticle.mockReturnValue({ error: 'Cannot find the article at /x' });

  renderArticle();

  expect(screen.getByRole('alert')).toHaveTextContent('Cannot find the article at /x');
});
