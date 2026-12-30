import mongoose from 'mongoose';
import { endSession, findSession, startSession } from '../lib/sessions.ts';
import Session from '../models/Session.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';

const START = new Date('2026-12-30T10:00:00Z');
const after = (minutes: number) => vi.setSystemTime(START.getTime() + minutes * 60_000);
const newUser = () => new mongoose.Types.ObjectId().toString();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	vi.useFakeTimers({ toFake: ['Date'], now: START });
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('a login', () => {
	it('finds its user, and the database does not hold the secret', async () => {
		const user = newUser();
		const token = await startSession(user);
		expect(token).toMatch(/^[\w-]{43}$/);
		expect(await findSession(token)).toBe(user);
		expect(JSON.stringify(await Session.find().lean())).not.toContain(token);
	});

	it.each([
		[89, true],
		[90, false],
	])('after %i minutes without activity: still valid is %s', async (minutes, valid) => {
		const user = newUser();
		const token = await startSession(user);
		after(minutes);
		expect(await findSession(token)).toBe(valid ? user : null);
	});

	it('starts the 90 minutes again with each activity', async () => {
		const user = newUser();
		const token = await startSession(user);
		after(60);
		await findSession(token);
		after(149);
		expect(await findSession(token)).toBe(user);
		after(149 + 90);
		expect(await findSession(token)).toBeNull();
	});

	it('ends after 24 hours, also with activity', async () => {
		const token = await startSession(newUser());
		for (let hour = 1; hour < 24; hour++) {
			after(hour * 60);
			expect(await findSession(token)).not.toBeNull();
		}
		after(24 * 60);
		expect(await findSession(token)).toBeNull();
	});

	it('writes to the database at most one time in a minute', async () => {
		const token = await startSession(newUser());
		const write = vi.spyOn(Session, 'updateOne');
		await findSession(token);
		expect(write).not.toHaveBeenCalled();
		after(2);
		await findSession(token);
		await findSession(token);
		expect(write).toHaveBeenCalledTimes(1);
	});

	it('does not come back when a request runs at the same time as the logout', async () => {
		for (let round = 0; round < 20; round++) {
			vi.setSystemTime(START);
			const token = await startSession(newUser());
			after(5);
			await Promise.all([findSession(token), endSession(token)]);
		}
		expect(await Session.countDocuments()).toBe(0);
	});

	it('works on several devices, and a logout ends only one', async () => {
		const user = newUser();
		const [laptop, phone] = [await startSession(user), await startSession(user)];
		await endSession(laptop);
		expect(await findSession(laptop)).toBeNull();
		expect(await findSession(phone)).toBe(user);
	});

	it('keeps the 10 last used logins of a user, and all logins of others', async () => {
		const [user, other] = [newUser(), newUser()];
		const otherToken = await startSession(other);
		const tokens: string[] = [];
		for (let i = 0; i < 11; i++) {
			after(i);
			tokens.push(await startSession(user));
		}
		const alive = await Promise.all(tokens.map((token) => findSession(token)));
		expect(alive).toEqual([null, ...Array.from({ length: 10 }, () => user)]);
		expect(await findSession(otherToken)).toBe(other);
	});

	it('is found fast by user', () => {
		expect(Session.schema.indexes()).toContainEqual([
			{ user: 1, expiresAt: -1 },
			expect.anything(),
		]);
	});

	it('is deleted by the database after its end', () => {
		expect(Session.schema.indexes()).toContainEqual([
			{ expiresAt: 1 },
			expect.objectContaining({ expireAfterSeconds: 0 }),
		]);
	});
});
