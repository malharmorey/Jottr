import jwt from 'jsonwebtoken';
import { requireEnv } from '../lib/env.ts';
import { isRecord } from '../lib/guards.ts';
import type { AuthFailure } from '../lib/wire.ts';

export type AuthUser = { id: string; name?: string };

declare module 'express-serve-static-core' {
	interface Request {
		// only the routes behind fetchuser have it
		user?: AuthUser;
	}
}

const JWT_SECRET = requireEnv('JWT_SECRET_KEY');

const readUser = (payload: unknown): AuthUser | null => {
	const user = isRecord(payload) ? payload['user'] : undefined;
	if (!isRecord(user) || typeof user['id'] !== 'string') return null;
	return typeof user['name'] === 'string'
		? { id: user['id'], name: user['name'] }
		: { id: user['id'] };
};

// The parts of a request and a reply that fetchuser needs
type AuthRequest = { header(name: string): string | undefined; user?: AuthUser };
type AuthResponse = { status(code: number): { send(body: AuthFailure): unknown } };

// Fetching userId from auth-token send by user
const fetchuser = (req: AuthRequest, res: AuthResponse, next: () => void) => {
	const token = req.header('auth-token');
	if (!token) {
		return res.status(401).send({ success: false, errors: 'Invalid Token' });
	}

	try {
		// Authenticating auth-token and fetching userId from it
		jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }, (err, payload: unknown) => {
			const user = err ? null : readUser(payload);
			if (!user) {
				return res.status(401).send({
					success: false,
					errors: 'User is not authenticated to perform this task',
				});
			} else {
				req.user = user;
				next();
			}
		});
	} catch {
		res.status(403).send({ success: false, errors: 'Invalid user' });
	}
};

export default fetchuser;
