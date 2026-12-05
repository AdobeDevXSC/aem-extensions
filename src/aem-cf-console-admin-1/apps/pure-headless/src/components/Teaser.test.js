import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Teaser from './Teaser';

jest.mock('../api/aemHeadlessClient', () => ({ imageUrl: (image) => image?._publishUrl }));

function renderTeaser(content) {
  return render(<MemoryRouter><Teaser content={content} config={{}} /></MemoryRouter>);
}

test('marks the fields of a teaser fragment for the Universal Editor', () => {
  const { container } = renderTeaser({
    _path: '/content/dam/teasers/hero',
    style: 'hero',
    title: 'Title',
    preTitle: 'Pre',
    asset: { _publishUrl: 'https://publish.example/a.jpg' },
  });

  expect(container.querySelector('h1')).toHaveAttribute('data-aue-prop', 'title');
  expect(container.querySelector('h2')).toHaveAttribute('data-aue-prop', 'preTitle');
  expect(container.querySelector('img')).toHaveAttribute('data-aue-prop', 'asset');
});

test('maps the fields of a hero built from another fragment, and leaves derived fields uneditable', () => {
  const { container } = renderTeaser({
    _path: '/content/dam/adventures/bali',
    style: 'hero',
    title: 'Bali',
    preTitle: 'First sentence',
    asset: { _publishUrl: 'https://publish.example/a.jpg' },
    authorProps: { asset: 'primaryImage', preTitle: null },
  });

  expect(container.querySelector('h1')).toHaveAttribute('data-aue-prop', 'title');
  expect(container.querySelector('img')).toHaveAttribute('data-aue-prop', 'primaryImage');
  expect(container.querySelector('h2')).not.toHaveAttribute('data-aue-prop');
});
