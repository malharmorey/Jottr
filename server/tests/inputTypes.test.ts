import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { errorsOf, signToken } from './replies.ts';

// JSON can carry arrays, objects and numbers. Each body field accepts only text.

const userId = new mongoose.Types.ObjectId();
const token = signToken(userId, 'Types User');
const notText: [string, unknown][] = [
	['a list', ['long enough', 'long enough']],
	['an object', { _id: 'long enough' }],
	['a number', 1234567],
];

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('auth fields accept only text', () => {
	const signup = (overrides: { name?: unknown; email?: unknown; password?: unknown }) =>
		request(app)
			.post('/api/auth/createUser')
			.send({ name: 'Test User', email: 'new@jottr.app', password: 'Sup3r@secret', ...overrides });

	it('does not show if a list of emails contains a registered one', async () => {
		await User.create({ name: 'Known User', email: 'known@jottr.app', password: 'hash' });
		const res = await signup({ email: ['known@jottr.app', 'other@jottr.app'] });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.msg === 'Enter a valid email')).toBe(true);
	});

	it.each(notText)('refuses a signup name that is %s', async (_type, name) => {
		const res = await signup({ name });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === 'name')).toBe(true);
		expect(await User.countDocuments()).toBe(0);
	});

	it('refuses a signup password that is a list', async () => {
		const res = await signup({ password: ['Sup3r@secret'] });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === 'password')).toBe(true);
	});

	it('refuses a login email that is a list', async () => {
		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: ['known@jottr.app'], password: 'Sup3r@secret' });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === 'email')).toBe(true);
	});

	it('refuses a login password that is an object', async () => {
		await User.create({ name: 'Known User', email: 'known@jottr.app', password: 'hash' });
		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: 'known@jottr.app', password: { a: 1 } });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === 'password')).toBe(true);
	});
});

describe('note fields accept only text', () => {
	const valid = { title: 'Trip plan', description: 'Pack bags and book', tag: 'Travel' };
	const fields = ['title', 'description', 'tag'] as const;
	const cases = fields.flatMap((field) =>
		notText.map(([type, value]) => [field, type, value] as const)
	);

	it.each(cases)('addnote refuses a %s that is %s', async (field, _type, value) => {
		const res = await request(app)
			.post('/api/notes/addnote')
			.set('auth-token', token)
			.send({ ...valid, [field]: value });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === field)).toBe(true);
		expect(await Note.countDocuments()).toBe(0);
	});

	it.each(cases)('updatenote refuses a %s that is %s', async (field, _type, value) => {
		const note = await Note.create({ user: userId, ...valid });
		const res = await request(app)
			.put(`/api/notes/updatenote/${note.id}`)
			.set('auth-token', token)
			.send({ ...valid, [field]: value });
		expect(res.status).toBe(400);
		expect(errorsOf(res).some((e) => e.path === field)).toBe(true);
		expect((await Note.findById(note.id).orFail())[field]).toBe(valid[field]);
	});

	it('updates an old note that has no tag', async () => {
		const note = await Note.create({ user: userId, ...valid, tag: null });
		const res = await request(app)
			.put(`/api/notes/updatenote/${note.id}`)
			.set('auth-token', token)
			.send({ ...valid, tag: null });
		expect(res.status).toBe(200);
	});
});
