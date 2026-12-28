import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateNote, type NoteFields } from '../api/notes';
import { notesQuery } from './notesQuery';
import { flushPendingDelete } from './useDeleteNote';
import { removeSummary } from '../lib/summaryCache';
import useAuth from './useAuth';
import useAlertStore from '../stores/alertStore';

// edit a note, optimistically updating it and rolling back on error
export const useEditNote = () => {
	const { token } = useAuth();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore.getState().showAlert;
	const { queryKey } = notesQuery(token);

	return useMutation({
		mutationFn: ({ id, title, description, tag }: NoteFields & { id: string }) =>
			updateNote(token, id, { title, description, tag }),
		onMutate: async ({ id, title, description, tag }) => {
			flushPendingDelete();
			await queryClient.cancelQueries({ queryKey: ['notes'] });
			const previous = queryClient.getQueryData(queryKey);
			queryClient.setQueryData(queryKey, (old) =>
				old
					? {
							...old,
							pages: old.pages.map((page) => ({
								...page,
								notes: page.notes.map((note) =>
									note._id === id ? { ...note, title, description, tag, date: Date.now() } : note
								),
							})),
						}
					: old
			);
			return { previous };
		},
		onError: (error, _vars, context) => {
			queryClient.setQueryData(queryKey, context?.previous);
			showAlert(error.message, 'danger');
		},
		onSuccess: (_data, { id }) => {
			showAlert('Note updated', 'success');
			// drop the stale summary so the next open regenerates it
			queryClient.removeQueries({ queryKey: ['summary', id] });
			removeSummary(id);
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		},
	});
};
