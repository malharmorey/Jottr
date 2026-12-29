import { screen } from '@testing-library/react';
import NotesList from '../Components/NotesList';
import { renderWithProviders, login } from './renderWithProviders';
import { mockFetch, toReply } from './mockFetch';

const oldNote = {
	_id: 'n1',
	title: 'Remember the milk',
	description: 'And the eggs',
	tag: null,
	date: Date.now() - 2 * 24 * 60 * 60 * 1000,
};

describe('NotesList', () => {
	it('renders nothing when the user is logged out', () => {
		const { container } = renderWithProviders(<NotesList />);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows an old note without a tag, with its own time', async () => {
		login('Alice');
		mockFetch({ success: true, notes: [toReply(oldNote)], nextCursor: null });
		renderWithProviders(<NotesList />);
		expect(await screen.findByText('Remember the milk')).toBeInTheDocument();
		expect(screen.getByText('Updated 2 days ago')).toBeInTheDocument();
	});

	it('shows the empty-state card when there are no notes', async () => {
		login('Alice');
		mockFetch({ success: true, notes: [], nextCursor: null });
		renderWithProviders(<NotesList />);
		expect(await screen.findByText(/nothing in here/i)).toBeInTheDocument();
	});
});
