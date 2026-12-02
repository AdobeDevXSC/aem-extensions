import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ImageList from './ImageList';
import { usePageRefs } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ usePageRefs: jest.fn() }));
jest.mock('../api/aemHeadlessClient', () => ({
  addAemHost: (url) => (url.startsWith('/') ? `https://publish.example${url}` : url),
  imageUrl: (image) => image?._publishUrl,
}));

const metadata = { stringMetadata: [{ name: 'title', value: 'Recent Articles' }] };

function renderList(content) {
  return render(<MemoryRouter><ImageList content={content} config={{}} /></MemoryRouter>);
}

test('lists adventures with their image, title and details', () => {
  usePageRefs.mockReturnValue({ pageRefs: [] });

  renderList({
    style: 'image-grid',
    _metadata: metadata,
    imageListItems: [{
      __typename: 'AdventureModel',
      _path: '/content/dam/gql-demo-template/site/en/adventures/bali',
      title: 'Bali Surf Camp',
      adventureType: 'Beginner',
      activity: 'Surfing',
      tripLength: '6 Days',
      primaryImage: { _publishUrl: 'https://publish.example/content/dam/bali.jpg' },
    }],
  });

  expect(screen.getByText('Recent Articles')).toBeInTheDocument();
  expect(screen.getByText('Bali Surf Camp')).toBeInTheDocument();
  expect(screen.getByText('Surfing')).toBeInTheDocument();
  expect(screen.getByAltText('Bali Surf Camp')).toHaveAttribute('src', 'https://publish.example/content/dam/bali.jpg');
  const card = screen.getByRole('link', { name: /Bali Surf Camp/ });
  expect(card).toContainElement(screen.getByAltText('Bali Surf Camp'));
  expect(card).toHaveAttribute('href', '/site/en/adventures/bali');
  expect(card).toHaveTextContent('Beginner');
  expect(card).toHaveTextContent('6 Days');
  expect(screen.getByRole('heading', { name: 'Bali Surf Camp' })).toBeInTheDocument();
});

test('omits missing grid metadata without rendering empty badges or list items', () => {
  usePageRefs.mockReturnValue({ pageRefs: [] });

  renderList({
    style: 'image-grid',
    _metadata: metadata,
    imageListItems: [{
      __typename: 'AdventureModel',
      _path: '/content/dam/adventure',
      name: 'An adventure',
      primaryImage: null,
    }],
  });

  expect(screen.getByRole('link', { name: /An adventure/ })).toBeInTheDocument();
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  expect(screen.getByAltText('Not available')).toBeInTheDocument();
});

test('builds the cards of experience fragments with images from Publish', () => {
  const pageRef = { __typename: 'PageRef', _path: '/content/experience-fragments/wknd/language-masters/en/featured/guide' };
  usePageRefs.mockReturnValue({
    pageRefs: [{
      url: 'unused',
      json: {
        title: { id: 'title', text: 'Guide to LA Skateparks' },
        title_1: { text: 'Writer' },
        image: { src: '/content/dam/guide.jpg', alt: 'A skatepark', srcset: '/content/dam/guide-300.jpg 300w, /content/dam/guide-600.jpg 600w' },
      },
    }],
  });

  renderList({ style: 'image-grid', _metadata: metadata, imageListItems: [pageRef] });

  expect(screen.getByText('Guide to LA Skateparks')).toBeInTheDocument();
  expect(screen.getByText('Writer')).toBeInTheDocument();
  const image = screen.getByAltText('A skatepark');
  expect(image).toHaveAttribute('src', 'https://publish.example/content/dam/guide-300.jpg');
  expect(image).toHaveAttribute('srcset', 'https://publish.example/content/dam/guide-300.jpg 300w,https://publish.example/content/dam/guide-600.jpg 600w');
});

test('shows the error of a failed page reference', () => {
  usePageRefs.mockReturnValue({ error: 'Request for /content/experience-fragments/x.model.json failed with status 403.' });

  renderList({ style: 'image-grid', _metadata: metadata, imageListItems: [{ __typename: 'PageRef', _path: '/x' }] });

  expect(screen.getByRole('alert')).toHaveTextContent('failed with status 403');
});

test('lists articles with their image, title and author, linked to the article page', () => {
  usePageRefs.mockReturnValue({ pageRefs: [] });

  renderList({
    style: 'slider-list',
    _metadata: metadata,
    imageListItems: [
      { __typename: 'ArticleModel', _path: '/content/dam/wknd-shared/en/magazine/skitouring/skitouring', title: 'Ski Touring', featuredImage: { _publishUrl: 'https://publish.example/ski.jpg' }, authorFragment: { firstName: 'Ian', lastName: 'Provo' } },
      {},
    ],
  });

  expect(screen.getByText('Ski Touring')).toBeInTheDocument();
  expect(screen.getByText('Ian Provo')).toBeInTheDocument();
  expect(screen.getByAltText('Ski Touring')).toHaveAttribute('src', 'https://publish.example/ski.jpg');
  expect(screen.getByRole('link', { name: /Ski Touring/ })).toHaveAttribute('href', '/article/content/dam/wknd-shared/en/magazine/skitouring/skitouring');
});

test('keeps the articles when an experience fragment of the same list fails', () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  usePageRefs.mockReturnValue({ error: 'Request for /x.model.json failed with status 400.' });

  renderList({
    style: 'slider-list',
    _metadata: metadata,
    imageListItems: [
      { __typename: 'PageRef', _path: '/content/experience-fragments/x' },
      { __typename: 'ArticleModel', _path: '/content/dam/a', title: 'Still here', featuredImage: null },
    ],
  });

  expect(screen.getByText('Still here')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  log.mockRestore();
});
