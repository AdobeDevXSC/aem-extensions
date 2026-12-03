import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ScreenDetails from './ScreenDetails';
import { useAdventure } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useAdventure: jest.fn() }));
jest.mock('./Header', () => ({ content }) => (
  <header>
    <h1>{content.teaser.title}</h1>
    <p>{content.teaser.preTitle}</p>
  </header>
));
jest.mock('./Footer', () => () => null);

test('uses original Publish images for tab backgrounds without rendition configuration', () => {
  window.WkndSessionConfig.save({ aemHost: 'https://author-demo.example', graphqlEndpoint: 'wknd-shared', authToken: 'token' }, '/');
  useAdventure.mockReturnValue({
    configuration: {
      overview: { _path: '/content/dam/overview.jpg', _dynamicUrl: '/adobe/dynamicmedia/deliver/dm-aid--1/overview.webp' },
      itinerary: { _authorUrl: 'https://author-demo.example/content/dam/itinerary.jpg' },
    },
    adventure: {
      title: 'Bali Surf Camp',
      description: { html: '<p>Surfing in Bali.</p>', plaintext: 'Surfing in Bali.' },
      itinerary: { html: '<p>Explore the coast.</p>' },
      gearList: { html: '<p>Bring a board.</p>' },
    },
  });

  render(<MemoryRouter><ScreenDetails /></MemoryRouter>);

  expect(screen.getByRole('region', { name: 'Overview' }).querySelector('.adventure-section-image')).toHaveStyle({
    backgroundImage: 'url("https://publish-demo.example/content/dam/overview.jpg")',
  });
  expect(screen.getByRole('region', { name: 'Itinerary' }).querySelector('.adventure-section-image')).toHaveStyle({
    backgroundImage: 'url("https://publish-demo.example/content/dam/itinerary.jpg")',
  });
  expect(screen.getByRole('region', { name: 'What to Bring' }).querySelector('.adventure-section-image')).toBeNull();
});

test('renders another adventure with its facts, authored links, and gear list', () => {
  useAdventure.mockReturnValue({
    configuration: {},
    adventure: {
      title: 'Mountain Escape',
      activity: 'Hiking',
      adventureType: 'Day Trip',
      tripLength: '1 Day',
      groupSize: 8,
      difficulty: 'Moderate',
      price: 0,
      description: { plaintext: 'Head for the hills', html: '<p>Explore <a href="/trail-guide">the trail guide</a>.</p>' },
      gearList: { html: '<ul><li>Walking boots</li></ul>' },
    },
  });

  render(<MemoryRouter><ScreenDetails /></MemoryRouter>);

  expect(screen.getByRole('heading', { level: 1, name: 'Mountain Escape' })).toBeInTheDocument();
  expect(screen.getByText('Head for the hills')).toBeInTheDocument();
  const facts = screen.getByRole('region', { name: 'Trip details' });
  expect(facts).toHaveTextContent('Hiking');
  expect(facts).toHaveTextContent('Moderate');
  expect(screen.getByText('Price').nextElementSibling).toHaveTextContent('0');
  expect(screen.getByRole('link', { name: 'the trail guide' })).toHaveAttribute('href', '/trail-guide');
  expect(screen.getByRole('listitem')).toHaveTextContent('Walking boots');
  expect(screen.queryByRole('region', { name: 'Itinerary' })).not.toBeInTheDocument();
});

test('omits absent facts and content sections rather than showing empty panels', () => {
  useAdventure.mockReturnValue({ configuration: {}, adventure: { title: 'An adventure', activity: 'Cycling' } });

  render(<MemoryRouter><ScreenDetails /></MemoryRouter>);

  expect(screen.getByRole('region', { name: 'Trip details' })).toHaveTextContent('Cycling');
  expect(screen.getAllByRole('term')).toHaveLength(1);
  expect(screen.queryByRole('heading', { name: 'Overview' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Itinerary' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'What to Bring' })).not.toBeInTheDocument();
});

test('marks the adventure fragment and its fields for the Universal Editor', () => {
  useAdventure.mockReturnValue({
    configuration: {},
    adventure: {
      _path: '/content/dam/wknd-shared/en/adventures/bali/bali',
      title: 'Bali Surf Camp',
      activity: 'Surfing',
      price: 0,
      groupSize: null,
      description: { html: '<p>Surfing in Bali.</p>', plaintext: 'Surfing in Bali.' },
      gearList: { html: '<p>Bring a board.</p>' },
    },
  });

  const { container } = render(<MemoryRouter><ScreenDetails /></MemoryRouter>);

  expect(container.querySelector('main')).toHaveAttribute('data-aue-resource', 'urn:aemconnection:/content/dam/wknd-shared/en/adventures/bali/bali/jcr:content/data/master');
  expect(screen.getByText('Surfing')).toHaveAttribute('data-aue-prop', 'activity');
  expect(screen.getByText('0')).toHaveAttribute('data-aue-prop', 'price');
  expect(container.querySelector('[data-aue-prop="groupSize"]')).toBeNull();
  expect(screen.getByText('Surfing in Bali.').parentElement).toHaveAttribute('data-aue-prop', 'description');
  expect(screen.getByText('Bring a board.').parentElement).toHaveAttribute('data-aue-prop', 'gearList');
});
