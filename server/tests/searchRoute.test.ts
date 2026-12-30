import request from './request.ts';
import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { nextCursorOf, notesOf } from './replies.ts';
import { loginOf } from './loginOf.ts';

// searchLimiter allows 30 hits/min per file-level bucket — this suite stays well under
const ownerId = new mongoose.Types.ObjectId();
const strangerId = new mongoose.Types.ObjectId();

let cookie: string;

const createNote = (title: string, description = 'Filler body', user = ownerId) =>
	Note.create({ user, title, description });

const search = (q: unknown, extra: { limit?: unknown; cursor?: unknown } = {}) =>
	request(app)
		.post('/api/notes/search')
		.set('Cookie', cookie)
		.send({ q, ...extra });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(ownerId);
});

describe('POST /api/notes/search', () => {
	it('requires a login', async () => {
		const res = await request(app).post('/api/notes/search').send({ q: 'milk' });
		expect(res.status).toBe(401);
	});

	it('matches titles only, ignoring letter case', async () => {
		await createNote('MILK run');
		await createNote('Trip plan', 'Buy milk before leaving');
		const res = await search('milk');
		expect(res.status).toBe(200);
		expect(notesOf(res).map((n) => n.title)).toEqual(['MILK run']);
		expect(nextCursorOf(res)).toBeNull();
	});

	it('pages matches with the cursor, no overlap and no gap', async () => {
		for (let i = 1; i <= 5; i++) await createNote(`Milk ${i}`);
		await createNote('Bread list');

		const first = await search('milk', { limit: 2 });
		expect(notesOf(first)).toHaveLength(2);
		const second = await search('milk', { limit: 2, cursor: nextCursorOf(first) });
		const third = await search('milk', { limit: 2, cursor: nextCursorOf(second) });

		const titles = [...notesOf(first), ...notesOf(second), ...notesOf(third)].map((n) => n.title);
		expect(titles).toEqual(['Milk 5', 'Milk 4', 'Milk 3', 'Milk 2', 'Milk 1']);
		expect(nextCursorOf(third)).toBeNull();
	});

	it('treats regex characters as plain text', async () => {
		await createNote('Budget (2026)');
		expect(notesOf(await search('(2026)'))).toHaveLength(1);
		expect(notesOf(await search('.*'))).toHaveLength(0);
	});

	it("never returns another user's notes", async () => {
		await createNote('Their milk note', 'Filler body', strangerId);
		const res = await search('milk');
		expect(notesOf(res)).toHaveLength(0);
	});

	it('rejects an empty or whitespace query', async () => {
		expect((await search('')).status).toBe(400);
		expect((await search('   ')).status).toBe(400);
	});

	it('rejects a non-string query instead of crashing', async () => {
		expect((await search(['a', 'b'])).status).toBe(400);
		expect((await search({ a: 'b' })).status).toBe(400);
		expect((await search(undefined)).status).toBe(400);
	});

	it('refuses a null character, which the database can not search', async () => {
		expect((await search('a\u0000b')).status).toBe(400);
	});

	it('ignores a limit that is an object', async () => {
		expect((await search('milk', { limit: { toString: 1 } })).status).toBe(200);
	});

	it('rejects a query over 100 characters', async () => {
		expect((await search('m'.repeat(101))).status).toBe(400);
	});

	it('rejects a malformed cursor', async () => {
		expect((await search('milk', { cursor: 'not-an-id' })).status).toBe(400);
		expect((await search('milk', { cursor: [ownerId.toString()] })).status).toBe(400);
	});
});
