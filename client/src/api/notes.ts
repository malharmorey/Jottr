import { parseAddedNote, parseNothing, parseNotesPage, parseSummary } from './parse';
import { request } from './request';
import type { Sort } from '../stores/listViewStore';

export type { Note, NotesPage } from './parse';

export type NoteFields = { title: string; description: string; tag: string };

const headers = { 'Content-Type': 'application/json' };

const tooLong =
	'This note is too long. Notes in Hindi and similar scripts can have about 6,000 characters.';

export const getNotes = (cursor: string | null, sort: Sort = 'edited') =>
	request(
		`/api/notes/getallnotes?limit=20&sort=${sort}${cursor ? `&cursor=${cursor}` : ''}`,
		{ method: 'GET', headers },
		parseNotesPage,
		{ fallback: 'Unable to load your notes', tooLong }
	);

export const searchNotes = (q: string, cursor: string | null, sort: Sort) =>
	request(
		`/api/notes/search`,
		{
			method: 'POST',
			headers,
			body: JSON.stringify({ q, limit: 20, sort, cursor }),
		},
		parseNotesPage,
		{ fallback: 'Unable to search your notes', tooLong }
	);

export const addNote = ({ title, description, tag }: NoteFields) =>
	request(
		`/api/notes/addnote`,
		{
			method: 'POST',
			headers,
			body: JSON.stringify({ title, description, tag }),
		},
		parseAddedNote,
		{ fallback: 'Unable to add your note', tooLong }
	);

export const updateNote = (id: string, changes: Partial<NoteFields>) =>
	request(
		`/api/notes/updatenote/${id}`,
		{
			method: 'PATCH',
			headers,
			body: JSON.stringify(changes),
		},
		parseNothing,
		{ fallback: 'Unable to update your note', tooLong }
	);

export const deleteNote = (id: string) =>
	request(`/api/notes/deletenote/${id}`, { method: 'DELETE', headers }, parseNothing, {
		fallback: 'Unable to delete your note',
		tooLong,
	});

export const summarizeNote = (id: string) =>
	request(`/api/notes/summarize/${id}`, { method: 'POST', headers }, parseSummary, {
		fallback: 'Unable to summarize your note',
		tooLong,
	});
