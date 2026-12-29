import type { NoteDocument } from '../models/Note.ts';
import type { NoteDto } from './wire.ts';

export const toNoteDto = (note: NoteDocument): NoteDto => ({
	_id: note._id.toString(),
	user: note.user?.toString() ?? null,
	title: note.title,
	description: note.description,
	tag: note.tag ?? null,
	date: note.date.toISOString(),
	__v: note.__v,
});
