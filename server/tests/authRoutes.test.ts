import request from './request.ts';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { errorsOf, messageOf, notesOf, type SignupFields } from './replies.ts';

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

it('gives the same user the same notes after signup and after a later login', async () => {
	const laptop = request(app);
	await laptop
		.post('/api/auth/createUser')
		.send({ name: 'Test User', email: 'test@jottr.app', password: 'Sup3r@secret' });
	const added = await laptop
		.post('/api/notes/addnote')
		.send({ title: 'First note', description: 'Written after signup' });
	expect(added.status).toBe(200);

	const phone = request(app);
	await phone.post('/api/auth/login').send({ email: 'test@jottr.app', password: 'Sup3r@secret' });
	const list = await phone.get('/api/notes/getallnotes');
	expect(notesOf(list).map((n) => n.title)).toEqual(['First note']);
});

describe('POST /api/auth/createUser', () => {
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
});

describe('POST /api/auth/login', () => {
	it('rejects a wrong password', async () => {
		await createUserDirectly('wrongpw@jottr.app');
		const res = await login('wrongpw@jottr.app', 'Wrong@secret1');
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('Incorrect email or password');
	});

	it('rejects a login without a password', async () => {
		const res = await request(app).post('/api/auth/login').send({ email: 'login@jottr.app' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e['msg'] === 'Password can not be blank')).toBe(true);
	});
});
