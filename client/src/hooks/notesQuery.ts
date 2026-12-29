import { infiniteQueryOptions } from '@tanstack/react-query';
import { getNotes } from '../api/notes';

// Use this queryKey to change saved pages: it carries their type
export const notesQuery = (token: string | null) =>
	infiniteQueryOptions({
		queryKey: ['notes'],
		queryFn: ({ pageParam }: { pageParam: string | null }) => getNotes(token, pageParam),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
	});
