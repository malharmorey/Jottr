import type { Message, TextBlock } from '@anthropic-ai/sdk/resources/messages';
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

export type AiReply = {
	stop_reason: Message['stop_reason'];
	content: Pick<TextBlock, 'type' | 'text'>[];
};

export type SignupFields = { name: string; email: string; password: string };

// A missing part gives undefined, and a missing or broken list throws
export const successOf = (reply: AnyReply): unknown => fieldOf(reply, 'success');
export const messageOf = (reply: AnyReply): unknown => fieldOf(reply, 'message');
export const summaryOf = (reply: AnyReply): unknown => fieldOf(reply, 'summary');
export const nextCursorOf = (reply: AnyReply): unknown => fieldOf(reply, 'nextCursor');
export const errorsOf = (reply: AnyReply) => recordsIn(fieldOf(reply, 'errors'));
export const notesOf = (reply: AnyReply) => recordsIn(fieldOf(reply, 'notes'));
export const noteOf = (reply: AnyReply): Record<string, unknown> => {
	const note = fieldOf(reply, 'note');
	return isRecord(note) ? note : {};
};
