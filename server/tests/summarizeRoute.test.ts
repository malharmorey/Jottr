import request from 'supertest';
import mongoose from 'mongoose';

// The AI helper is mocked for the WHOLE file — no test ever reaches Anthropic.
vi.mock('../lib/summarize.ts', () => ({ default: vi.fn<typeof summarizeNote>() }));

import summarizeNote from '../lib/summarize.ts';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf, signToken, summaryOf } from './replies.ts';

// Budget: the route's own flood limiter allows 20 requests / 15 min per IP and
// its bucket does NOT reset between tests — this file makes 17. Mind additions.

const ownerId = new mongoose.Types.ObjectId();
const strangerId = new mongoose.Types.ObjectId();
const token = signToken(ownerId, 'Owner');

const createNote = (user = ownerId) =>
	Note.create({ user, title: 'Trip plan', description: 'Pack bags and book the tickets' });

const summarize = (id: string) =>
	request(app).post(`/api/notes/summarize/${id}`).set('auth-token', token);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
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

	it('404s an unknown note id without calling the AI', async () => {
		const res = await summarize(new mongoose.Types.ObjectId().toString());
		expect(res.status).toBe(404);
		expect(summarizeNote).not.toHaveBeenCalled();
	});

	it("404s someone else's note the same way — no existence leak", async () => {
		const note = await createNote(strangerId);
		const res = await summarize(note.id);
		expect(res.status).toBe(404);
		expect(messageOf(res)).toBe('Note not found');
		expect(summarizeNote).not.toHaveBeenCalled();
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
