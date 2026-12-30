import { infiniteQueryOptions } from '@tanstack/react-query';
import { getNotes } from '../api/notes';

// Use this queryKey to change saved pages: it carries their type
export const notesQuery = (userId: string) =>
	infiniteQueryOptions({
		// a late reply for one user can never reach the list of the next user
		queryKey: ['notes', userId],
		queryFn: ({ pageParam }: { pageParam: string | null }) => getNotes(pageParam),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		meta: { skipGlobalError: true },
	});
