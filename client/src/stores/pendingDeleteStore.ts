import { create } from 'zustand';

type PendingDeleteState = {
	ids: string[];
	add: (id: string) => void;
	remove: (id: string) => void;
};

const usePendingDeleteStore = create<PendingDeleteState>()((set) => ({
	ids: [],
	add: (id) => set((state) => ({ ids: [...state.ids, id] })),
	remove: (id) => set((state) => ({ ids: state.ids.filter((x) => x !== id) })),
}));

export default usePendingDeleteStore;
