import { addNote, updateNote } from '../api/notes';

const tooLarge = () =>
	vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
		Promise.resolve(
			new Response(JSON.stringify({ success: false, message: 'Request too large' }), {
				status: 413,
			})
		)
	);

describe('a note that is too long for the server', () => {
	it.each([
		['add', () => addNote('token', { title: 'T', description: 'D', tag: '' })],
		['update', () => updateNote('token', 'n1', { title: 'T', description: 'D', tag: '' })],
	])('%s tells the user what the limit is', async (_name, send) => {
		tooLarge();
		await expect(send()).rejects.toThrow(
			'This note is too long. Notes in Hindi and similar scripts can have about 6,000 characters.'
		);
	});
});
