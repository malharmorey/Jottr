import usePendingDeleteStore from './pendingDeleteStore';

type PendingDelete = {
	id: string;
	timer: ReturnType<typeof setTimeout>;
	flush: () => Promise<void>;
};

let pending: PendingDelete | null = null;

export const setPendingDelete = (task: PendingDelete) => {
	pending = task;
};

export const endPendingDelete = ({ id, timer }: Pick<PendingDelete, 'id' | 'timer'>) => {
	clearTimeout(timer);
	if (pending?.id === id) pending = null;
};

export const flushPendingDelete = async () => {
	await pending?.flush();
};

export const discardPendingDelete = () => {
	if (!pending) return;
	usePendingDeleteStore.getState().remove(pending.id);
	endPendingDelete(pending);
};
