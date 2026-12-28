import { create } from 'zustand';

type ConfirmDeleteState = {
	id: string | null;
	open: (id: string) => void;
	close: () => void;
};

const useConfirmDeleteStore = create<ConfirmDeleteState>()((set) => ({
	id: null,
	open: (id) => set({ id }),
	close: () => set({ id: null }),
}));

export default useConfirmDeleteStore;
