import { isRecord, isUnknownArray } from '../lib/guards';
import type { AddNoteReply, NoteDto, NotesPageReply, SummaryReply, UserDto } from './wire';

export type Note = Pick<NoteDto, '_id' | 'title' | 'description' | 'tag'> & { date: number };

export type NotesPage = Pick<NotesPageReply, 'nextCursor'> & { notes: Note[] };

type Body = Record<string, unknown>;

const readText = (body: Body, field: string): string => {
	const value = body[field];
	if (typeof value !== 'string') throw new TypeError(`${field} is not text`);
	return value;
};

const readTextOrNull = (body: Body, field: string): string | null =>
	body[field] === null ? null : readText(body, field);

const parseNote = (value: unknown): Note => {
	if (!isRecord(value)) throw new TypeError('The note is not an object');
	return {
		_id: readText(value, '_id'),
		title: readText(value, 'title'),
		description: readText(value, 'description'),
		tag: readTextOrNull(value, 'tag'),
		date: Date.parse(readText(value, 'date')),
	};
};

export const parseNotesPage = (body: Body): NotesPage => {
	const { notes } = body;
	if (!isUnknownArray(notes)) throw new TypeError('The notes are not a list');
	return { notes: notes.map(parseNote), nextCursor: readTextOrNull(body, 'nextCursor') };
};

export const parseAddedNote = (body: Body): Note =>
	parseNote(body['note' satisfies keyof AddNoteReply]);

export const parseSummary = (body: Body): SummaryReply['summary'] => readText(body, 'summary');

export type User = UserDto;

export const parseUser = (body: Body): User => {
	const { user } = body;
	if (!isRecord(user)) throw new TypeError('The user is missing');
	return { id: readText(user, 'id'), name: readText(user, 'name') };
};

export const parseNothing = (): void => {};
