import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import AlertToaster from '../Components/AlertToaster';
import { followOtherTabs, meQuery } from '../lib/login';
import { createQueryClient } from '../lib/queryClient';
import { routes } from '../routes';
import useAlertStore from '../stores/alertStore';
import { jsonReply, toReply, urlOf } from './mockFetch';
import { userOf } from './renderWithProviders';

type Answer = Response | Promise<Response>;

const never = () => new Promise<Response>(() => {});
const ended = () => new Response('{}', { status: 401 });
const userReply = (name: string) => jsonReply({ success: true, user: userOf(name) });
const note = (title: string) =>
	toReply({ _id: title, title, description: 'Some text', tag: '', date: Date.now() });
const notesReply = (...titles: string[]) =>
	jsonReply({ success: true, notes: titles.map(note), nextCursor: null });

const answers: Record<string, () => Answer> = {};
const calls = () =>
	vi.mocked(fetch).mock.calls.map(([url, options]) => ({
		path: urlOf(url).split('?')[0]?.replace('/api/', '') ?? '',
		options,
	}));
const callsTo = (path: string) => calls().filter((call) => call.path.startsWith(path));

const open = (path: string) => {
	const client = createQueryClient();
	client.setDefaultOptions({ queries: { retry: false, staleTime: 30_000 } });
	const router = createMemoryRouter(routes, { initialEntries: [path] });
	render(
		<QueryClientProvider client={client}>
			<AlertToaster />
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
	return { client, router, user: userEvent.setup() };
};

const fillLogin = async (user: UserEvent) => {
	await user.type(await screen.findByLabelText('Username'), 'someone@example.com');
	await user.type(screen.getByLabelText('Password'), 'Secret1@');
	await user.click(screen.getByRole('button', { name: 'Log In' }));
};
const logOut = async (user: UserEvent, name: string) => {
	await user.click(await screen.findByRole('button', { name }));
	await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
};
const writeNote = async (user: UserEvent, title: string) => {
	await user.click(await screen.findByRole('button', { name: 'Add a note' }));
	await user.type(screen.getByLabelText('Title:'), title);
	await user.type(screen.getByLabelText('Note:'), 'A long text');
};

const deleteNote = async (user: UserEvent) => {
	await user.click(await screen.findByRole('button', { name: /delete note/i }));
	await user.click(await screen.findByRole('button', { name: /^delete$/i }));
	await screen.findByText('Note deleted');
};

const loginForm = () => screen.queryByLabelText('Password');
const homePage = () => screen.queryByRole('heading', { name: 'Your Notes' });

beforeEach(() => {
	Object.assign(answers, {
		'auth/me': () => userReply('Alice'),
		'auth/login': () => userReply('Alice'),
		'auth/createUser': () => userReply('Alice'),
		'auth/logout': () => jsonReply({ success: true }),
		'notes/getallnotes': () => notesReply('Diary'),
	});
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
		const path = urlOf(url).split('?')[0]?.replace('/api/', '') ?? '';
		const key = Object.keys(answers).find((start) => path.startsWith(start));
		if (!key) throw new Error(`No answer for ${path}`);
		return answers[key]?.() ?? never();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => onlineManager.setOnline(true));
const returning = () => localStorage.setItem('user', 'id-Alice');

describe('the start of the app', () => {
	it('asks the server nothing for a new visitor', async () => {
		open('/');
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		expect(await screen.findByText('Please login first')).toBeInTheDocument();
		expect(fetch).not.toHaveBeenCalled();
	});

	it('asks for the user and the notes together, and shows no form or notes before', async () => {
		returning();
		const me = Promise.withResolvers<Response>();
		answers['auth/me'] = () => me.promise;
		open('/');
		await waitFor(() =>
			expect(
				calls()
					.map(({ path }) => path)
					.sort()
			).toEqual(['auth/me', 'notes/getallnotes'])
		);
		expect(loginForm()).not.toBeInTheDocument();
		expect(homePage()).not.toBeInTheDocument();
		await act(async () => me.resolve(userReply('Alice')));
		expect(await screen.findByText('Diary')).toBeInTheDocument();
		expect(callsTo('notes/getallnotes')).toHaveLength(1);
	});

	it('shows no login form while it checks a returning user', async () => {
		returning();
		answers['auth/me'] = never;
		open('/login');
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		expect(loginForm()).not.toBeInTheDocument();
	});

	it.each(['José', 'आशा शर्मा', 'Zoë 🎉'])(
		'leads %s from the login page to the notes',
		async (name) => {
			returning();
			answers['auth/me'] = () => userReply(name);
			open('/login');
			expect(await screen.findByRole('button', { name })).toBeInTheDocument();
			await waitFor(() => expect(homePage()).toBeInTheDocument());
		}
	);

	it('says that the server is not ready, and does not log out', async () => {
		returning();
		answers['auth/me'] = () => new Response('Bad gateway', { status: 502 });
		answers['notes/getallnotes'] = () => new Response('Bad gateway', { status: 502 });
		const { user } = open('/');
		await screen.findByText(/server is not ready/i);
		expect(localStorage.getItem('user')).toBe('id-Alice');

		answers['auth/me'] = () => userReply('Alice');
		answers['notes/getallnotes'] = () => notesReply('Diary');
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByText('Diary')).toBeInTheDocument();
	});
});

describe('login and logout', () => {
	it('shows the notes after a login, with one request', async () => {
		const { user } = open('/login');
		await fillLogin(user);
		expect(await screen.findByText('Diary')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Alice' })).toBeInTheDocument();
		expect(calls().map(({ path }) => path)).toEqual(['auth/login', 'notes/getallnotes']);
	});

	it('shows the notes after a signup, with one request', async () => {
		const { user } = open('/signup');
		await user.type(await screen.findByLabelText('Full Name'), 'Alice');
		await user.type(screen.getByLabelText('Username'), 'someone@example.com');
		await user.type(screen.getByLabelText('Password'), 'Secret1@');
		await user.click(screen.getByRole('button', { name: 'Sign Up' }));
		expect(await screen.findByText('Diary')).toBeInTheDocument();
		expect(calls().map(({ path }) => path)).toEqual(['auth/createUser', 'notes/getallnotes']);
	});

	it('the next user sees nothing of the user before', async () => {
		returning();
		sessionStorage.setItem('owner', 'id-Alice');
		sessionStorage.setItem('summaries', JSON.stringify({ n1: 'a summary' }));
		const { user } = open('/');
		await screen.findByText('Diary');
		await logOut(user, 'Alice');
		await screen.findByText('Logged out successfully');
		expect(sessionStorage.getItem('summaries')).toBeNull();
		expect(localStorage.getItem('user')).toBeNull();

		answers['auth/login'] = () => userReply('Bob');
		answers['notes/getallnotes'] = never;
		await fillLogin(user);
		await screen.findByRole('button', { name: 'Bob' });
		expect(screen.queryByText('Diary')).not.toBeInTheDocument();
	});

	it('sends a waiting delete before the logout', async () => {
		returning();
		answers['notes/deletenote'] = () => jsonReply({ success: true });
		const { user } = open('/');
		await deleteNote(user);
		await logOut(user, 'Alice');
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		const paths = calls().map(({ path }) => path);
		expect(paths.indexOf('notes/deletenote/Diary')).toBeGreaterThan(0);
		expect(paths.indexOf('notes/deletenote/Diary')).toBeLessThan(paths.indexOf('auth/logout'));
	});

	it('does not log out when the waiting delete fails', async () => {
		returning();
		answers['notes/deletenote'] = () => new Response('Bad gateway', { status: 502 });
		const { user } = open('/');
		await deleteNote(user);
		await logOut(user, 'Alice');
		expect(await screen.findByText(/note was not deleted/i)).toBeInTheDocument();
		expect(homePage()).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Alice' })).toBeInTheDocument();
		expect(callsTo('auth/logout')).toEqual([]);
	});

	it('keeps the login form and its text while it asks a broken server again', async () => {
		returning();
		answers['auth/me'] = () => new Response('Bad gateway', { status: 502 });
		const { user } = open('/login');
		await user.type(await screen.findByLabelText('Username'), 'someone@example.com');
		answers['auth/me'] = never;
		act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
		await waitFor(() => expect(callsTo('auth/me')).toHaveLength(2));
		expect(screen.getByLabelText('Username')).toHaveValue('someone@example.com');
	});

	it('ignores a late reply about the user before', async () => {
		returning();
		answers['auth/me'] = () => new Response('Bad gateway', { status: 502 });
		const { user } = open('/login');
		await screen.findByLabelText('Username');
		const late = Promise.withResolvers<Response>();
		answers['auth/me'] = () => late.promise;
		act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
		await waitFor(() => expect(callsTo('auth/me')).toHaveLength(2));
		answers['auth/login'] = () => userReply('Bob');
		await fillLogin(user);
		await screen.findByRole('button', { name: 'Bob' });
		await act(async () => late.resolve(userReply('Alice')));
		expect(screen.getByRole('button', { name: 'Bob' })).toBeInTheDocument();
		expect(localStorage.getItem('user')).toBe('id-Bob');
	});

	it('does not say logged out when the server did not do it', async () => {
		returning();
		answers['auth/logout'] = () => Promise.reject(new TypeError('Failed to fetch'));
		const { user } = open('/');
		await logOut(user, 'Alice');
		expect(await screen.findByText('Unable to log out')).toBeInTheDocument();
		expect(screen.getByText('Diary')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Alice' })).toBeInTheDocument();
	});
});

describe('a new note that the server does not save', () => {
	it.each([
		[
			'too many changes',
			() => new Response('{"message":"Slow down"}', { status: 429 }),
			'Slow down',
		],
		[
			'no network',
			() => Promise.reject(new TypeError('Failed to fetch')),
			'Unable to add your note',
		],
	])('comes back with its text: %s', async (_case, answer, message) => {
		returning();
		answers['notes/addnote'] = answer;
		const { user } = open('/');
		await writeNote(user, 'My long note');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		expect(await screen.findByText(message)).toBeInTheDocument();
		expect(screen.getByLabelText('Title:')).toHaveValue('My long note');
		expect(screen.getByLabelText('Note:')).toHaveValue('A long text');
	});

	it('comes back after the user closes the other open note', async () => {
		returning();
		const saves = [Promise.withResolvers<Response>(), Promise.withResolvers<Response>()];
		let next = 0;
		answers['notes/addnote'] = () => saves[next++]?.promise ?? never();
		const { user } = open('/');
		for (const title of ['First note', 'Second note']) {
			await writeNote(user, title);
			await user.click(screen.getByRole('button', { name: 'Save' }));
		}
		await writeNote(user, 'Third note');
		await act(async () => {
			for (const save of saves) save.resolve(new Response('', { status: 502 }));
		});
		for (const title of ['Third note', 'First note', 'Second note']) {
			expect(await screen.findByLabelText('Title:')).toHaveValue(title);
			await user.keyboard('{Escape}');
		}
		await waitFor(() => expect(screen.queryByLabelText('Title:')).not.toBeInTheDocument());
	});

	it('does not wait in silence when the computer is offline', async () => {
		returning();
		const { user } = open('/');
		await writeNote(user, 'My long note');
		answers['notes/addnote'] = () => Promise.reject(new TypeError('Failed to fetch'));
		act(() => onlineManager.setOnline(false));
		await user.click(screen.getByRole('button', { name: 'Save' }));
		expect(await screen.findByText('Unable to add your note')).toBeInTheDocument();
		expect(screen.getByLabelText('Title:')).toHaveValue('My long note');
	});
});

describe('a login that ended', () => {
	it('leads to the login page, not to the error page', async () => {
		returning();
		answers['notes/getallnotes'] = ended;
		open('/');
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		expect(screen.queryByText(/houston/i)).not.toBeInTheDocument();
		expect(localStorage.getItem('user')).toBeNull();
	});

	const loseLoginWhileSaving = async () => {
		returning();
		answers['notes/addnote'] = ended;
		const { user } = open('/');
		await writeNote(user, 'My long note');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		await screen.findByText(/your unsaved note is safe/i);
		return user;
	};

	it('while a new note is saved: the same user gets the text back', async () => {
		const user = await loseLoginWhileSaving();
		expect(screen.getByText('Your login ended. Please log in again.')).toBeInTheDocument();
		await fillLogin(user);
		expect(await screen.findByLabelText('Title:')).toHaveValue('My long note');
	});

	it('while a new note is saved: another user never sees the text', async () => {
		const user = await loseLoginWhileSaving();
		answers['auth/login'] = () => userReply('Bob');
		answers['notes/getallnotes'] = () => notesReply('Bobs list');
		await fillLogin(user);
		await screen.findByText('Bobs list');
		expect(screen.queryByLabelText('Title:')).not.toBeInTheDocument();
	});

	it('while a note is changed: the text comes back, and no old note stays in memory', async () => {
		returning();
		answers['notes/updatenote'] = ended;
		const { client, user } = open('/');
		await user.click(await screen.findByRole('button', { name: /edit note/i }));
		await user.type(await screen.findByLabelText('Title:'), ' of May');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		await screen.findByText(/your unsaved note is safe/i);
		const kept = client.getQueriesData({ queryKey: ['notes'] }).filter(([, data]) => data);
		expect(kept).toEqual([]);

		answers['notes/updatenote'] = () => jsonReply({ success: true });
		await fillLogin(user);
		expect(await screen.findByLabelText('Title:')).toHaveValue('Diary of May');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		await screen.findByText('Note updated');
		expect(callsTo('notes/updatenote/Diary').at(-1)?.options).toMatchObject({
			method: 'PATCH',
			body: JSON.stringify({ title: 'Diary of May' }),
		});
	});

	it('while a note is deleted: leads to the login page', async () => {
		returning();
		answers['notes/deletenote'] = ended;
		const { user } = open('/');
		await deleteNote(user);
		await user.click(await screen.findByRole('button', { name: 'Close' }));
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		expect(screen.getByText('Your login ended. Please log in again.')).toBeInTheDocument();
	});

	it('never replaces a note that the user opened since then', async () => {
		returning();
		const save = Promise.withResolvers<Response>();
		answers['notes/addnote'] = () => save.promise;
		const { user } = open('/');
		await writeNote(user, 'First note');
		await user.click(screen.getByRole('button', { name: 'Save' }));
		await writeNote(user, 'Second note');
		await act(async () => save.resolve(ended()));
		await fillLogin(user);
		expect(await screen.findByLabelText('Title:')).toHaveValue('Second note');
	});

	it('asks a broken server only one time while the user writes', async () => {
		returning();
		const { user } = open('/');
		await screen.findByText('Diary');
		vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 });
		answers['auth/me'] = () => new Response('Bad gateway', { status: 502 });
		await writeNote(user, 'My long note');
		expect(callsTo('auth/me')).toHaveLength(2);
		expect(screen.getByLabelText('Title:')).toHaveValue('My long note');
	});

	it('does not happen while the user writes, and reading sends nothing', async () => {
		returning();
		const { user } = open('/');
		await screen.findByText('Diary');
		vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 });
		expect(callsTo('auth/me')).toHaveLength(1);
		await writeNote(user, 'My long note');
		await waitFor(() => expect(callsTo('auth/me')).toHaveLength(2));
	});
});

describe('a reply that comes after the logout', () => {
	const logOutDuring = async (path: string, start: (user: UserEvent) => Promise<void>) => {
		returning();
		const reply = Promise.withResolvers<Response>();
		const { client, user } = open('/');
		await screen.findByText('Diary');
		answers[path] = () => reply.promise;
		await start(user);
		await logOut(user, 'Alice');
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		return { client, user, answer: (late: Response) => act(async () => reply.resolve(late)) };
	};
	const saveNew = async (user: UserEvent) => {
		await writeNote(user, 'Secret of Alice');
		await user.click(screen.getByRole('button', { name: 'Save' }));
	};
	const saveChange = async (user: UserEvent) => {
		await user.click(await screen.findByRole('button', { name: /edit note/i }));
		await user.type(await screen.findByLabelText('Title:'), ' of May');
		await user.click(screen.getByRole('button', { name: 'Save' }));
	};

	it('for the user: does not log in again', async () => {
		const { client, answer } = await logOutDuring('auth/me', async (user) => {
			vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 });
			await writeNote(user, 'x');
			await user.keyboard('{Escape}');
		});
		await answer(userReply('Alice'));
		expect(loginForm()).toBeInTheDocument();
		expect(localStorage.getItem('user')).toBeNull();
		expect(client.getQueryData(meQuery.queryKey)).toBeNull();
	});

	it('for a new note: does not open the note on the login page', async () => {
		const { answer } = await logOutDuring('notes/addnote', saveNew);
		await answer(ended());
		expect(screen.queryByText(/your unsaved note is safe/i)).not.toBeInTheDocument();
	});

	it('for a new note: another user never sees the text', async () => {
		const { user, answer } = await logOutDuring('notes/addnote', saveNew);
		answers['auth/login'] = () => userReply('Bob');
		answers['notes/getallnotes'] = () => notesReply('Bobs list');
		await fillLogin(user);
		await screen.findByText('Bobs list');
		await answer(ended());
		await fillLogin(user);
		await screen.findByText('Bobs list');
		expect(screen.queryByLabelText('Title:')).not.toBeInTheDocument();
	});

	it('for a changed note: does not open the note on the login page', async () => {
		const { answer } = await logOutDuring('notes/updatenote', saveChange);
		await answer(ended());
		expect(screen.queryByText(/your unsaved note is safe/i)).not.toBeInTheDocument();
	});

	it('for a changed note: brings no old notes back', async () => {
		const { client, answer } = await logOutDuring('notes/updatenote', saveChange);
		await answer(new Response('Bad gateway', { status: 502 }));
		const kept = client.getQueriesData({ queryKey: ['notes'] }).filter(([, data]) => data);
		expect(kept).toEqual([]);
	});

	it('for a summary: is not saved', async () => {
		const { answer } = await logOutDuring('notes/summarize', async (user) => {
			await user.click(await screen.findByRole('button', { name: /summarize note/i }));
			await screen.findByRole('dialog', { name: 'AI Summary' });
			await user.keyboard('{Escape}');
		});
		await answer(jsonReply({ success: true, summary: 'Secret of Alice' }));
		expect(sessionStorage.getItem('summaries')).toBeNull();
	});
});

describe('another tab', () => {
	const changeHint = (id: string | null, event: Event, target: EventTarget = window) => {
		if (id) localStorage.setItem('user', id);
		else localStorage.removeItem('user');
		act(() => void target.dispatchEvent(event));
	};

	it.each([
		['at once', 'storage', window],
		['when a sleeping tab wakes up', 'visibilitychange', document],
	])('logs out here too, %s', async (_case, event, target) => {
		returning();
		const { client } = open('/');
		followOtherTabs(client);
		await screen.findByText('Diary');
		changeHint(null, new Event(event), target);
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		expect(client.getQueryData(meQuery.queryKey)).toBeNull();
	});

	it('logs out while a delete waits: the note stays, and the message goes', async () => {
		returning();
		const { client, user } = open('/');
		followOtherTabs(client);
		await deleteNote(user);
		const closeMessage = useAlertStore.getState().alert?.onClose;
		changeHint(null, new Event('storage'));
		await waitFor(() => expect(loginForm()).toBeInTheDocument());
		expect(screen.queryByText('Note deleted')).not.toBeInTheDocument();
		closeMessage?.();
		expect(callsTo('notes/deletenote')).toEqual([]);
	});

	it('logs out while the delete question is open: the question goes', async () => {
		returning();
		const { client, user } = open('/');
		followOtherTabs(client);
		await user.click(await screen.findByRole('button', { name: /delete note/i }));
		await screen.findByRole('dialog', { name: 'Warning!' });
		changeHint(null, new Event('storage'));
		await fillLogin(user);
		await screen.findByText('Diary');
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('changes the user while this tab sleeps: the open summary goes', async () => {
		returning();
		answers['notes/summarize'] = () => jsonReply({ success: true, summary: 'Secret of Alice' });
		const { client, user } = open('/');
		followOtherTabs(client);
		await user.click(await screen.findByRole('button', { name: /summarize note/i }));
		await screen.findByText('Secret of Alice');
		answers['auth/me'] = () => userReply('Bob');
		answers['notes/getallnotes'] = () => notesReply('Bobs list');
		changeHint('id-Bob', new Event('visibilitychange'), document);
		expect(await screen.findByText('Bobs list')).toBeInTheDocument();
		expect(screen.queryByText('Secret of Alice')).not.toBeInTheDocument();
		expect(sessionStorage.getItem('summaries')).toBeNull();
		const kept = JSON.stringify(client.getQueriesData({}));
		expect(kept).not.toContain('Secret of Alice');
		expect(kept).not.toContain('Diary');
	});

	it('logs in as another user: only the notes of that user show', async () => {
		returning();
		const { client } = open('/');
		followOtherTabs(client);
		await screen.findByText('Diary');
		answers['auth/me'] = () => userReply('Bob');
		answers['notes/getallnotes'] = () => notesReply('Bobs list');
		changeHint('id-Bob', new Event('storage'));
		expect(await screen.findByText('Bobs list')).toBeInTheDocument();
		expect(screen.queryByText('Diary')).not.toBeInTheDocument();
	});
});
