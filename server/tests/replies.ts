import type { Message, TextBlock } from '@anthropic-ai/sdk/resources/messages';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import { requireEnv } from '../lib/env.ts';
import { isRecord } from '../lib/guards.ts';

type AnyReply = { body: unknown };

const fieldOf = ({ body }: AnyReply, field: string): unknown =>
	isRecord(body) ? body[field] : undefined;

const isUnknownArray = (value: unknown): value is unknown[] => Array.isArray(value);

const recordsIn = (value: unknown): Record<string, unknown>[] => {
	if (!isUnknownArray(value) || !value.every(isRecord)) {
		throw new Error(`Not a list of records: ${JSON.stringify(value)}`);
	}
	return value;
};

// The parts of an AI reply that the app reads
export type AiReply = {
	stop_reason: Message['stop_reason'];
	content: Pick<TextBlock, 'type' | 'text'>[];
};

export type SignupFields = { name: string; email: string; password: string };

// The parts of a reply that the tests look at. A missing part is undefined, and a missing or
// broken list throws, so a test that needs it fails.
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
