import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { errorsOf, messageOf, nextCursorOf, noteOf, notesOf, signToken } from './replies.ts';

// fetchuser only decodes the JWT (no DB lookup), so users are just signed ids —
// no signups needed, which also keeps the auth limiters out of this file.
const ownerId = new mongoose.Types.ObjectId();
const strangerId = new mongoose.Types.ObjectId();

const ownerToken = signToken(ownerId, 'Notes User');
const strangerToken = signToken(strangerId, 'Stranger');

const createNote = (user = ownerId, title = 'Trip plan') =>
	Note.create({ user, title, description: 'Pack bags and book the tickets' });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('GET /api/notes/getallnotes', () => {
	it('requires a token', async () => {
		const res = await request(app).get('/api/notes/getallnotes');
		expect(res.status).toBe(401);
	});

	it("returns only the logged-in user's notes", async () => {
		await createNote(ownerId, 'Mine');
		await createNote(strangerId, 'Not mine');
		const res = await request(app).get('/api/notes/getallnotes').set('auth-token', ownerToken);
		expect(res.status).toBe(200);
		expect(notesOf(res)).toHaveLength(1);
		expect(notesOf(res)[0]?.title).toBe('Mine');
		expect(nextCursorOf(res)).toBeNull();
	});

	it('returns notes newest first', async () => {
		await createNote(ownerId, 'First');
		await createNote(ownerId, 'Second');
		await createNote(ownerId, 'Third');
		const res = await request(app).get('/api/notes/getallnotes').set('auth-token', ownerToken);
		expect(notesOf(res).map((n) => n.title)).toEqual(['Third', 'Second', 'First']);
	});

	it('pages through with the cursor, no overlap and no gap', async () => {
		for (let i = 1; i <= 7; i++) await createNote(ownerId, `Note ${i}`);

		const seen: unknown[] = [];
		let cursor: string | null = null;
		let pages = 0;
		do {
			const url = `/api/notes/getallnotes?limit=3${cursor ? `&cursor=${cursor}` : ''}`;
			const res = await request(app).get(url).set('auth-token', ownerToken);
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
		await createNote(ownerId, 'Mine 1');
		await createNote(strangerId, 'Not mine');
		await createNote(ownerId, 'Mine 2');
		const res = await request(app)
			.get('/api/notes/getallnotes?limit=2')
			.set('auth-token', ownerToken);
		expect(notesOf(res).map((n) => n.title)).toEqual(['Mine 2', 'Mine 1']);
	});

	it('caps the batch size at 50', async () => {
		await Note.insertMany(
			Array.from({ length: 55 }, (_, i) => ({
				user: ownerId,
				title: `Bulk ${i}`,
				description: 'Filler body for the cap test',
			}))
		);
		const res = await request(app)
			.get('/api/notes/getallnotes?limit=999')
			.set('auth-token', ownerToken);
		expect(notesOf(res)).toHaveLength(50);
		expect(nextCursorOf(res)).not.toBeNull();
	});

	it('falls back to the default batch on a garbage limit', async () => {
		await createNote(ownerId);
		const res = await request(app)
			.get('/api/notes/getallnotes?limit=abc')
			.set('auth-token', ownerToken);
		expect(res.status).toBe(200);
		expect(notesOf(res)).toHaveLength(1);
	});

	it('rejects a malformed cursor', async () => {
		const res = await request(app)
			.get('/api/notes/getallnotes?cursor=not-an-id')
			.set('auth-token', ownerToken);
		expect(res.status).toBe(400);
	});
});

type NoteFields = { title: string; description: string; tag?: string };

describe('POST /api/notes/addnote', () => {
	const addNote = (body: NoteFields) =>
		request(app).post('/api/notes/addnote').set('auth-token', ownerToken).send(body);

	it('creates a note with the default tag', async () => {
		const res = await addNote({ title: 'Groceries', description: 'Milk, eggs and bread' });
		expect(res.status).toBe(200);
		expect(noteOf(res).tag).toBe('General');
		expect(await Note.countDocuments({ user: ownerId })).toBe(1);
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

describe('PUT /api/notes/updatenote/:id', () => {
	const updateNote = (
		id: string,
		token: string,
		body: NoteFields = { title: 'New title', description: 'New description text', tag: 'Travel' }
	) => request(app).put(`/api/notes/updatenote/${id}`).set('auth-token', token).send(body);

	it('updates your own note', async () => {
		const note = await createNote();
		const res = await updateNote(note.id, ownerToken);
		expect(res.status).toBe(200);
		expect((await Note.findById(note.id).orFail()).title).toBe('New title');
	});

	it("refuses to touch someone else's note", async () => {
		const note = await createNote(strangerId);
		const res = await updateNote(note.id, ownerToken);
		expect(res.status).toBe(404);
		expect((await Note.findById(note.id).orFail()).title).toBe('Trip plan');
	});

	it('404s an unknown note id', async () => {
		const res = await updateNote(new mongoose.Types.ObjectId().toString(), ownerToken);
		expect(res.status).toBe(404);
	});

	// update validators are off by default — without runValidators the overflow silently persists
	it('surfaces a maxlength overflow as a readable 400 and leaves the note alone', async () => {
		const note = await createNote();
		const res = await updateNote(note.id, ownerToken, {
			title: 'T'.repeat(201),
			description: 'New description text',
		});
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('title is too long');
		expect((await Note.findById(note.id).orFail()).title).toBe('Trip plan');
	});

	it('rejects an over-long tag and description on update', async () => {
		const note = await createNote();
		const res = await updateNote(note.id, ownerToken, {
			title: 'New title',
			description: 'D'.repeat(10001),
			tag: 'G'.repeat(61),
		});
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('description and tag are too long');
	});
});

describe('DELETE /api/notes/deletenote/:id', () => {
	const deleteNote = (id: string, token: string) =>
		request(app).delete(`/api/notes/deletenote/${id}`).set('auth-token', token);

	it('deletes your own note', async () => {
		const note = await createNote();
		const res = await deleteNote(note.id, ownerToken);
		expect(res.status).toBe(200);
		expect(await Note.findById(note.id)).toBeNull();
	});

	it("refuses to delete someone else's note", async () => {
		const note = await createNote(ownerId);
		const res = await deleteNote(note.id, strangerToken);
		expect(res.status).toBe(404);
		expect(await Note.findById(note.id)).not.toBeNull();
	});

	it('404s an unknown note id', async () => {
		const res = await deleteNote(new mongoose.Types.ObjectId().toString(), ownerToken);
		expect(res.status).toBe(404);
	});
});
