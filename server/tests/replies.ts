import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import { requireEnv } from '../lib/env.ts';
import { isRecord } from '../lib/guards.ts';

type AnyReply = { body: unknown };

const fieldOf = ({ body }: AnyReply, field: string): unknown =>
	isRecord(body) ? body[field] : undefined;

const recordsIn = (value: unknown): Record<string, unknown>[] =>
	Array.isArray(value) ? value.filter(isRecord) : [];

// The parts of a reply that the tests look at. A missing part is undefined or an empty list,
// so a test that needs it fails.
export const successOf = (reply: AnyReply): unknown => fieldOf(reply, 'success');
export const messageOf = (reply: AnyReply): unknown => fieldOf(reply, 'message');
export const authTokenOf = (reply: AnyReply): unknown => fieldOf(reply, 'authToken');
export const summaryOf = (reply: AnyReply): unknown => fieldOf(reply, 'summary');
export const nextCursorOf = (reply: AnyReply): unknown => fieldOf(reply, 'nextCursor');
export const errorsOf = (reply: AnyReply) => recordsIn(fieldOf(reply, 'errors'));
export const notesOf = (reply: AnyReply) => recordsIn(fieldOf(reply, 'notes'));
export const noteOf = (reply: AnyReply): Record<string, unknown> => {
	const note = fieldOf(reply, 'note');
	return isRecord(note) ? note : {};
};

// A login token as the server makes it
export const signToken = (id: Types.ObjectId | string, name: string): string =>
	jwt.sign({ user: { id: id.toString(), name } }, requireEnv('JWT_SECRET_KEY'), {
		algorithm: 'HS256',
	});
