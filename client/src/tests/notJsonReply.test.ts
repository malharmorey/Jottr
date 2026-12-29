import { login } from '../api/auth';
import { getNotes } from '../api/notes';

const htmlReply = () =>
	vi
		.spyOn(globalThis, 'fetch')
		.mockImplementation(async () => new Response('<html>Bad gateway</html>', { status: 502 }));

it.each([
	['login', () => login({ email: 'a@b.com', password: 'x' }), 'Unable to log in'],
	['the notes list', () => getNotes('token', null), 'Unable to load your notes'],
])('%s shows a normal message when the reply is not JSON', async (_name, send, message) => {
	htmlReply();
	await expect(send()).rejects.toThrow(message);
});
