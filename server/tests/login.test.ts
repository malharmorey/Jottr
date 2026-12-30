import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import supertest from 'supertest';
import app from '../app.ts';
import Session from '../models/Session.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf, signToken } from './replies.ts';

const PASSWORD = 'Sup3r@secret';
const anyId: unknown = expect.any(String);
const ASHA = { success: true, user: { id: anyId, name: 'Asha' } };

// One browser: it keeps its cookie between requests
const browser = () => supertest.agent(app).set('Origin', process.env['CLIENT_ORIGIN'] ?? '');
type Browser = ReturnType<typeof browser>;

const logIn = (from: Browser) =>
	from.post('/api/auth/login').send({ email: 'asha@jottr.app', password: PASSWORD });
const me = (from: Browser) => from.get('/api/auth/me');
const cookieOf = (res: { headers: Record<string, unknown> }) =>
	String(res.headers['set-cookie']).split(';')[0] ?? '';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	const password = await bcrypt.hash(PASSWORD, 4);
	await User.create({ name: 'Asha', email: 'asha@jottr.app', password });
});
afterEach(() => vi.restoreAllMocks());

describe('login', () => {
	it('keeps the user logged in without a token in the page', async () => {
		const laptop = browser();
		const res = await logIn(laptop);
		expect(res.status).toBe(200);
		expect(res.body).toMatchObject(ASHA);
		expect(res.headers['set-cookie']).toEqual([expect.stringMatching(/^id=[\w-]{43}; .*HttpOnly/)]);
		const known = await me(laptop);
		expect(known.body).toEqual(ASHA);
		expect((await laptop.get('/api/notes/getallnotes')).status).toBe(200);
	});

	it('gives a new secret at each login, and the old one stops', async () => {
		const laptop = browser();
		const first = cookieOf(await logIn(laptop));
		const second = cookieOf(await logIn(laptop));
		expect(second).not.toBe(first);
		expect((await browser().get('/api/auth/me').set('Cookie', first)).status).toBe(401);
		expect(await Session.countDocuments()).toBe(1);
	});

	it('logs a new account in at once', async () => {
		const phone = browser();
		const res = await phone
			.post('/api/auth/createUser')
			.send({ name: 'Ravi', email: 'ravi@jottr.app', password: PASSWORD });
		expect(res.status).toBe(200);
		expect((await me(phone)).body).toMatchObject({ user: { name: 'Ravi' } });
	});

	it('sets no cookie when the password is wrong', async () => {
		const laptop = browser();
		const res = await laptop
			.post('/api/auth/login')
			.send({ email: 'asha@jottr.app', password: 'Wrong@123' });
		expect(res.status).toBe(400);
		expect(res.headers['set-cookie']).toBeUndefined();
	});
});

describe('logout', () => {
	it('ends only the login of this device', async () => {
		const [laptop, phone] = [browser(), browser()];
		const cookie = cookieOf(await logIn(laptop));
		await logIn(phone);
		const res = await laptop.post('/api/auth/logout');
		expect(res.status).toBe(200);
		expect(cookieOf(res)).toBe('id=');
		expect((await browser().get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
		expect((await me(phone)).status).toBe(200);
	});

	it('is fine two times and without a login', async () => {
		expect((await browser().post('/api/auth/logout')).status).toBe(200);
	});

	it('says so when the database does not answer', async () => {
		const laptop = browser();
		await logIn(laptop);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(Session, 'deleteOne').mockRejectedValue(new Error('down'));
		const res = await laptop.post('/api/auth/logout');
		expect(res.status).toBe(500);
		expect(cookieOf(res)).toBe('id=');
	});
});

describe('a request without a valid login', () => {
	it('gets 401 and keeps the cookie as it is', async () => {
		const res = await browser()
			.get('/api/auth/me')
			.set('Cookie', `id=${'x'.repeat(43)}`);
		expect(res.status).toBe(401);
		expect(messageOf(res)).toBe('Please log in again');
		expect(res.headers['set-cookie']).toBeUndefined();
	});

	it('gets 401 when the account does not exist any more', async () => {
		const laptop = browser();
		await logIn(laptop);
		await User.deleteMany({});
		expect((await me(laptop)).status).toBe(401);
	});

	it('gets 500, not 401, when the database does not answer', async () => {
		const laptop = browser();
		await logIn(laptop);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(Session, 'findOne').mockImplementation(() => {
			throw new Error('down');
		});
		expect((await me(laptop)).status).toBe(500);
	});

	it('can still use the login of the old client for now', async () => {
		const id = new mongoose.Types.ObjectId();
		const old = await browser()
			.get('/api/notes/getallnotes')
			.set('auth-token', signToken(id, 'Old'));
		expect(old.status).toBe(200);
		const both = await browser()
			.get('/api/notes/getallnotes')
			.set('auth-token', signToken(id, 'Old'))
			.set('Cookie', `id=${'x'.repeat(43)}`);
		expect(both.status).toBe(401);
	});
});
