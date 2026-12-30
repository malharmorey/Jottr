import { infiniteQueryOptions, type QueryClient } from '@tanstack/react-query';
import { getNotes } from '../api/notes';
import useListViewStore from '../stores/listViewStore';

// Use this queryKey to change saved pages: it carries their type
export const notesQuery = (userId: string, sort = useListViewStore.getState().sort) =>
	infiniteQueryOptions({
		// a late reply for one user can never reach the list of the next user
		queryKey: ['notes', userId, sort],
		queryFn: ({ pageParam }: { pageParam: string | null }) => getNotes(pageParam, sort),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		meta: { skipGlobalError: true },
	});

export const reloadNotes = (client: QueryClient) => {
	const { sort } = useListViewStore.getState();
	// the saved list of the other sort is old now
	client.removeQueries({
		queryKey: ['notes'],
		type: 'inactive',
		predicate: ({ queryKey }) => queryKey[2] !== sort,
	});
	void client.invalidateQueries({ queryKey: ['notes'] });
};
