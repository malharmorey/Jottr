import { screen, act, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import AlertToaster from '../Components/AlertToaster';
import Home from '../Components/Home';
import NotesList from '../Components/NotesList';
import { meQuery } from '../lib/login';
import { createQueryClient } from '../lib/queryClient';
import { flushPendingDelete } from '../stores/pendingDelete';
import { isRecord } from '../lib/guards';
import { FakeIntersectionObserver, FakeMediaQueryList } from './fakeBrowser';
import type { NotesPageReply } from '../api/wire';
import { renderWithProviders, login, userOf } from './renderWithProviders';
import { jsonReply, toReply, urlOf } from './mockFetch';

const note = (id: string, title: string) =>
	toReply({
		_id: id,
		title,
		description: `Body of ${title}`,
		tag: 'home',
		date: Date.now(),
	});

const searchWordOf = (options: RequestInit | undefined) => {
	if (typeof options?.body !== 'string') throw new Error('The request has no text body');
	const body: unknown = JSON.parse(options.body);
	if (!isRecord(body)) throw new Error('The request body is not an object');
	return body['q'];
};

const mockNotesAndSearch = () =>
	vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
		let body: NotesPageReply;
		if (urlOf(url).includes('/search')) {
			body =
				searchWordOf(options) === 'milk'
					? { success: true, notes: [note('s1', 'Milk plans')], nextCursor: null }
					: { success: true, notes: [], nextCursor: null };
		} else {
			body = { success: true, notes: [note('n1', 'Trip plan')], nextCursor: null };
		}
		return Promise.resolve(jsonReply(body));
	});

describe('note search flow', () => {
	it('searches once after a typing pause and shows the matches', async () => {
		const user = userEvent.setup();
		login('Alice');
		const fetchSpy = mockNotesAndSearch();
		renderWithProviders(<Home title='Home' />);

		await screen.findByText('Trip plan');
		await user.type(screen.getByRole('textbox', { name: 'Search notes' }), 'milk');

		expect(await screen.findByText('Milk plans')).toBeInTheDocument();
		expect(screen.queryByText('Trip plan')).not.toBeInTheDocument();

		const searchCalls = fetchSpy.mock.calls.filter((call) => urlOf(call[0]).includes('/search'));
		expect(searchCalls).toHaveLength(1);
		const [url, options] = searchCalls[0] ?? [];
		expect(options?.method).toBe('POST');
		expect(searchWordOf(options)).toBe('milk');
		// request logs keep the URL, so the search word must not be in it
		expect(urlOf(url)).not.toContain('milk');
	});

	it('clearing with the x restores the full list', async () => {
		const user = userEvent.setup();
		login('Alice');
		mockNotesAndSearch();
		renderWithProviders(<Home title='Home' />);

		await screen.findByText('Trip plan');
		await user.type(screen.getByRole('textbox', { name: 'Search notes' }), 'milk');
		await screen.findByText('Milk plans');

		await user.click(screen.getByLabelText('Clear search'));

		expect(await screen.findByText('Trip plan')).toBeInTheDocument();
		expect(screen.getByRole('textbox', { name: 'Search notes' })).toHaveValue('');
	});

	it('says so when nothing matches', async () => {
		const user = userEvent.setup();
		login('Alice');
		mockNotesAndSearch();
		renderWithProviders(<Home title='Home' />);

		await screen.findByText('Trip plan');
		await user.type(screen.getByRole('textbox', { name: 'Search notes' }), 'zzz');

		expect(await screen.findByText(/no notes match/i)).toBeInTheDocument();
	});

	// the undo filter hides the note only for a moment, so the search cache must drop it too
	it('a note deleted from the results stays gone after the delete commits', async () => {
		const user = userEvent.setup();
		login('Alice');

		let deleted = false;
		vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
			if (options?.method === 'DELETE') {
				deleted = true;
				return Promise.resolve(jsonReply({ success: true }));
			}
			const body = urlOf(url).includes('/search')
				? { success: true, notes: deleted ? [] : [note('s1', 'Milk plans')], nextCursor: null }
				: { success: true, notes: [note('n1', 'Trip plan')], nextCursor: null };
			return Promise.resolve(jsonReply(body));
		});

		renderWithProviders(<Home title='Home' />);

		await screen.findByText('Trip plan');
		await user.type(screen.getByRole('textbox', { name: 'Search notes' }), 'milk');
		await screen.findByText('Milk plans');

		await user.click(screen.getByRole('button', { name: /delete note/i }));
		await user.click(await screen.findByRole('button', { name: /^delete$/i }));

		expect(screen.queryByText('Milk plans')).not.toBeInTheDocument();
		await act(async () => flushPendingDelete());

		await waitFor(() => expect(screen.queryByText('Milk plans')).not.toBeInTheDocument());
	});
});

it('loads the next page of the search results', async () => {
	login('Alice');
	vi.spyOn(globalThis, 'fetch').mockImplementation((_url, options) => {
		const isSecond = typeof options?.body === 'string' && options.body.includes('"cursor":"s1"');
		const found = isSecond ? note('s2', 'Milk second') : note('s1', 'Milk first');
		const reply = { success: true, notes: [found], nextCursor: isSecond ? null : 's1' };
		return Promise.resolve(jsonReply(reply));
	});
	renderWithProviders(<NotesList searchQuery='milk' />);
	await screen.findByText('Milk first');
	act(() => FakeIntersectionObserver.all.forEach((observer) => observer.show()));
	expect(await screen.findByText('Milk second')).toBeInTheDocument();
});

it('tells the user when a search fails', async () => {
	login('Alice');
	const queryClient = createQueryClient();
	queryClient.setDefaultOptions({ queries: { retry: false } });
	queryClient.setQueryData(meQuery.queryKey, userOf('Alice'));
	vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
		Promise.resolve(
			urlOf(url).includes('/search')
				? jsonReply({ success: false, message: 'Too many searches' }, false)
				: jsonReply({ success: true, notes: [], nextCursor: null })
		)
	);
	render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter>
				<NotesList searchQuery='milk' />
				<AlertToaster />
			</MemoryRouter>
		</QueryClientProvider>
	);
	expect(await screen.findByText('Too many searches')).toBeInTheDocument();
	expect(screen.getByText('The search did not work. Please try again.')).toBeInTheDocument();
	expect(screen.queryByText(/no notes match/i)).not.toBeInTheDocument();
});

it('does not say that nothing matches while the connection is off', async () => {
	login('Alice');
	onlineManager.setOnline(false);
	try {
		renderWithProviders(<NotesList searchQuery='milk' />);
		expect(await screen.findByText(/search did not work/i)).toBeInTheDocument();
		expect(screen.queryByText(/no notes match/i)).not.toBeInTheDocument();
	} finally {
		onlineManager.setOnline(true);
	}
});

// jsdom's matchMedia polyfill reports matches:false, i.e. a mobile viewport
describe('search bar open/close mechanics', () => {
	const setup = async () => {
		const user = userEvent.setup();
		login('Alice');
		mockNotesAndSearch();
		renderWithProviders(<Home title='Home' />);
		await screen.findByText('Trip plan');
		return {
			user,
			icon: screen.getByRole('button', { name: 'Search notes' }),
			input: screen.getByRole('textbox', { name: 'Search notes' }),
			heading: screen.getByRole('heading', { name: 'Your Notes' }),
		};
	};

	it('magnifier tap expands the bar, collapses the heading and focuses the input', async () => {
		const { user, icon, input, heading } = await setup();

		await user.click(icon);

		expect(input).toHaveFocus();
		expect(input.className).toContain('w-36');
		expect(heading.className).toContain('max-w-0');
		expect(heading.className).toContain('opacity-0');
	});

	it('tapping the magnifier again never blurs the input (the snap-shut race)', async () => {
		const { user, icon, input } = await setup();
		const blurSpy = vi.fn<() => void>();
		input.addEventListener('blur', blurSpy);

		await user.click(icon);
		await user.click(icon);

		expect(blurSpy).not.toHaveBeenCalled();
		expect(input).toHaveFocus();
		expect(input.className).toContain('w-36');
	});

	it('an imprecise tap on the pill padding does not close the bar either', async () => {
		const { user, icon, input } = await setup();

		await user.click(icon);
		const pill = input.parentElement;
		if (!pill) throw new Error('The search input has no pill around it');
		await user.click(pill);

		expect(input).toHaveFocus();
		expect(input.className).toContain('w-36');
	});

	it('tapping outside with an empty box collapses the bar and restores the heading', async () => {
		const { user, icon, input, heading } = await setup();

		await user.click(icon);
		await user.click(screen.getByText('Trip plan'));

		expect(input.className).toContain('w-0');
		expect(heading.className).not.toContain('max-w-0');
		expect(heading.className).toContain('opacity-100');
	});

	it('tapping outside with text in the box keeps the bar open', async () => {
		const { user, icon, input } = await setup();

		await user.click(icon);
		await user.type(input, 'milk');
		await user.click(await screen.findByText('Milk plans'));

		expect(input.className).toContain('w-36');
	});

	it('clearing with the x puts the focus back in the box and keeps the bar open', async () => {
		const { user, icon, input } = await setup();

		await user.click(icon);
		await user.type(input, 'milk');
		await user.click(await screen.findByText('Milk plans'));
		expect(input).not.toHaveFocus();
		await user.click(screen.getByLabelText('Clear search'));

		expect(input).toHaveValue('');
		expect(input).toHaveFocus();
		expect(input.className).toContain('w-36');
	});

	it('on desktop the magnifier only focuses — the heading never collapses', async () => {
		vi.spyOn(window, 'matchMedia').mockReturnValue(
			new FakeMediaQueryList('(min-width: 768px)', true)
		);
		const { user, icon, input, heading } = await setup();

		await user.click(icon);

		expect(input).toHaveFocus();
		expect(heading.className).not.toContain('max-w-0');
		expect(heading.className).toContain('opacity-100');
	});
});
