import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import type { Note, NotesPage } from '../api/notes';
import { notesQuery } from './notesQuery';
import useAuth from './useAuth';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

const useNotesQuery = (select: (data: InfiniteData<NotesPage, string | null>) => Note[]) => {
	const { token, isLoggedIn } = useAuth();
	return useInfiniteQuery({
		...notesQuery(token),
		enabled: isLoggedIn,
		select,
		throwOnError: (_error, query) => !query.state.data,
		meta: { skipGlobalError: true },
	});
};

// notes of the current user, newest first from the server, minus any awaiting undo
export const useNotes = () => {
	const pendingIds = usePendingDeleteStore((state) => state.ids);
	return useNotesQuery((data) =>
		data.pages.flatMap((page) => page.notes).filter((note) => !pendingIds.includes(note._id))
	);
};
