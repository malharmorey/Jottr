// The other summary tests replace the whole AI package. These use the real one with a fake
// network, so they notice when a new version of the package changes its errors or requests.
const fetchMock = vi.hoisted(() => {
	const mock = vi.fn();
	// the package takes fetch when the client is made, so this must run before the import
	globalThis.fetch = mock;
	return mock;
});

const { default: summarizeNote } = await import('../lib/summarize.ts');

const note = { title: 'Trip', description: 'Pack bags', tag: 'travel' };
const reply = (status, body) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', 'retry-after-ms': '1' },
	});
const message = (content, stop_reason = 'end_turn') => ({
	id: 'msg_1',
	type: 'message',
	role: 'assistant',
	model: 'claude-haiku-5-5',
	content,
	stop_reason,
	stop_sequence: null,
	usage: { input_tokens: 1, output_tokens: 1 },
});
const failure = { type: 'error', error: { type: 'api_error', message: 'nope' } };

beforeEach(() => {
	// Vitest calls a returned function as clean-up, so this must return nothing
	fetchMock.mockReset();
});

describe('summarizeNote with the real AI package', () => {
	it('sends one message request and returns the text', async () => {
		fetchMock.mockImplementation(async () =>
			reply(200, message([{ type: 'text', text: 'Pack bags.' }]))
		);
		expect(await summarizeNote(note)).toBe('Pack bags.');

		const [url, init] = fetchMock.mock.calls[0];
		expect(String(url)).toMatch(/\/v1\/messages$/);
		expect(JSON.parse(init.body)).toMatchObject({
			model: 'claude-haiku-5-5',
			max_tokens: 300,
			thinking: { type: 'disabled' },
		});
	});

	it.each([429, 500, 529])('says that the service is busy for status %i', async (status) => {
		fetchMock.mockImplementation(async () => reply(status, failure));
		await expect(summarizeNote(note)).rejects.toMatchObject({ statusCode: 503 });
	});

	it('says that the service is busy when the network fails', async () => {
		fetchMock.mockImplementation(async () => {
			throw new TypeError('fetch failed');
		});
		await expect(summarizeNote(note)).rejects.toMatchObject({ statusCode: 503 });
	});

	it('gives no friendly message for a request error', async () => {
		fetchMock.mockImplementation(async () => reply(400, failure));
		const error = await summarizeNote(note).catch((err) => err);
		expect(error.status).toBe(400);
		expect(error.statusCode).toBeUndefined();
	});

	it('refuses a note that the AI refuses', async () => {
		fetchMock.mockImplementation(async () => reply(200, message([], 'refusal')));
		await expect(summarizeNote(note)).rejects.toMatchObject({ statusCode: 422, answered: true });
	});
});
