import { act, screen } from '@testing-library/react';
import NotesList from '../Components/NotesList';
import { renderWithProviders, login } from './renderWithProviders';
import { mockFetch, toReply } from './mockFetch';

const START = new Date('2026-01-01T12:00:00Z').getTime();
const MINUTE = 60_000;

const showNote = async () => {
	vi.useFakeTimers({ now: START, shouldAdvanceTime: true });
	login('Alice');
	mockFetch({
		success: true,
		notes: [
			toReply({ _id: 'n1', title: 'Milk', description: 'And eggs', tag: 'home', date: START }),
		],
		nextCursor: null,
	});
	renderWithProviders(<NotesList />);
	expect(await screen.findByText('Updated a few seconds ago')).toBeInTheDocument();
};

describe('the time label on a note', () => {
	afterEach(() => vi.useRealTimers());

	it('moves on while the page stays open', async () => {
		await showNote();
		await act(() => vi.advanceTimersByTimeAsync(3 * MINUTE));
		expect(screen.getByText('Updated 3 minutes ago')).toBeInTheDocument();
	});

	it.each([
		['the window gets focus', () => window.dispatchEvent(new Event('focus'))],
		['the tab becomes visible', () => document.dispatchEvent(new Event('visibilitychange'))],
	])('catches up when %s', async (_case, wake) => {
		await showNote();
		// a sleeping tab runs no timers, so only the clock moves
		vi.setSystemTime(START + 5 * MINUTE);
		act(() => {
			wake();
		});
		expect(screen.getByText('Updated 5 minutes ago')).toBeInTheDocument();
	});
});
