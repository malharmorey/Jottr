import { create } from 'zustand';

type AiSummaryState = {
	noteId: string | null;
	open: (noteId: string) => void;
	close: () => void;
};

const useAiSummaryStore = create<AiSummaryState>()((set) => ({
	noteId: null,
	open: (noteId) => set({ noteId }),
	close: () => set({ noteId: null }),
}));

export default useAiSummaryStore;
