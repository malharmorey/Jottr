import mongoose from 'mongoose';
import { reserveSummary, refundSummary } from '../lib/quota.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';

const newUser = () => new mongoose.Types.ObjectId();
const reserve = async (user: mongoose.Types.ObjectId, times: number) => {
	const grants: boolean[] = [];
	for (let i = 0; i < times; i++) grants.push(await reserveSummary(user));
	return grants;
};

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);
afterEach(() => vi.useRealTimers());

describe('summary quota', () => {
	it('grants exactly 5 of 6 requests at the same time', async () => {
		// five users, because one alone does not always hit the moment
		await Promise.all(
			Array.from({ length: 5 }, async () => {
				const user = newUser();
				const grants = await Promise.all(Array.from({ length: 6 }, () => reserveSummary(user)));
				expect(grants.filter(Boolean)).toHaveLength(5);
			})
		);
	});

	it('tracks users independently', async () => {
		await reserve(newUser(), 5);
		expect(await reserveSummary(newUser())).toBe(true);
	});

	it('never gives extra summaries for a second refund', async () => {
		const user = newUser();
		await reserveSummary(user);
		await refundSummary(user);
		await refundSummary(user);
		expect(await reserve(user, 6)).toEqual([true, true, true, true, true, false]);
	});

	it('starts again on the next UTC day', async () => {
		const user = newUser();
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T23:59:00Z') });
		expect((await reserve(user, 6)).at(-1)).toBe(false);
		vi.setSystemTime(new Date('2026-12-29T00:01:00Z'));
		expect(await reserveSummary(user)).toBe(true);
	});
});
