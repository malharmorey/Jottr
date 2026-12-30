import request from './request.ts';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf } from './replies.ts';

const signup = (email: string) =>
	request(app)
		.post('/api/auth/createUser')
		.send({ name: 'Case User', email, password: 'Sup3r@secret' });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('one account for each email', () => {
	it('stores the email in lower case and logs in with any capitals', async () => {
		expect((await signup('Asha@Jottr.App')).status).toBe(200);
		expect((await User.findOne().orFail()).email).toBe('asha@jottr.app');

		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: 'ASHA@jottr.app', password: 'Sup3r@secret' });
		expect(res.status).toBe(200);
	});

	it('refuses the same email with other capitals', async () => {
		await signup('asha@jottr.app');
		const res = await signup('Asha@jottr.app');
		expect(res.status).toBe(400);
		expect(messageOf(res)).toMatch(/already in use/i);
	});

	it('makes one account when two signups arrive together', async () => {
		const replies = await Promise.all([signup('two@jottr.app'), signup('two@jottr.app')]);
		expect(replies.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 400]);
		const refused = replies.find((r) => r.status === 400);
		expect(messageOf({ body: refused?.body })).toMatch(/already in use/i);
		expect(await User.countDocuments()).toBe(1);
	});
});
