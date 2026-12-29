import { infiniteQueryOptions } from '@tanstack/react-query';
import { getNotes } from '../api/notes';

// The key carries the type of the saved pages, so the hooks that change them use it too
export const notesQuery = (token: string | null) =>
	infiniteQueryOptions({
		queryKey: ['notes'],
		queryFn: ({ pageParam }: { pageParam: string | null }) => getNotes(token, pageParam),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
	});
