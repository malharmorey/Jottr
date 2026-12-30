import request from './request.ts';
import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { errorsOf, messageOf, nextCursorOf, noteOf, notesOf } from './replies.ts';
import { loginOf } from './loginOf.ts';

const ownerId = new mongoose.Types.ObjectId();
const strangerId = new mongoose.Types.ObjectId();

let cookie: string;

const createNote = (user = ownerId, title = 'Trip plan') =>
	Note.create({ user, title, description: 'Pack bags and book the tickets' });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(ownerId);
});

describe('GET /api/notes/getallnotes', () => {
	it('requires a login', async () => {
		const res = await request(app).get('/api/notes/getallnotes');
		expect(res.status).toBe(401);
	});

	it("returns only the logged-in user's notes", async () => {
		await createNote(ownerId, 'Mine');
		await createNote(strangerId, 'Not mine');
		const res = await request(app).get('/api/notes/getallnotes').set('Cookie', cookie);
		expect(res.status).toBe(200);
		expect(notesOf(res)).toHaveLength(1);
		expect(notesOf(res)[0]?.title).toBe('Mine');
		expect(nextCursorOf(res)).toBeNull();
	});

	it('pages through with the cursor, no overlap and no gap', async () => {
		for (let i = 1; i <= 7; i++) await createNote(ownerId, `Note ${i}`);

		const seen: unknown[] = [];
		let cursor: string | null = null;
		let pages = 0;
		do {
			const url = `/api/notes/getallnotes?limit=3${cursor ? `&cursor=${cursor}` : ''}`;
			const res = await request(app).get(url).set('Cookie', cookie);
			expect(res.status).toBe(200);
			seen.push(...notesOf(res).map((n) => n.title));
			const next = nextCursorOf(res);
			cursor = typeof next === 'string' ? next : null;
			pages++;
		} while (cursor);

		expect(pages).toBe(3);
		expect(seen).toEqual(['Note 7', 'Note 6', 'Note 5', 'Note 4', 'Note 3', 'Note 2', 'Note 1']);
	});

	it("keeps other users' notes out of every page", async () => {
		await createNote(strangerId, 'Not mine 1');
		await createNote(ownerId, 'Mine 1');
		await createNote(strangerId, 'Not mine 2');
		await createNote(ownerId, 'Mine 2');
		const read = (query: string) =>
			request(app).get(`/api/notes/getallnotes?limit=1${query}`).set('Cookie', cookie);
		const first = await read('');
		const second = await read(`&cursor=${String(nextCursorOf(first))}`);
		const titles = [...notesOf(first), ...notesOf(second)].map((n) => n.title);
		expect(titles).toEqual(['Mine 2', 'Mine 1']);
		expect(nextCursorOf(second)).toBeNull();
	});

	const createMany = (length: number) =>
		Note.insertMany(
			Array.from({ length }, (_, i) => ({
				user: ownerId,
				title: `Bulk ${i}`,
				description: 'Filler body',
			}))
		);

	it('caps the batch size at 50', async () => {
		await createMany(55);
		const res = await request(app).get('/api/notes/getallnotes?limit=999').set('Cookie', cookie);
		expect(notesOf(res)).toHaveLength(50);
		expect(nextCursorOf(res)).toEqual(expect.any(String));
	});

	it('gives 20 notes on a garbage limit', async () => {
		await createMany(21);
		const res = await request(app).get('/api/notes/getallnotes?limit=abc').set('Cookie', cookie);
		expect(notesOf(res)).toHaveLength(20);
		expect(nextCursorOf(res)).toEqual(expect.any(String));
	});

	it('rejects a malformed cursor', async () => {
		const res = await request(app)
			.get('/api/notes/getallnotes?cursor=not-an-id')
			.set('Cookie', cookie);
		expect(res.status).toBe(400);
	});
});

type NoteFields = { title: string; description: string; tag?: string };

describe('POST /api/notes/addnote', () => {
	const addNote = (body: NoteFields) =>
		request(app).post('/api/notes/addnote').set('Cookie', cookie).send(body);

	it('saves a new note with the default tag', async () => {
		const res = await addNote({ title: 'Groceries', description: 'Milk, eggs and bread' });
		expect(res.status).toBe(200);
		const saved = { title: 'Groceries', description: 'Milk, eggs and bread', tag: 'General' };
		expect(noteOf(res)).toMatchObject(saved);
		expect(await Note.find({ user: ownerId }).lean()).toMatchObject([saved]);
	});

	it('rejects a too-short title', async () => {
		const res = await addNote({ title: 'ab', description: 'Milk, eggs and bread' });
		expect(res.status).toBe(400);
		expect(
			errorsOf(res).some((e) => typeof e.msg === 'string' && /at least 3 characters/.test(e.msg))
		).toBe(true);
	});

	it('rejects a blank description', async () => {
		const res = await addNote({ title: 'Groceries', description: '' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.msg === 'Description can not be blank')).toBe(true);
	});

	it('surfaces a maxlength overflow as a readable 400', async () => {
		const res = await addNote({ title: 'T'.repeat(201), description: 'Milk, eggs and bread' });
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('title is too long');
	});
});

describe('DELETE /api/notes/deletenote/:id', () => {
	const deleteNote = (id: string) =>
		request(app).delete(`/api/notes/deletenote/${id}`).set('Cookie', cookie);

	it('deletes your own note', async () => {
		const note = await createNote();
		const res = await deleteNote(note.id);
		expect(res.status).toBe(200);
		expect(await Note.findById(note.id)).toBeNull();
	});
});
