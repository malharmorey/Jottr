import { screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import type { NotesPageReply } from '../api/wire';
import NotesList from '../Components/NotesList';
import { useDeleteNote } from '../hooks/useDeleteNote';
import { useEditNote } from '../hooks/useEditNote';
import { FakeIntersectionObserver } from './fakeBrowser';
import { renderWithProviders, login } from './renderWithProviders';
import { jsonReply, mockFetch, toReply, urlOf } from './mockFetch';

const note = (id: string, title: string) =>
	toReply({
		_id: id,
		title,
		description: `Body of ${title}`,
		tag: 'home',
		date: Date.now(),
	});

const scrollSentinelIntoView = () =>
	act(() => FakeIntersectionObserver.all.forEach((observer) => observer.show()));

const pagedFetch = (pagesByCursor: Record<string, NotesPageReply>) =>
	vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
		const cursor = new URL(urlOf(url), 'http://test').searchParams.get('cursor') || 'first';
		const page = pagesByCursor[cursor];
		if (!page) throw new Error(`There is no page for ${cursor}`);
		return Promise.resolve(jsonReply(page));
	});

describe('infinite notes list', () => {
	it('loads the next page on scroll, and shows the end text only after the last page', async () => {
		login('Alice');
		const fetchSpy = pagedFetch({
			first: { success: true, notes: [note('n1', 'Page one note')], nextCursor: 'n1' },
			n1: { success: true, notes: [note('n2', 'Page two note')], nextCursor: null },
		});
		renderWithProviders(<NotesList />);

		expect(await screen.findByText('Page one note')).toBeInTheDocument();
		expect(screen.queryByText('Page two note')).not.toBeInTheDocument();
		expect(screen.queryByText(/no more notes down here/i)).not.toBeInTheDocument();

		scrollSentinelIntoView();

		expect(await screen.findByText('Page two note')).toBeInTheDocument();
		expect(screen.getByText(/no more notes down here/i)).toBeInTheDocument();
		expect(urlOf(fetchSpy.mock.calls[1]?.[0])).toContain('cursor=n1');
	});

	it('commits a pending delete as soon as an edit starts', async () => {
		const user = userEvent.setup();
		login('Alice');
		const fetchSpy = mockFetch({ success: true });

		const old = { title: 'Old', description: 'Old body', tag: '' };
		function Harness() {
			const { requestDelete } = useDeleteNote();
			const { mutate: editNote } = useEditNote();
			return (
				<>
					<button onClick={() => requestDelete('n1')}>del</button>
					<button
						onClick={() =>
							editNote({ original: { id: 'n2', ...old }, draft: { ...old, title: 'New' } })
						}
					>
						edit
					</button>
				</>
			);
		}
		renderWithProviders(<Harness />);

		await user.click(screen.getByText('del'));
		expect(fetchSpy).not.toHaveBeenCalled();

		await user.click(screen.getByText('edit'));

		await waitFor(() => {
			const urls = fetchSpy.mock.calls.map((call) => urlOf(call[0]));
			expect(urls.some((url) => url.includes('/deletenote/n1'))).toBe(true);
			expect(urls.some((url) => url.includes('/updatenote/n2'))).toBe(true);
		});
	});
});
