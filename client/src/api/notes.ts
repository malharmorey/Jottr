import { parseAddedNote, parseNothing, parseNotesPage, parseSummary } from './parse';
import { request } from './request';

export type { Note, NotesPage } from './parse';

export type NoteFields = { title: string; description: string; tag: string };

// null without a login. The server then answers with 401.
type Token = string | null;

const host = import.meta.env.VITE_HOST;

const headers = (token: Token) => ({
	'Content-Type': 'application/json',
	'auth-token': String(token),
});

const tooLong =
	'This note is too long. Notes in Hindi and similar scripts can have about 6,000 characters.';

// GET one page of the logged-in user's notes → { notes, nextCursor }
export const getNotes = (token: Token, cursor: string | null) =>
	request(
		`${host}/api/notes/getallnotes?limit=20${cursor ? `&cursor=${cursor}` : ''}`,
		{ method: 'GET', headers: headers(token) },
		parseNotesPage,
		{ fallback: 'Unable to load your notes', tooLong }
	);

// POST a search → one page of the user's notes whose titles match q → { notes, nextCursor }
export const searchNotes = (token: Token, q: string, cursor: string | null) =>
	request(
		`${host}/api/notes/search`,
		{
			method: 'POST',
			headers: headers(token),
			body: JSON.stringify({ q, limit: 20, cursor }),
		},
		parseNotesPage,
		{ fallback: 'Unable to search your notes', tooLong }
	);

// POST a new note → returns the created note
export const addNote = (token: Token, { title, description, tag }: NoteFields) =>
	request(
		`${host}/api/notes/addnote`,
		{
			method: 'POST',
			headers: headers(token),
			body: JSON.stringify({ title, description, tag }),
		},
		parseAddedNote,
		{ fallback: 'Unable to add your note', tooLong }
	);

// PUT update an existing note
export const updateNote = (token: Token, id: string, { title, description, tag }: NoteFields) =>
	request(
		`${host}/api/notes/updatenote/${id}`,
		{
			method: 'PUT',
			headers: headers(token),
			body: JSON.stringify({ title, description, tag }),
		},
		parseNothing,
		{ fallback: 'Unable to update your note', tooLong }
	);

// DELETE a note
export const deleteNote = (token: Token, id: string) =>
	request(
		`${host}/api/notes/deletenote/${id}`,
		{ method: 'DELETE', headers: headers(token) },
		parseNothing,
		{ fallback: 'Unable to delete your note', tooLong }
	);

// POST to generate an AI summary of a note
export const summarizeNote = (token: Token, id: string) =>
	request(
		`${host}/api/notes/summarize/${id}`,
		{ method: 'POST', headers: headers(token) },
		parseSummary,
		{ fallback: 'Unable to summarize your note', tooLong }
	);
