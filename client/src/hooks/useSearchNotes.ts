import { useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { searchNotes } from '../api/notes';
import { track } from '../lib/statistics';
import useAuth from './useAuth';
import useListViewStore from '../stores/listViewStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

export const useSearchNotes = (q: string) => {
	const { userId, isLoggedIn } = useAuth();
	const sort = useListViewStore((state) => state.sort);
	const pendingIds = usePendingDeleteStore((state) => state.ids);

	useEffect(() => {
		if (q) track('search used');
	}, [q]);

	return useInfiniteQuery({
		queryKey: ['notes', userId, sort, 'search', q],
		queryFn: ({ pageParam }: { pageParam: string | null }) => searchNotes(q, pageParam, sort),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		enabled: isLoggedIn && q.length > 0,
		select: (data) =>
			data.pages.flatMap((page) => page.notes).filter((note) => !pendingIds.includes(note._id)),
		// the old results are in the wrong order after a change of the sort
		placeholderData: (previous, query) => (query?.queryKey[2] === sort ? previous : undefined),
	});
};
