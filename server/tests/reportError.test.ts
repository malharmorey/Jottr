import http from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import mongoose from 'mongoose';
import request from './request.ts';
import { connectTestDb, disconnectTestDb } from './db.ts';
import { loginOf } from './loginOf.ts';

const sent: string[] = [];
const statistics = http.createServer((req, res) => {
	let body = '';
	req.on('data', (chunk) => (body += String(chunk)));
	req.on('end', () => {
		sent.push(body);
		res.end('{}');
	});
});
await new Promise<void>((resolve) => statistics.listen(0, resolve));
const address: AddressInfo | string | null = statistics.address();
if (!address || typeof address === 'string') throw new Error('No port');
process.env['POSTHOG_HOST'] = `http://127.0.0.1:${address.port}`;

const { default: app } = await import('../app.ts');
const { default: Note } = await import('../models/Note.ts');

const search = async (q = 'secret-search') =>
	request(app)
		.post('/api/notes/search')
		.set('Cookie', await loginOf(new mongoose.Types.ObjectId()))
		.send({ q });

const failWith = (error: Error) =>
	vi.spyOn(Note, 'find').mockImplementation(() => {
		throw error;
	});

let logged: unknown[];
beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(() => {
	sent.length = 0;
	logged = [];
	vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(...args));
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
	statistics.close();
	delete process.env['POSTHOG_HOST'];
});

it('reports an unexpected error with its type, text, and place', async () => {
	failWith(new TypeError('x is not a function'));
	const res = await search();
	expect(res.status).toBe(500);
	expect(sent).toHaveLength(1);
	expect(sent[0]).toContain('"event":"$exception"');
	expect(sent[0]).toContain('"type":"TypeError"');
	expect(sent[0]).toContain('x is not a function');
	expect(sent[0]).toContain('reportError.test.ts');
	expect(logged.join('\n')).toContain('TypeError: x is not a function');
});

it.each([
	new mongoose.Error.CastError('string', 'secret-title', 'title'),
	new mongoose.mongo.BSON.BSONError('value secret-search must not contain null bytes'),
	new Error('secret-text'),
	new Error('two lines\n    at secret-name (secret-file:1:1)'),
])('hides the text of %o, because it can hold user text', async (error) => {
	failWith(error);
	const res = await search();
	expect(res.status).toBe(500);
	expect(sent[0]).toContain(`"type":"${error.name}"`);
	expect(sent[0]).not.toContain('secret-');
	expect(logged.join('\n')).not.toContain('secret-');
});

it('puts the place of the error last, as PostHog expects', async () => {
	failWith(new TypeError('x is not a function'));
	await search();
	expect(sent[0]).toMatch(/"filename":"[^"]*reportError\.test\.ts"[^{}]*\}\]\}/);
	expect(sent[0]).not.toContain('async ');
});

it('still answers when the report cannot be sent', async () => {
	const hangUp = (socket: Socket) => void socket.destroy();
	statistics.on('connection', hangUp);
	statistics.closeAllConnections();
	failWith(new Error('broken'));
	const res = await search();
	statistics.off('connection', hangUp);

	expect(sent).toEqual([]);
	expect(res.status).toBe(500);
	const body: unknown = res.body;
	expect(body).toEqual({ success: false, message: 'Internal server error' });
});
