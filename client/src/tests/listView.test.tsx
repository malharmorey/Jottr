import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import AlertToaster from '../Components/AlertToaster';
import Home from '../Components/Home';
import type { NotesPageReply } from '../api/wire';
import { addedAt, isEdited } from '../lib/noteDates';
import { login, renderWithProviders } from './renderWithProviders';
import { jsonReply, toReply, urlOf } from './mockFetch';

const day = (text: string) => new Date(`${text}T12:00:00`).getTime();
// The id of a note holds the time of adding
const idOf = (added: string) => Math.floor(day(added) / 1000).toString(16) + 'a'.repeat(16);
const note = (title: string, added: string, edited = added) =>
	toReply({ _id: idOf(added), title, description: 'Some text', tag: '', date: day(edited) });

const books = note('Book list', '2025-08-19', '2026-11-21');
const gym = note('Gym days', '2026-11-02');
const trip = note('Trip plan', '2026-10-04', '2026-12-29');

const LISTS: Record<string, NotesPageReply['notes']> = {
	edited: [trip, books, gym],
	added: [gym, trip, books],
};

const open = () => {
	login('Alice');
	const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
		const { searchParams } = new URL(urlOf(url), 'http://test');
		const body = typeof init?.body === 'string' ? init.body : '';
		const sort = searchParams.get('sort') ?? (body.includes('"added"') ? 'added' : 'edited');
		return jsonReply({ success: true, notes: LISTS[sort] ?? [], nextCursor: null });
	});
	renderWithProviders(
		<>
			<AlertToaster />
			<Home title='Home' />
		</>
	);
	return { user: userEvent.setup(), fetchSpy };
};

const rows = () =>
	screen
		.getAllByRole('heading')
		.filter((heading) => ['H3', 'H4'].includes(heading.tagName))
		.map((heading) => heading.textContent);

const choose = async (user: UserEvent, name: string) => {
	await user.click(screen.getByRole('button', { name: 'Sort notes' }));
	await user.click(await screen.findByRole('menuitemradio', { name }));
	await user.keyboard('{Escape}');
	await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
};

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'], now: day('2026-12-30') });
});

describe('sort and group', () => {
	it('starts with the last edited note on top, in months', async () => {
		open();
		await screen.findByText('Trip plan');
		expect(rows()).toEqual([
			'December 2026',
			'Trip plan',
			'November 2026',
			'Book list',
			'Gym days',
		]);
	});

	it('sorts by the day of adding, and the months follow', async () => {
		const { user } = open();
		await screen.findByText('Trip plan');
		await choose(user, 'Date added');
		await waitFor(() =>
			expect(rows()).toEqual([
				'November 2026',
				'Gym days',
				'October 2026',
				'Trip plan',
				'August 2025',
				'Book list',
			])
		);
	});

	it.each([
		['Year', ['2026', 'Trip plan', 'Book list', 'Gym days']],
		['No groups', ['Trip plan', 'Book list', 'Gym days']],
	])('groups by: %s', async (choice, expected) => {
		const { user } = open();
		await screen.findByText('Trip plan');
		await choose(user, choice);
		expect(rows()).toEqual(expected);
	});

	it('sorts the search results in the same way', async () => {
		const { user, fetchSpy } = open();
		await screen.findByText('Trip plan');
		await choose(user, 'Date added');
		await user.type(screen.getByRole('textbox', { name: 'Search notes' }), 'plan');
		await waitFor(() => {
			const search = fetchSpy.mock.calls.find(([url]) => urlOf(url).includes('/search'));
			expect(search?.[1]?.body).toContain('"sort":"added"');
		});
	});

	it('says "Added" for a new note, and "Edited" only after a change', async () => {
		open();
		await screen.findByText('Trip plan');
		expect(screen.getByText('Edited a day ago')).toBeInTheDocument();
		expect(screen.getByText('Edited a month ago')).toBeInTheDocument();
		expect(screen.getByText('Added 2 months ago')).toBeInTheDocument();
	});

	// no new list comes, so the page must do it by itself
	const freezeLists = (fetchSpy: ReturnType<typeof open>['fetchSpy'], ok = true) =>
		fetchSpy.mockImplementation((url) =>
			urlOf(url).includes('note/')
				? Promise.resolve(jsonReply({ success: ok, message: 'Not saved' }, ok))
				: new Promise(() => {})
		);

	const changeGym = async (user: UserEvent) => {
		const card = screen.getByText('Gym days').closest('.frost');
		if (!(card instanceof HTMLElement)) throw new Error('No card');
		await user.click(within(card).getByRole('button', { name: 'Edit note' }));
		await user.type(await screen.findByLabelText('Title:'), '!');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		await screen.findByText('Gym days!');
	};

	it.each([
		['Last edited', ['December 2026', 'Gym days!', 'Trip plan']],
		['Date added', ['November 2026', 'Gym days!', 'October 2026']],
	])('shows a changed note at once in its right place: %s', async (sort, expected) => {
		const { user, fetchSpy } = open();
		await screen.findByText('Trip plan');
		await choose(user, sort);
		await screen.findByText('Gym days');
		freezeLists(fetchSpy);
		await changeGym(user);
		expect(rows().slice(0, 3)).toEqual(expected);
	});

	it('forgets the other list after a change, because it is old', async () => {
		const { user, fetchSpy } = open();
		await screen.findByText('Trip plan');
		await choose(user, 'Date added');
		freezeLists(fetchSpy);
		await changeGym(user);
		await screen.findByText('Note updated');
		await choose(user, 'Last edited');
		expect(screen.queryByText('Gym days')).not.toBeInTheDocument();
	});

	it('keeps the list right when the sort changes during a save that fails', async () => {
		const { user, fetchSpy } = open();
		await screen.findByText('Trip plan');
		await choose(user, 'Date added');
		const save = Promise.withResolvers<Response>();
		fetchSpy.mockImplementation((url) =>
			urlOf(url).includes('note/') ? save.promise : new Promise(() => {})
		);
		await changeGym(user);
		await choose(user, 'Last edited');
		save.resolve(jsonReply({ success: false, message: 'Not saved' }, false));
		await screen.findByText('Not saved');
		await user.keyboard('{Escape}');
		await waitFor(() =>
			expect(rows()).toEqual([
				'December 2026',
				'Trip plan',
				'November 2026',
				'Book list',
				'Gym days',
			])
		);
	});

	it('shows no search results in the old order after a change of the sort', async () => {
		const { user, fetchSpy } = open();
		await user.type(await screen.findByRole('textbox', { name: 'Search notes' }), 'a');
		await waitFor(() =>
			expect(fetchSpy.mock.calls.some(([url]) => urlOf(url).includes('/search'))).toBe(true)
		);
		await screen.findByText('Trip plan');
		freezeLists(fetchSpy);
		await choose(user, 'Date added');
		expect(screen.queryByText('Trip plan')).not.toBeInTheDocument();
	});

	it('gives each heading its own place, also when the order is unusual', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		LISTS['edited'] = [gym, trip, books];
		open();
		await screen.findByText('Trip plan');
		LISTS['edited'] = [trip, books, gym];
		expect(rows().filter((row) => row === 'November 2026')).toHaveLength(2);
		expect(error).not.toHaveBeenCalled();
	});
});

describe('the dates of a note', () => {
	const at = (seconds: number) => ({ ...gym, date: day('2026-11-02') + seconds * 1000 });

	it.each([
		[4, false],
		[6, true],
		[-86_400, false],
	])('an edit %i seconds after the start counts: %s', (seconds, expected) => {
		expect(isEdited(at(seconds))).toBe(expected);
	});

	it('uses the time of adding for a note without an edit', () => {
		expect(addedAt(at(-86_400))).toBe(day('2026-11-02'));
	});
});

describe('the choice', () => {
	it('is saved on this device, and a broken value does no harm', async () => {
		const { user } = open();
		await screen.findByText('Trip plan');
		await choose(user, 'Year');
		const saved = localStorage.getItem('list-view');
		vi.resetModules();
		const { default: useListView } = await import('../stores/listViewStore');
		expect(useListView.getState()).toMatchObject({ sort: 'edited', group: 'year' });

		for (const broken of ['{', 'null', '{"sort":"x","group":5}']) {
			localStorage.setItem('list-view', broken);
			vi.resetModules();
			const { default: again } = await import('../stores/listViewStore');
			expect(again.getState()).toMatchObject({ sort: 'edited', group: 'month' });
		}
		expect(saved).not.toBeNull();
	});
});

describe('a long note', () => {
	const clipText = (full: number, visible: number) => {
		vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(full);
		vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(visible);
	};

	it('opens and closes, also with a click on the text', async () => {
		clipText(200, 60);
		const { user } = open();
		const [first] = await screen.findAllByRole('button', { name: 'Show more' });
		if (!first) throw new Error('No button');
		expect(first).toHaveAttribute('aria-expanded', 'false');
		await user.click(first);
		expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		const [text] = screen.getAllByText('Some text');
		if (!text) throw new Error('No text');
		// a click at the end of a text selection
		const selection = window.getSelection();
		selection?.selectAllChildren(text);
		first.focus();
		text.click();
		expect(screen.getByRole('button', { name: 'Show less' })).toBeInTheDocument();
		selection?.removeAllRanges();
		await user.click(text);
		expect(screen.queryByRole('button', { name: 'Show less' })).not.toBeInTheDocument();
	});

	it('has no button when all its text fits', async () => {
		clipText(60, 60);
		open();
		await screen.findByText('Trip plan');
		expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
	});
});
