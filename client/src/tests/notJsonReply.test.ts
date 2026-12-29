import { login } from '../api/auth';
import { getNotes, updateNote } from '../api/notes';
import { jsonReply, toReply } from './mockFetch';

const html = (status: number) => new Response('<html>Not our server</html>', { status });
const fields = { title: 'T', description: 'D', tag: '' };
const note = toReply({ _id: 'n1', title: 'T', description: 'D', tag: '', date: 0 });

const logIn = () => login({ email: 'a@b.com', password: 'x' });
const load = () => getNotes('token', null);
const update = () => updateNote('token', 'n1', fields);

it.each<[string, Response, () => Promise<unknown>, string]>([
	['login, HTML with 502', html(502), logIn, 'Unable to log in'],
	['the list, HTML with 502', html(502), load, 'Unable to load your notes'],
	['an update, HTML with 200', html(200), update, 'Unable to update your note'],
	['the list without notes', jsonReply({ success: true }), load, 'Unable to load your notes'],
	[
		'the list with a wrong title',
		jsonReply({ success: true, notes: [{ ...note, title: 7 }], nextCursor: null }),
		load,
		'Unable to load your notes',
	],
])('a normal message for %s', async (_name, reply, send, message) => {
	vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply);
	await expect(send()).rejects.toThrow(message);
});
