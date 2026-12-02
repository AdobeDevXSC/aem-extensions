import { act, fireEvent, render, screen } from '@testing-library/react';
import Flyout from './Flyout';
import { recordResponse } from '../api/responseLog';

jest.mock('../api/queries', () => ({
  ScreenGQL: 'query Screen',
  NavigationGQL: 'query Navigation',
  ConfigurationGQL: 'query Configuration',
}));

test('shows the recorded responses first and the requests on the other tab', () => {
  act(() => recordResponse('screen', { screen: { title: 'Home' } }));

  render(<Flyout show onClose={() => {}} />);

  expect(screen.getByRole('tab', { name: 'Response' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText(/"title": "Home"/)).toBeInTheDocument();
  expect(screen.getByText('No response recorded yet.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: 'Request' }));

  expect(screen.getByText('query Screen')).toBeInTheDocument();
  expect(screen.getByText('query Configuration')).toBeInTheDocument();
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
  fireEvent.click(screen.getByRole('tab', { name: 'Request' }));

  fireEvent.click(screen.getAllByRole('button', { name: 'Copy' })[1]);

  expect(navigator.clipboard.writeText).toHaveBeenCalledWith('query Navigation');
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
});
