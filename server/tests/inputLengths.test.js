import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import User from '../models/User.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.js';

// bcrypt is slow by design. A signup that cannot succeed must fail before the hash runs.

const signup = (overrides) =>
	request(app)
		.post('/api/auth/createUser')
		.send({ name: 'Test User', email: 'new@jottr.app', password: 'Sup3r@secret', ...overrides });

let hash;

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	hash = vi.spyOn(bcrypt, 'hash');
});
afterEach(() => vi.restoreAllMocks());

describe('signup length checks', () => {
	it.each([
		['51 letters', 'N'.repeat(51)],
		// 30 emoji are 60 characters for the database
		['30 emoji', '😀'.repeat(30)],
	])('refuses a name of %s before the hash', async (_case, name) => {
		const res = await signup({ name });
		expect(res.status).toBe(400);
		expect(res.body.message).toBe('name is too long');
		expect(hash).not.toHaveBeenCalled();
	});

	it('accepts a name of exactly 50 letters', async () => {
		const res = await signup({ name: 'N'.repeat(50) });
		expect(res.status).toBe(200);
		expect(hash).toHaveBeenCalledTimes(1);
	});

	it('checks the password length before it looks up the email', async () => {
		await User.create({ name: 'Known User', email: 'known@jottr.app', password: 'hash' });
		const res = await signup({ email: 'known@jottr.app', password: 'Aa1@' + 'x'.repeat(70) });
		expect(res.status).toBe(400);
		expect(res.body.message).toMatch(/72 characters or fewer/);
	});

	it('lists every problem when a long name comes with a bad email', async () => {
		const res = await signup({ name: 'N'.repeat(51), email: 'not-an-email' });
		expect(res.status).toBe(400);
		expect(res.body.errors.map((e) => e.msg)).toEqual(['name is too long', 'Enter a valid email']);
	});
});
