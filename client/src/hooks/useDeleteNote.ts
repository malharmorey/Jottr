import { useQueryClient } from '@tanstack/react-query';
import { deleteNote } from '../api/notes';
import { notesQuery } from './notesQuery';
import useAuth from './useAuth';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

const UNDO_WINDOW_MS = 10000;

type DeleteTask = {
	id: string;
	token: string | null;
	timer: ReturnType<typeof setTimeout>;
	flush: () => void;
};

let pending: DeleteTask | null = null;

export const flushPendingDelete = () => {
	if (pending) pending.flush();
};

export const useDeleteNote = () => {
	const { token } = useAuth();
	const queryClient = useQueryClient();

	const commit = async (task: DeleteTask) => {
		try {
			await deleteNote(task.token, task.id);
			track('note deleted');
			queryClient.setQueryData(notesQuery(task.token).queryKey, (old) =>
				old
					? {
							...old,
							pages: old.pages.map((page) => ({
								...page,
								notes: page.notes.filter((note) => note._id !== task.id),
							})),
						}
					: old
			);
			void queryClient.invalidateQueries({ queryKey: ['notes'] });
		} catch (error) {
			useAlertStore
				.getState()
				.showAlert(error instanceof Error ? error.message : String(error), 'danger');
		} finally {
			usePendingDeleteStore.getState().remove(task.id);
		}
	};

	const undo = (task: DeleteTask) => {
		track('undo used');
		clearTimeout(task.timer);
		if (pending === task) pending = null;
		usePendingDeleteStore.getState().remove(task.id);
		useAlertStore.getState().dismissAlert();
	};

	const commitNow = (task: DeleteTask) => {
		clearTimeout(task.timer);
		if (pending === task) pending = null;
		useAlertStore.getState().dismissAlert();
		void commit(task);
	};

	const requestDelete = (id: string) => {
		if (pending) commitNow(pending);

		usePendingDeleteStore.getState().add(id);

		const task: DeleteTask = {
			id,
			token,
			timer: setTimeout(() => commitNow(task), UNDO_WINDOW_MS),
			flush: () => commitNow(task),
		};
		pending = task;

		useAlertStore.getState().showUndoAlert(
			'Note deleted',
			() => undo(task),
			() => commitNow(task)
		);
	};

	return { requestDelete };
};
