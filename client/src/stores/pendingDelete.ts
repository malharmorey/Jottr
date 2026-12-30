import useAlertStore from './alertStore';
import usePendingDeleteStore from './pendingDeleteStore';

type PendingDelete = {
	id: string;
	timer: ReturnType<typeof setTimeout>;
	// false when the server did not delete the note
	flush: () => Promise<boolean>;
};

let pending: PendingDelete | null = null;

export const setPendingDelete = (task: PendingDelete) => {
	pending = task;
};

// Only the first caller gets true, so an old message can not delete or undo later
export const endPendingDelete = (id: string) => {
	if (pending?.id !== id) return false;
	clearTimeout(pending.timer);
	pending = null;
	useAlertStore.getState().dismissAlert();
	return true;
};

export const flushPendingDelete = async () => (await pending?.flush()) ?? true;

export const discardPendingDelete = () => {
	const id = pending?.id;
	if (!id) return;
	endPendingDelete(id);
	usePendingDeleteStore.getState().remove(id);
};
