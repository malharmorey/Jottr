import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { authTokenOf, errorsOf, messageOf, successOf, type SignupFields } from './replies.ts';

const signup = (overrides: Partial<SignupFields> = {}) =>
	request(app)
		.post('/api/auth/createUser')
		.send({ name: 'Test User', email: 'test@jottr.app', password: 'Sup3r@secret', ...overrides });

const login = (email: string, password: string) =>
	request(app).post('/api/auth/login').send({ email, password });

const createUserDirectly = async (email: string, password = 'Sup3r@secret') => {
	const hash = await bcrypt.hash(password, 10);
	return User.create({ name: 'Direct User', email, password: hash });
};

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('POST /api/auth/createUser', () => {
	it('signs up a new user and returns an auth token', async () => {
		const res = await signup();
		expect(res.status).toBe(200);
		expect(successOf(res)).toBe(true);
		expect(authTokenOf(res)).toBeDefined();
	});

	it('refuses a duplicate email', async () => {
		await signup();
		const res = await signup();
		expect(res.status).toBe(400);
		expect(messageOf(res)).toMatch(/already in use/i);
	});

	it('rejects a weak password with the validator message', async () => {
		const res = await signup({ password: 'weakpass' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => /1 lowerCase, 1 upperCase/.test(String(e['msg'])))).toBe(true);
	});

	it('does not send the rejected password back', async () => {
		const res = await signup({ password: 'weakpass' });
		expect(res.status).toBe(400);
		expect(res.text).not.toContain('weakpass');
	});

	it('rejects an invalid email', async () => {
		const res = await signup({ email: 'not-an-email' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e['msg'] === 'Enter a valid email')).toBe(true);
	});

	it('rejects a password over 72 bytes', async () => {
		const res = await signup({ password: 'Aa1@' + 'x'.repeat(70) });
		expect(res.status).toBe(400);
		expect(messageOf(res)).toMatch(/72 characters or fewer/);
	});

	it('surfaces a mongoose maxlength failure as a readable 400', async () => {
		const res = await signup({ name: 'N'.repeat(60) });
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('name is too long');
	});
});

describe('POST /api/auth/login', () => {
	it('logs in with correct credentials', async () => {
		await createUserDirectly('login@jottr.app');
		const res = await login('login@jottr.app', 'Sup3r@secret');
		expect(res.status).toBe(200);
		expect(authTokenOf(res)).toBeDefined();
	});

	it('rejects a wrong password', async () => {
		await createUserDirectly('wrongpw@jottr.app');
		const res = await login('wrongpw@jottr.app', 'Wrong@secret1');
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('Incorrect email or password');
	});

	it('rejects an unknown email', async () => {
		const res = await login('nobody@jottr.app', 'Sup3r@secret');
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('Incorrect email or password');
	});

	it('rejects a login without a password', async () => {
		const res = await request(app).post('/api/auth/login').send({ email: 'login@jottr.app' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e['msg'] === 'Password can not be blank')).toBe(true);
	});
});
