import request from './request.ts';
import mongoose from 'mongoose';

vi.mock('../lib/summarize.ts', () => ({ default: vi.fn<typeof summarizeNote>() }));

import summarizeNote from '../lib/summarize.ts';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf, summaryOf } from './replies.ts';
import { loginOf } from './loginOf.ts';

// The limiter allows 20 requests for this whole file, and the tests make 15

const ownerId = new mongoose.Types.ObjectId();
let cookie: string;

const createNote = () =>
	Note.create({ user: ownerId, title: 'Trip plan', description: 'Pack bags and book the tickets' });

const summarize = (id: string) =>
	request(app).post(`/api/notes/summarize/${id}`).set('Cookie', cookie);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(ownerId);
	vi.mocked(summarizeNote).mockReset();
});

describe('POST /api/notes/summarize/:id', () => {
	it('returns the AI summary for your own note', async () => {
		vi.mocked(summarizeNote).mockResolvedValue('A short summary');
		const note = await createNote();
		const res = await summarize(note.id);
		expect(res.status).toBe(200);
		expect(summaryOf(res)).toBe('A short summary');
		expect(summarizeNote).toHaveBeenCalledTimes(1);
	});

	it('stops at the 5th summary of the day', async () => {
		vi.mocked(summarizeNote).mockResolvedValue('S');
		const note = await createNote();
		for (let i = 0; i < 5; i++) {
			expect((await summarize(note.id)).status).toBe(200);
		}
		const blocked = await summarize(note.id);
		expect(blocked.status).toBe(429);
		expect(messageOf(blocked)).toMatch(/Daily summary limit/);
	});

	it('refunds the quota ticket when the AI call fails', async () => {
		const note = await createNote();
		const busy = Object.assign(new Error('upstream 529'), {
			userMessage: 'The AI service is busy right now, please try again in a minute',
			statusCode: 503,
		});
		vi.mocked(summarizeNote).mockRejectedValueOnce(busy);
		const failed = await summarize(note.id);
		expect(failed.status).toBe(503);
		expect(messageOf(failed)).toMatch(/AI service is busy/);

		// the failed attempt was refunded, so five full summaries still fit today
		vi.mocked(summarizeNote).mockResolvedValue('S');
		for (let i = 0; i < 5; i++) {
			expect((await summarize(note.id)).status).toBe(200);
		}
		expect((await summarize(note.id)).status).toBe(429);
	});

	it('maps an unexpected AI failure to a generic 502', async () => {
		vi.mocked(summarizeNote).mockRejectedValue(new Error('boom'));
		const note = await createNote();
		const res = await summarize(note.id);
		expect(res.status).toBe(502);
		expect(messageOf(res)).toBe('Could not generate a summary, please try again');
	});
});
