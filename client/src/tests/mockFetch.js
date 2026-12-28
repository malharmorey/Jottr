import { vi } from 'vitest';

// A note as the server sends it: the date is text
export const toReply = (note) => ({
	user: 'u1',
	__v: 0,
	...note,
	date: new Date(note.date).toISOString(),
});

export const mockFetchOnce = (body, ok = true) =>
	vi.spyOn(global, 'fetch').mockResolvedValueOnce({
		ok,
		json: async () => body,
	});

export const mockFetch = (body, ok = true) =>
	vi.spyOn(global, 'fetch').mockResolvedValue({
		ok,
		json: async () => body,
	});

// A thrown fetch (network down) — the wrapper turns this into its fallback message.
export const mockFetchReject = () =>
	vi.spyOn(global, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
