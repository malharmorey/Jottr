import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.ts';
import User from '../models/User.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';

const login = (email: string, password: string) =>
	request(app).post('/api/auth/login').send({ email, password });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);
afterEach(() => vi.restoreAllMocks());

describe('failed login', () => {
	it('gives the same reply and does the same work for both causes', async () => {
		await User.create({
			name: 'Known User',
			email: 'known@jottr.app',
			password: await bcrypt.hash('Sup3r@secret', 10),
		});
		const compare = vi.spyOn(bcrypt, 'compare');

		const wrongPassword = await login('known@jottr.app', 'Wrong@secret1');
		const unknownEmail = await login('nobody@jottr.app', 'Wrong@secret1');

		expect(unknownEmail.status).toBe(wrongPassword.status);
		const unknownEmailBody: unknown = unknownEmail.body;
		const wrongPasswordBody: unknown = wrongPassword.body;
		expect(unknownEmailBody).toEqual(wrongPasswordBody);
		expect(compare).toHaveBeenCalledTimes(2);
		// a cheaper hash for the unknown email would answer faster
		expect(compare.mock.calls.map(([, hash]) => bcrypt.getRounds(hash))).toEqual([10, 10]);
	});
});
