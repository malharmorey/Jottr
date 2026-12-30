import type { Test } from 'supertest';
import request from './request.ts';
import mongoose from 'mongoose';

vi.mock('../lib/summarize.ts', () => ({ default: vi.fn<typeof summarizeNote>() }));

import summarizeNote from '../lib/summarize.ts';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { loginOf } from './loginOf.ts';

const userId = new mongoose.Types.ObjectId();
let cookie: string;
const body = { title: 'New title', description: 'New description text' };
const routes: [string, (id: string) => Test][] = [
	[
		'update',
		(id) => request(app).patch(`/api/notes/updatenote/${id}`).set('Cookie', cookie).send(body),
	],
	['delete', (id) => request(app).delete(`/api/notes/deletenote/${id}`).set('Cookie', cookie)],
	['summarize', (id) => request(app).post(`/api/notes/summarize/${id}`).set('Cookie', cookie)],
];

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(userId);
});

describe.each(routes)('%s', (_name, send) => {
	it('gives one reply for a bad id, a missing note and a note of another user', async () => {
		const other = await Note.create({
			user: new mongoose.Types.ObjectId(),
			title: 'Trip plan',
			description: 'Pack bags and book the tickets',
		});
		for (const id of ['not-an-id', new mongoose.Types.ObjectId().toString(), other.id]) {
			const res = await send(id);
			expect(res.status).toBe(404);
			const reply: unknown = res.body;
			expect(reply).toEqual({ success: false, message: 'Note not found' });
		}
		expect((await Note.findById(other.id).orFail()).title).toBe('Trip plan');
		expect(summarizeNote).not.toHaveBeenCalled();
	});
});
