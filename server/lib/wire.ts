// The JSON replies of the API. client/src/api/wire.ts has the same content, and CI compares
// the two files. Types only: no code and no imports.

export type NoteDto = {
	_id: string;
	user: string | null;
	title: string;
	description: string;
	tag: string | null;
	date: string;
	__v: number;
};

export type NotesPageReply = { success: true; notes: NoteDto[]; nextCursor: string | null };
export type AddNoteReply = { success: true; note: NoteDto; message: string };
export type UpdateNoteReply = { success: true; message: string; date: number };
export type DeleteNoteReply = { success: true; message: string };
export type SummaryReply = { success: true; summary: string };
export type LoginReply = { success: true; authToken: string };
export type SignupReply = { success: true; authToken: string; message: string };

export type FieldError = { type: string; msg: string; path: string; location: string };

export type Failure = { success: false; message: string };
export type FieldFailure = { success: false; errors: FieldError[] };
export type AuthFailure = { success: false; errors: string };
