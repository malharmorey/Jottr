import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateNote, type NoteFields } from '../api/notes';
import { LoginEndedError } from '../api/request';
import { notesQuery } from './notesQuery';
import { removeSummary } from '../lib/summaryCache';
import useAuth from './useAuth';
import { isOwner, meQuery } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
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
	const { queryKey } = notesQuery(userId);

	return useMutation({
		mutationFn: (edit: Edit) => updateNote(edit.original.id, changesOf(edit)),
		onMutate: async ({ original: { id }, draft }) => {
			void flushPendingDelete();
			await queryClient.cancelQueries({ queryKey: ['notes'] });
			const previous = queryClient.getQueryData(queryKey);
			queryClient.setQueryData(queryKey, (old) =>
				old
					? {
							...old,
							pages: old.pages.map((page) => ({
								...page,
								notes: page.notes.map((note) =>
									note._id === id ? { ...note, ...draft, date: Date.now() } : note
								),
							})),
						}
					: old
			);
			return { previous, userId };
		},
		onError: (error, edit, context) => {
			if (error instanceof LoginEndedError) {
				if (!context || !isOwner(context.userId)) return;
				useNoteModalStore.getState().reopen({ mode: 'edit', ...edit });
				return;
			}
			// After a logout, the old notes must not come back into memory
			if (context && queryClient.getQueryData(meQuery.queryKey)?.id === context.userId) {
				queryClient.setQueryData(notesQuery(context.userId).queryKey, context.previous);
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
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		},
	});
};
