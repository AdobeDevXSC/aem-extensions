import { act, fireEvent, render, screen, within } from '@testing-library/react';
import Flyout from './Flyout';
import { recordResponse } from '../api/responseLog';

jest.mock('../api/queries', () => ({
  ScreenGQL: 'query Screen',
  NavigationGQL: 'query Navigation',
  ConfigurationGQL: 'query Configuration',
  AuthorGQL: 'query Author',
  ArticlesByAuthorGQL: 'query Articles',
}));

test('shows each query next to its response', () => {
  act(() => recordResponse('screen', { screen: { title: 'Home' } }));

  render(<Flyout show onClose={() => {}} />);

  const section = screen.getByRole('heading', { name: 'Screen' }).closest('section');
  expect(within(section).getByText('Request')).toBeInTheDocument();
  expect(within(section).getByText('query Screen')).toBeInTheDocument();
  expect(within(section).getByText('Response')).toBeInTheDocument();
  expect(within(section).getByText(/"title": "Home"/)).toBeInTheDocument();
  expect(screen.getByText('query Configuration')).toBeInTheDocument();
});

test('says when a response has not been recorded yet', () => {
  render(<Flyout show onClose={() => {}} />);

  const section = screen.getByRole('heading', { name: 'Navigation' }).closest('section');
  expect(within(section).getByText('No response recorded yet.')).toBeInTheDocument();
});

test('closes from the close button, the backdrop and the Escape key', () => {
  const onClose = jest.fn();
  const { container } = render(<Flyout show onClose={onClose} />);

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(container.querySelector('.fly-out-backdrop'));
  fireEvent.keyDown(document, { key: 'Escape' });

  expect(onClose).toHaveBeenCalledTimes(3);
});

test('is hidden and ignores Escape while closed', () => {
  const onClose = jest.fn();
  const { container } = render(<Flyout show={false} onClose={onClose} />);

  fireEvent.keyDown(document, { key: 'Escape' });

  expect(onClose).not.toHaveBeenCalled();
  expect(container.querySelector('.fly-out-backdrop')).toBeNull();
  expect(container.querySelector('#flyout')).toHaveAttribute('data-expanded', 'false');
});

test('copies a block of code', async () => {
  Object.assign(navigator, { clipboard: { writeText: jest.fn().mockResolvedValue() } });
  render(<Flyout show onClose={() => {}} />);

  fireEvent.click(screen.getAllByRole('button', { name: 'Copy' })[2]);

  expect(navigator.clipboard.writeText).toHaveBeenCalledWith('query Navigation');
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
});

test('shows the contributor query and response after a profile loads', () => {
  act(() => recordResponse('author', { authorByPath: { item: { firstName: 'Alex' } } }));

  render(<Flyout show onClose={() => {}} />);

  const section = screen.getByRole('heading', { name: 'Contributor' }).closest('section');
  expect(within(section).getByText('query Author')).toBeInTheDocument();
  expect(within(section).getByText(/"firstName": "Alex"/)).toBeInTheDocument();
});
