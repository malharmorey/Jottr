import { vi } from 'vitest';
import type { Note } from '../api/notes';
import type { NoteDto } from '../api/wire';

// A note as the server sends it: the date is text
export const toReply = (note: Note): NoteDto => ({
	user: 'u1',
	__v: 0,
	...note,
	date: new Date(note.date).toISOString(),
});

// A real reply. Code can read it only one time, so make a new one for each request.
export const jsonReply = (body: unknown, ok = true) =>
	new Response(JSON.stringify(body), { status: ok ? 200 : 400 });

export const mockFetchOnce = (body: unknown, ok = true) =>
	vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonReply(body, ok));

export const mockFetch = (body: unknown, ok = true) =>
	vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(jsonReply(body, ok)));

// The address of a request, in each form that fetch accepts
export const urlOf = (input: RequestInfo | URL | undefined): string => {
	if (input === undefined) throw new Error('There was no request');
	return input instanceof Request ? input.url : String(input);
};

// A thrown fetch (network down) — the wrapper turns this into its fallback message.
export const mockFetchReject = () =>
	vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
