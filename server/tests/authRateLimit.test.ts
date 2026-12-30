import request from './request.ts';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, disconnectTestDb } from './db.ts';
import { messageOf } from './replies.ts';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);

describe('auth rate limits', () => {
	it('blocks a login after 5 failures from the same address, but nobody else', async () => {
		const hash = await bcrypt.hash('Correct@123', 4);
		await User.create({ name: 'Limit User', email: 'limit@jottr.app', password: hash });
		const login = (password: string, from: string) =>
			request(app)
				.post('/api/auth/login')
				.set('X-Forwarded-For', from)
				.send({ email: 'limit@jottr.app', password });

		for (let i = 0; i < 5; i++) {
			expect((await login('Correct@123', '203.0.113.1')).status).toBe(200);
		}
		for (let i = 0; i < 5; i++) {
			expect((await login('Wrong@123', '203.0.113.1')).status).toBe(400);
		}
		const blocked = await login('Correct@123', '203.0.113.1');
		expect(blocked.status).toBe(429);
		expect(messageOf(blocked)).toMatch(/try again in 15 minutes/);

		// only the last address is from our own proxy
		expect((await login('Correct@123', '198.51.100.7, 203.0.113.1')).status).toBe(429);
		expect((await login('Correct@123', '203.0.113.2')).status).toBe(200);
	});

	it('blocks the 6th successful signup of the day', async () => {
		for (let i = 0; i < 5; i++) {
			const res = await request(app)
				.post('/api/auth/createUser')
				.send({ name: 'Signup User', email: `many${i}@jottr.app`, password: 'Sup3r@secret' });
			expect(res.status).toBe(200);
		}

		const blocked = await request(app)
			.post('/api/auth/createUser')
			.send({ name: 'Signup User', email: 'many5@jottr.app', password: 'Sup3r@secret' });
		expect(blocked.status).toBe(429);
		expect(messageOf(blocked)).toMatch(/Daily signup limit/);
	});
});

it.each([
	['search', '/api/notes/search', 30],
	['summarize', '/api/notes/summarize/x', 20],
])('%s stops after too many requests', async (_name, path, limit) => {
	const statuses: number[] = [];
	for (let i = 0; i <= limit; i++) statuses.push((await request(app).post(path)).status);
	expect(statuses).toEqual([...Array.from({ length: limit }, () => 401), 429]);
});
