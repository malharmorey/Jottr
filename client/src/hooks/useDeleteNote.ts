import { useQueryClient } from '@tanstack/react-query';
import { deleteNote } from '../api/notes';
import { LoginEndedError } from '../api/request';
import { notesQuery } from './notesQuery';
import useAuth from './useAuth';
import { endLogin } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';
import { endPendingDelete, flushPendingDelete, setPendingDelete } from '../stores/pendingDelete';

const UNDO_WINDOW_MS = 10000;

export const useDeleteNote = () => {
	const { userId } = useAuth();
	const queryClient = useQueryClient();

	const commit = async (id: string) => {
		try {
			await deleteNote(id);
			track('note deleted');
			queryClient.setQueryData(notesQuery(userId).queryKey, (old) =>
				old
					? {
							...old,
							pages: old.pages.map((page) => ({
								...page,
								notes: page.notes.filter((note) => note._id !== id),
							})),
						}
					: old
			);
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			if (error instanceof LoginEndedError) endLogin(queryClient, message);
			else useAlertStore.getState().showAlert(message, 'danger');
		} finally {
			usePendingDeleteStore.getState().remove(id);
		}
	};

	const requestDelete = (id: string) => {
		void flushPendingDelete();
		usePendingDeleteStore.getState().add(id);

		const flush = () => {
			endPendingDelete({ id, timer });
			useAlertStore.getState().dismissAlert();
			return commit(id);
		};
		const undo = () => {
			track('undo used');
			endPendingDelete({ id, timer });
			usePendingDeleteStore.getState().remove(id);
			useAlertStore.getState().dismissAlert();
		};
		const timer = setTimeout(() => void flush(), UNDO_WINDOW_MS);
		setPendingDelete({ id, timer, flush });

		useAlertStore.getState().showUndoAlert('Note deleted', undo, () => void flush());
	};

	return { requestDelete };
};
