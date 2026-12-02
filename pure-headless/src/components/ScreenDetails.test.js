import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ScreenDetails from './ScreenDetails';
import { useAdventure } from '../api/usePersistedQueries';

jest.mock('../api/usePersistedQueries', () => ({ useAdventure: jest.fn() }));
jest.mock('./Header', () => () => <header />);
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

  expect(screen.getByText('Overview').parentElement.parentElement).toHaveStyle({
    backgroundImage: 'url("https://publish-demo.example/content/dam/overview.jpg")',
  });
  expect(screen.getByText('Itinerary').parentElement.parentElement).toHaveStyle({
    backgroundImage: 'url("https://publish-demo.example/content/dam/itinerary.jpg")',
  });
  expect(screen.getByText('What to Bring').parentElement.parentElement.style.backgroundImage).toBe('');
});
