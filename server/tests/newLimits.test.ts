import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, disconnectTestDb } from './db.ts';
import { signToken } from './replies.ts';
import request from './request.ts';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);

const from = (address: string, path: string, body: object) =>
	request(app).post(path).set('X-Forwarded-For', address).send(body);

it('stops an address after 20 failed signups, but nobody else', async () => {
	const fail = (address: string) => from(address, '/api/auth/createUser', { name: 'x' });
	for (let i = 0; i < 20; i++) expect((await fail('203.0.113.1')).status).toBe(400);
	expect((await fail('203.0.113.1')).status).toBe(429);
	expect((await fail('203.0.113.2')).status).toBe(400);
});

it('slows down many wrong passwords for one account, but never locks it', async () => {
	const password = await bcrypt.hash('Correct@123', 4);
	await User.create({ name: 'Asha', email: 'asha@jottr.app', password });
	let computer = 0;
	const login = async (email: string, word: string) => {
		const start = performance.now();
		const { status } = await from(`198.51.100.${++computer}`, '/api/auth/login', {
			email,
			password: word,
		});
		return { status, slow: performance.now() - start > 1900 };
	};
	for (let i = 0; i < 10; i++) {
		expect(await login('asha@jottr.app', 'Wrong@123')).toEqual({ status: 400, slow: false });
	}
	const [right, capitals, other] = await Promise.all([
		login('asha@jottr.app', 'Correct@123'),
		login('ASHA@jottr.app', 'Wrong@123'),
		login('ravi@jottr.app', 'Wrong@123'),
	]);
	expect(right).toEqual({ status: 200, slow: true });
	expect(capitals).toEqual({ status: 400, slow: true });
	expect(other).toEqual({ status: 400, slow: false });
});

it('stops a user after 30 changes in a minute, but not other users', async () => {
	const id = new mongoose.Types.ObjectId().toString();
	const change = (user: string, method: 'patch' | 'delete') => {
		const path = method === 'patch' ? 'updatenote' : 'deletenote';
		return request(app)
			[method](`/api/notes/${path}/${id}`)
			.set('auth-token', signToken(user, 'Asha'))
			.send({ title: 'New title' });
	};
	for (let i = 0; i < 30; i++) {
		expect((await change('a'.repeat(24), i % 2 ? 'patch' : 'delete')).status).toBe(404);
	}
	expect((await change('a'.repeat(24), 'patch')).status).toBe(429);
	expect((await change('b'.repeat(24), 'delete')).status).toBe(404);
});
