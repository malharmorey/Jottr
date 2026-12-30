import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addNote, type NoteFields } from '../api/notes';
import { LoginEndedError } from '../api/request';
import { notesQuery } from './notesQuery';
import useAuth from './useAuth';
import { isOwner } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import useNoteModalStore from '../stores/noteModalStore';
import { flushPendingDelete } from '../stores/pendingDelete';

export const useAddNote = () => {
	const { userId } = useAuth();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore.getState().showAlert;

	return useMutation({
		mutationFn: (newNote: NoteFields) => addNote(newNote),
		onMutate: () => {
			void flushPendingDelete();
			return { userId };
		},
		onSuccess: (note) => {
			queryClient.setQueryData(notesQuery(userId).queryKey, (old) =>
				old
					? {
							...old,
							pages: old.pages.map((page, index) =>
								index === 0 ? { ...page, notes: [note, ...page.notes] } : page
							),
						}
					: old
			);
			showAlert('Note added', 'success');
			track('note created');
		},
		onError: (error, draft, context) => {
			if (error instanceof LoginEndedError) {
				if (!context || !isOwner(context.userId)) return;
				useNoteModalStore.getState().reopen({ mode: 'add', original: null, draft });
			} else showAlert(error.message, 'danger');
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		},
	});
};
