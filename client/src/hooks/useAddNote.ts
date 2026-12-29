import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addNote, type NoteFields } from '../api/notes';
import { notesQuery } from './notesQuery';
import { flushPendingDelete } from './useDeleteNote';
import useAuth from './useAuth';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';

export const useAddNote = () => {
	const { token } = useAuth();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore.getState().showAlert;

	return useMutation({
		mutationFn: (newNote: NoteFields) => addNote(token, newNote),
		onMutate: () => {
			flushPendingDelete();
		},
		onSuccess: (note) => {
			queryClient.setQueryData(notesQuery(token).queryKey, (old) =>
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
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		},
	});
};
