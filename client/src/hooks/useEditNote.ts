import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateNote, type NoteFields } from '../api/notes';
import { LoginEndedError } from '../api/request';
import { notesQuery, reloadNotes } from './notesQuery';
import { removeSummary } from '../lib/summaryCache';
import useAuth from './useAuth';
import { isOwner, meQuery } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import useListViewStore from '../stores/listViewStore';
import useNoteModalStore, { type OriginalNote } from '../stores/noteModalStore';
import { flushPendingDelete } from '../stores/pendingDelete';

type Edit = { original: OriginalNote; draft: NoteFields };

export const changesOf = ({ original, draft }: Edit): Partial<NoteFields> => ({
	...(draft.title !== original.title && { title: draft.title }),
	...(draft.description !== original.description && { description: draft.description }),
	...(draft.tag !== original.tag && { tag: draft.tag }),
});

export const useEditNote = () => {
	const { userId } = useAuth();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore.getState().showAlert;

	return useMutation({
		mutationFn: (edit: Edit) => updateNote(edit.original.id, changesOf(edit)),
		// Without this, an offline save waits in silence instead of showing an error
		networkMode: 'always',
		onMutate: async ({ original: { id }, draft }) => {
			void flushPendingDelete();
			await queryClient.cancelQueries({ queryKey: ['notes'] });
			const { queryKey } = notesQuery(userId);
			const { sort } = useListViewStore.getState();
			const previous = queryClient.getQueryData(queryKey);
			queryClient.setQueryData(queryKey, (old) => {
				const note = old?.pages.flatMap((page) => page.notes).find((item) => item._id === id);
				if (!old || !note) return old;
				const changed = { ...note, ...draft, date: Date.now() };
				const pages = old.pages.map((page) => ({
					...page,
					notes:
						sort === 'edited'
							? page.notes.filter((item) => item !== note)
							: page.notes.map((item) => (item === note ? changed : item)),
				}));
				if (sort === 'edited') pages[0]?.notes.unshift(changed);
				return { ...old, pages };
			});
			return { previous, queryKey, userId };
		},
		onError: (error, edit, context) => {
			if (context && isOwner(context.userId)) {
				useNoteModalStore.getState().reopen({ mode: 'edit', ...edit });
			}
			if (error instanceof LoginEndedError) return;
			// After a logout, the old notes must not come back into memory
			if (context && queryClient.getQueryData(meQuery.queryKey)?.id === context.userId) {
				queryClient.setQueryData(context.queryKey, context.previous);
			}
			showAlert(error.message, 'danger');
		},
		onSuccess: (_data, { original: { id } }) => {
			showAlert('Note updated', 'success');
			track('note edited');
			queryClient.removeQueries({ queryKey: ['summary', id] });
			removeSummary(id);
		},
		onSettled: () => {
			reloadNotes(queryClient);
		},
	});
};
