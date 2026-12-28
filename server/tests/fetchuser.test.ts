import jwt from 'jsonwebtoken';
import { requireEnv } from '../lib/env.ts';
import type { AuthFailure } from '../lib/wire.ts';
import fetchuser from '../middleware/fetchuser.ts';
import { signToken } from './replies.ts';

type FakeRequest = Parameters<typeof fetchuser>[0];

type Outcome =
	| { req: FakeRequest; nextCalled: true; statusCode?: undefined; body?: undefined }
	| { req: FakeRequest; nextCalled: false; statusCode: number; body: AuthFailure };

// jwt.verify's callback is async, so the middleware outcome is wrapped in a promise
const runFetchuser = (token: string | undefined) =>
	new Promise<Outcome>((resolve) => {
		const req: FakeRequest = { header: (name) => (name === 'auth-token' ? token : undefined) };
		const res = {
			statusCode: 0,
			status(code: number) {
				this.statusCode = code;
				return this;
			},
			send(body: AuthFailure) {
				resolve({ req, statusCode: this.statusCode, body, nextCalled: false });
			},
		};
		fetchuser(req, res, () => resolve({ req, nextCalled: true }));
	});

describe('fetchuser', () => {
	const user = { id: '507f191e810c19729de860ea', name: 'Test User' };

	it('decodes a valid token onto req.user and calls next', async () => {
		const token = signToken(user.id, user.name);
		const result = await runFetchuser(token);
		expect(result.nextCalled).toBe(true);
		expect(result.req.user).toEqual(user);
	});

	it('rejects a missing token with 401', async () => {
		const result = await runFetchuser(undefined);
		expect(result.statusCode).toBe(401);
		expect(result.body?.success).toBe(false);
	});

	it('rejects a token signed with the wrong secret', async () => {
		const token = jwt.sign({ user }, 'some-other-secret', { algorithm: 'HS256' });
		const result = await runFetchuser(token);
		expect(result.statusCode).toBe(401);
	});

	it('rejects a garbage token', async () => {
		const result = await runFetchuser('not-a-jwt');
		expect(result.statusCode).toBe(401);
	});

	it('rejects an expired token', async () => {
		const token = jwt.sign({ user }, requireEnv('JWT_SECRET_KEY'), {
			algorithm: 'HS256',
			expiresIn: -10,
		});
		const result = await runFetchuser(token);
		expect(result.statusCode).toBe(401);
	});

	it.each([
		[{}],
		[{ user: null }],
		[{ user: 'text' }],
		[{ user: { name: 'No id' } }],
		[{ user: { id: 5 } }],
	])('rejects a signed token without a real user: %j', async (payload) => {
		const token = jwt.sign(payload, requireEnv('JWT_SECRET_KEY'), { algorithm: 'HS256' });
		const result = await runFetchuser(token);
		expect(result.nextCalled).toBe(false);
		expect(result.statusCode).toBe(401);
	});
});
