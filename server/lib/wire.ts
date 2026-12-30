// Keep server/lib/wire.ts and client/src/api/wire.ts the same: CI compares them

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
export type UserDto = { id: string; name: string };
export type MeReply = { success: true; user: UserDto };
export type LoginReply = MeReply & { authToken: string };
export type SignupReply = LoginReply & { message: string };
export type LogoutReply = { success: true };

export type FieldError = { type: string; msg: string; path: string; location: string };

export type Failure = { success: false; message: string };
export type FieldFailure = { success: false; errors: FieldError[] };
export type AuthFailure = { success: false; errors: string };
