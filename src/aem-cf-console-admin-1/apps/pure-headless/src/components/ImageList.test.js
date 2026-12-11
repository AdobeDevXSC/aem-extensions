import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ImageList from './ImageList';
import { usePageRefs } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ usePageRefs: jest.fn() }));
jest.mock('../api/aemHeadlessClient', () => ({
  addAemHost: (url) => (url.startsWith('/') ? `https://publish.example${url}` : url),
  imageUrl: (image) => image?._path ? `https://publish.example${image._path}` : image?._publishUrl,
}));

const metadata = { stringMetadata: [{ name: 'title', value: 'Recent Articles' }] };

function renderList(content) {
  return render(<MemoryRouter><ImageList content={content} config={{}} /></MemoryRouter>);
}

test.each([null, undefined, []])('renders a newly created grid with unpopulated items: %s', (imageListItems) => {
  usePageRefs.mockReturnValue({ pageRefs: [] });

  const { container } = renderList({
    _path: '/content/dam/gql-demo-template/site/en/global/image-list',
    style: 'image-grid',
    _metadata: metadata,
    imageListItems,
  });

  expect(screen.getByText('Recent Articles')).toBeInTheDocument();
  expect(container.querySelector('.image-grid .list')).toBeEmptyDOMElement();
  const editable = container.querySelector('.list-container');
  expect(editable).toHaveAttribute('data-aue-resource', 'urn:aemconnection:/content/dam/gql-demo-template/site/en/global/image-list/jcr:content/data/master');
  expect(editable).toHaveAttribute('data-aue-type', 'container');
  expect(editable).toHaveAttribute('data-aue-prop', 'imageListItems');
  expect(editable).toHaveAttribute('data-aue-filter', 'image-list');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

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
  expect(image).toHaveAttribute('src', 'https://publish.example/content/dam/guide.jpg');
  expect(image).not.toHaveAttribute('srcset');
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

test('renders deduplicated author cards with original portraits and authored biographies', () => {
  usePageRefs.mockReturnValue({ pageRefs: [] });
  const author = {
    __typename: 'AuthorModel',
    _path: '/content/dam/authors/guide',
    firstName: 'Alex',
    lastName: 'River',
    profilePicture: { _path: '/content/dam/portrait.jpg' },
    biography: { html: '<p>A guide who loves <a href="/trails">trails</a>.</p>' },
  };

  const { container } = renderList({
    style: 'image-grid',
    _metadata: metadata,
    imageListItems: [author, author, {}],
  });

  expect(screen.getAllByRole('heading', { name: 'Alex River' })).toHaveLength(1);
  expect(screen.getByAltText('Alex River')).toHaveAttribute('src', 'https://publish.example/content/dam/portrait.jpg');
  const profileLink = screen.getByRole('link', { name: 'Alex River' });
  expect(profileLink).toHaveAttribute('href', '/contributor/content/dam/authors/guide');
  expect(profileLink).toContainElement(screen.getByAltText('Alex River'));
  expect(screen.getByRole('link', { name: 'trails' })).toHaveAttribute('href', '/trails');
  expect(profileLink).not.toContainElement(screen.getByRole('link', { name: 'trails' }));
  expect(container.querySelector('.author-grid')).toBeInTheDocument();
  expect(container.querySelector('.author-card')).toHaveAttribute('data-aue-resource', 'urn:aemconnection:/content/dam/authors/guide/jcr:content/data/master');
});

test('keeps authors in a mixed slider when a page reference fails and optional author fields are missing', () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  usePageRefs.mockReturnValue({ error: 'Request for /x.model.json failed with status 403.' });

  const { container } = renderList({
    style: 'slider-list',
    _metadata: metadata,
    imageListItems: [
      { __typename: 'PageRef', _path: '/content/experience-fragments/x' },
      { __typename: 'AuthorModel', _path: '/content/dam/authors/guide', lastName: 'River', biography: { html: '<p>Grid biography</p>' } },
      { __typename: 'AuthorModel', _path: '/content/dam/authors/another', firstName: 'Sam' },
      { __typename: 'ArticleModel', _path: '/content/dam/article', title: 'An article' },
    ],
  });

  expect(screen.getByRole('heading', { name: 'River' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'River' })).toHaveAttribute('href', '/contributor/content/dam/authors/guide');
  expect(screen.getByRole('heading', { name: 'Sam' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /An article/ })).toBeInTheDocument();
  expect(screen.queryByText('Grid biography')).not.toBeInTheDocument();
  expect(screen.getAllByAltText('Not available')).toHaveLength(3);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(container.querySelector('.author-grid')).not.toBeInTheDocument();
  expect(log).toHaveBeenCalledWith('Request for /x.model.json failed with status 403.');
  log.mockRestore();
});

test('marks adventure and article card fields with the properties of their fragments', () => {
  usePageRefs.mockReturnValue({ pageRefs: [] });

  const { container } = renderList({
    style: 'image-grid',
    _metadata: metadata,
    imageListItems: [
      { __typename: 'AdventureModel', _path: '/content/dam/a', title: 'Bali', activity: 'Surfing', adventureType: 'Beginner', tripLength: '6 Days', primaryImage: { _publishUrl: 'https://publish.example/a.jpg' } },
      { __typename: 'ArticleModel', _path: '/content/dam/b', title: 'Ski', featuredImage: { _publishUrl: 'https://publish.example/b.jpg' } },
    ],
  });

  const props = (selector) => [...container.querySelectorAll(selector)].map((element) => element.getAttribute('data-aue-prop'));
  expect(props('.adventure-card [data-aue-prop]')).toEqual(['primaryImage', 'activity', 'title', 'adventureType', 'tripLength']);
  expect(props('.article-card [data-aue-prop]')).toEqual(['featuredImage', 'title']);
  expect(container.querySelector('[itemprop], [itemscope]')).toBeNull();
});
