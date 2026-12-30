import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import type { Note, NotesPage } from '../api/notes';
import { LoginEndedError } from '../api/request';
import { notesQuery } from './notesQuery';
import useAuth from './useAuth';
import useListViewStore from '../stores/listViewStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

const useNotesQuery = (select: (data: InfiniteData<NotesPage, string | null>) => Note[]) => {
	const { userId, isLoggedIn } = useAuth();
	const sort = useListViewStore((state) => state.sort);
	return useInfiniteQuery({
		...notesQuery(userId, sort),
		enabled: isLoggedIn,
		select,
		throwOnError: (error, query) => !query.state.data && !(error instanceof LoginEndedError),
	});
};

export const useNotes = () => {
	const pendingIds = usePendingDeleteStore((state) => state.ids);
	return useNotesQuery((data) =>
		data.pages.flatMap((page) => page.notes).filter((note) => !pendingIds.includes(note._id))
	);
};
