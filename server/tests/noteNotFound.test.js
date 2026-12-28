import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

vi.mock('../lib/summarize.ts', () => ({ default: vi.fn() }));

import summarizeNote from '../lib/summarize.ts';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';

const token = jwt.sign(
	{ user: { id: new mongoose.Types.ObjectId().toString(), name: 'Owner' } },
	process.env.JWT_SECRET_KEY,
	{ algorithm: 'HS256' }
);
const body = { title: 'New title', description: 'New description text' };
const routes = [
	[
		'update',
		(id) => request(app).put(`/api/notes/updatenote/${id}`).set('auth-token', token).send(body),
	],
	['delete', (id) => request(app).delete(`/api/notes/deletenote/${id}`).set('auth-token', token)],
	['summarize', (id) => request(app).post(`/api/notes/summarize/${id}`).set('auth-token', token)],
];

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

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
			expect(res.body).toEqual({ success: false, message: 'Note not found' });
		}
		expect((await Note.findById(other.id)).title).toBe('Trip plan');
		expect(summarizeNote).not.toHaveBeenCalled();
	});
});
