import request from 'supertest';
import mongoose from 'mongoose';
import type { MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/messages';
import { signToken, type AiReply } from './replies.ts';

const { create } = vi.hoisted(() => ({
	create: vi.fn<(params: MessageCreateParamsNonStreaming) => Promise<AiReply>>(),
}));

// Only the SDK client is mocked, so the real helper and the real route run together
vi.mock('@anthropic-ai/sdk', () => {
	class Anthropic {
		static APIConnectionError = class extends Error {
			constructor({ message }: { message: string }) {
				super(message);
			}
		};
		messages = { create };
	}
	return { default: Anthropic };
});

const { default: Anthropic } = await import('@anthropic-ai/sdk');
const { default: app } = await import('../app.ts');
const { default: Note } = await import('../models/Note.ts');
const { default: SummaryUsage } = await import('../models/SummaryUsage.ts');
const { connectTestDb, clearTestDb, disconnectTestDb } = await import('./db.ts');

const userId = new mongoose.Types.ObjectId();
const token = signToken(userId, 'Quota User');

const summarize = async () => {
	const note = await Note.create({ user: userId, title: 'Trip plan', description: 'Pack bags' });
	return request(app).post(`/api/notes/summarize/${note.id}`).set('auth-token', token);
};
const used = async () => (await SummaryUsage.findOne({ user: userId }))?.count ?? 0;

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	create.mockReset();
});

describe('daily summary count', () => {
	it.each<[string, AiReply, number]>([
		['refuses the note', { stop_reason: 'refusal', content: [] }, 422],
		['answers without text', { stop_reason: 'end_turn', content: [] }, 502],
	])('goes up when the AI %s', async (_case, reply, status) => {
		create.mockResolvedValue(reply);
		expect((await summarize()).status).toBe(status);
		expect(await used()).toBe(1);
	});

	it.each([
		['is busy', () => Object.assign(new Error('busy'), { status: 529 }), 503],
		['limits our requests', () => Object.assign(new Error('slow down'), { status: 429 }), 503],
		['can not be reached', () => new Anthropic.APIConnectionError({ message: 'no network' }), 503],
		['rejects our request', () => Object.assign(new Error('bad request'), { status: 400 }), 502],
	])('stays the same when the AI service %s', async (_case, error, status) => {
		create.mockRejectedValue(error());
		expect((await summarize()).status).toBe(status);
		expect(await used()).toBe(0);
	});
});
