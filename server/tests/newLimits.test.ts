import { once } from 'node:events';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, disconnectTestDb } from './db.ts';
import { loginOf } from './loginOf.ts';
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
	// good logins never count
	for (let i = 0; i < 11; i++) {
		expect(await login('asha@jottr.app', 'Correct@123')).toEqual({ status: 200, slow: false });
	}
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
	const change = async (user: string, method: 'patch' | 'delete') => {
		const path = method === 'delete' ? 'deletenote' : 'updatenote';
		return request(app)
			[method](`/api/notes/${path}/${id}`)
			.set('Cookie', await loginOf(user))
			.send({ title: 'New title', description: 'New text' });
	};
	for (let i = 0; i < 15; i++) {
		for (const method of ['patch', 'delete'] as const) {
			expect((await change('a'.repeat(24), method)).status).toBe(404);
		}
	}
	expect((await change('a'.repeat(24), 'patch')).status).toBe(429);
	expect((await change('b'.repeat(24), 'delete')).status).toBe(404);
});

it('counts a signup also when the visitor closes the connection early', async () => {
	const server = app.listen(0);
	// long enough to read the request, too short to hash the password
	server.on('request', (_req, res) => setTimeout(() => res.socket?.destroy(), 15));
	await once(server, 'listening');
	const address = server.address();
	const port = typeof address === 'object' ? address?.port : undefined;
	const signUpAndLeave = async (i: number) => {
		const body = { name: 'Asha', email: `leave${i}@jottr.app`, password: 'Sup3r@secret' };
		await fetch(`http://localhost:${port}/api/auth/createUser`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Forwarded-For': '203.0.113.9',
				Origin: process.env['CLIENT_ORIGIN'] ?? '',
			},
			body: JSON.stringify(body),
		}).catch(() => {});
	};
	for (let i = 0; i < 8; i++) await signUpAndLeave(i);
	const accounts = () => User.countDocuments({ email: /^leave/ });
	await expect.poll(accounts, { timeout: 3_000 }).toBe(5);
	await new Promise((resolve) => server.close(resolve));
	expect(await accounts()).toBe(5);
});

it('does not believe a visitor address without the proxy secret', async () => {
	const left = async (visitor: string) => {
		const res = await request(app)
			.post('/api/notes/search')
			.set('X-Forwarded-For', '203.0.113.77')
			.set('X-Nf-Client-Connection-Ip', visitor);
		return /remaining=(\d+)/.exec(String(res.headers['ratelimit']))?.[1];
	};
	expect(await left('198.51.100.1')).toBe('29');
	expect(await left('198.51.100.2')).toBe('28');
});
