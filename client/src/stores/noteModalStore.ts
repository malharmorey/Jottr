import { create } from 'zustand';
import type { Note, NoteFields } from '../api/notes';

const emptyDraft: NoteFields = { title: '', description: '', tag: '' };

export type OriginalNote = NoteFields & { id: string };

type OpenNote = { draft: NoteFields } & (
	{ mode: 'add'; original: null } | { mode: 'edit'; original: OriginalNote }
);
type ClosedNote = { open: false; mode: null; original: null; draft: NoteFields };

type NoteModalState = (ClosedNote | ({ open: true } & OpenNote)) & {
	openAdd: () => void;
	openEdit: (note: Omit<Note, 'date'>) => void;
	reopen: (note: OpenNote) => void;
	setField: (name: keyof NoteFields, value: string) => void;
	close: () => void;
};

const useNoteModalStore = create<NoteModalState>()((set) => ({
	open: false,
	mode: null,
	original: null,
	draft: emptyDraft,
	openAdd: () => set({ open: true, mode: 'add', original: null, draft: emptyDraft }),
	openEdit: ({ _id, title, description, tag }) => {
		const draft = { title, description, tag: tag ?? '' };
		set({ open: true, mode: 'edit', original: { id: _id, ...draft }, draft });
	},
	// never replaces a note that the user has opened since then
	reopen: (note) => set((state) => (state.open ? state : { open: true, ...note })),
	setField: (name, value) => set((state) => ({ draft: { ...state.draft, [name]: value } })),
	close: () => set({ open: false, mode: null, original: null, draft: emptyDraft }),
}));

export default useNoteModalStore;
