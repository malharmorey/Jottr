import type { Test } from 'supertest';
import request from './request.ts';
import mongoose from 'mongoose';
import app from '../app.ts';
import { messageOf } from './replies.ts';
import { connectTestDb, disconnectTestDb } from './db.ts';
import { loginOf } from './loginOf.ts';

const userId = new mongoose.Types.ObjectId();
let cookie: string;

beforeAll(async () => {
	await connectTestDb();
	cookie = await loginOf(userId);
});
afterAll(disconnectTestDb);
afterEach(() => vi.restoreAllMocks());

describe('requests without a usable body', () => {
	it.each<[string, (req: Test) => Test]>([
		['no body', (req) => req],
		['a text body', (req) => req.set('Content-Type', 'text/plain').send('milk')],
	])('search refuses %s', async (_case, send) => {
		const res = await send(request(app).post('/api/notes/search').set('Cookie', cookie));
		expect(res.status).toBe(400);
		expect(messageOf(res)).toMatch(/1 to 100 characters/);
	});

	it.each(['/api/auth/login', '/api/auth/createUser'])('%s refuses no body', async (path) => {
		const res = await request(app).post(path);
		expect(res.status).toBe(400);
	});
});

describe('broken JSON', () => {
	const send = () =>
		request(app)
			.post('/api/auth/login')
			.set('Content-Type', 'application/json')
			.send('{"email":"jo@jottr.app","password":"Secret#1"');

	it('gets a clean JSON reply', async () => {
		const res = await send();
		expect(res.status).toBe(400);
		const body: unknown = res.body;
		expect(body).toEqual({ success: false, message: 'Invalid request' });
	});

	it('never puts the password in the log', async () => {
		// Express logs nothing in its test mode, so this must run as in production
		const mode: unknown = app.get('env');
		app.set('env', 'production');
		const logged: unknown[] = [];
		for (const method of ['error', 'warn', 'log', 'info'] as const) {
			vi.spyOn(console, method).mockImplementation((...args: unknown[]) => logged.push(...args));
		}
		try {
			await send();
			// Express writes its log a moment after the reply
			await new Promise((resolve) => setTimeout(resolve, 50));
			const { inspect } = await import('node:util');
			expect(logged.map((entry) => inspect(entry, { depth: 5 })).join('\n')).not.toContain(
				'Secret#1'
			);
		} finally {
			app.set('env', mode);
		}
	});
});
