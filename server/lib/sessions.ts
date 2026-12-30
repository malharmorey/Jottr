import { createHash, randomBytes } from 'node:crypto';
import Session from '../models/Session.ts';
import type { UserId } from '../models/User.ts';
import { MAX_AGE } from './sessionCookie.ts';

const MINUTE = 60_000;
const IDLE = 90 * MINUTE;
const MAX_LOGINS = 10;

const hashOf = (token: string) => createHash('sha256').update(token).digest('base64url');

const nextEnd = (startedAt: Date) =>
	new Date(Math.min(Date.now() + IDLE, startedAt.getTime() + MAX_AGE));

export const startSession = async (user: UserId): Promise<string> => {
	const token = randomBytes(32).toString('base64url');
	const startedAt = new Date();
	await Session.create({ _id: hashOf(token), user, startedAt, expiresAt: nextEnd(startedAt) });
	const unused = await Session.find({ user }).sort({ expiresAt: -1 }).skip(MAX_LOGINS);
	if (unused.length) await Session.deleteMany({ _id: { $in: unused.map(({ _id }) => _id) } });
	return token;
};

export const findSession = async (token: string): Promise<string | null> => {
	const now = new Date();
	// MongoDB deletes old records some time later, so the date counts
	const session = await Session.findOne({ _id: hashOf(token), expiresAt: { $gt: now } });
	if (!session) return null;
	const expiresAt = nextEnd(session.startedAt);
	if (expiresAt.getTime() - session.expiresAt.getTime() >= MINUTE) {
		await Session.updateOne({ _id: session._id, expiresAt: { $gt: now } }, { $set: { expiresAt } });
	}
	return session.user.toString();
};

export const endSession = async (token: string): Promise<void> => {
	await Session.deleteOne({ _id: hashOf(token) });
};
