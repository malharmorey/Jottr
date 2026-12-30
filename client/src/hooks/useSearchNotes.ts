import { useEffect } from 'react';
import { useInfiniteQuery, keepPreviousData } from '@tanstack/react-query';
import { searchNotes } from '../api/notes';
import { track } from '../lib/statistics';
import useAuth from './useAuth';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

export const useSearchNotes = (q: string) => {
	const { userId, isLoggedIn } = useAuth();
	const pendingIds = usePendingDeleteStore((state) => state.ids);

	useEffect(() => {
		if (q) track('search used');
	}, [q]);

	return useInfiniteQuery({
		queryKey: ['notes', userId, 'search', q],
		queryFn: ({ pageParam }: { pageParam: string | null }) => searchNotes(q, pageParam),
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		enabled: isLoggedIn && q.length > 0,
		select: (data) =>
			data.pages.flatMap((page) => page.notes).filter((note) => !pendingIds.includes(note._id)),
		placeholderData: keepPreviousData,
	});
};
