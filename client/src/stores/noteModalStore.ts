import { create } from 'zustand';
import type { Note, NoteFields } from '../api/notes';

const emptyDraft: NoteFields = { title: '', description: '', tag: '' };

type NoteModalMode =
	| { open: false; mode: null; editId: null }
	| { open: true; mode: 'add'; editId: null }
	| { open: true; mode: 'edit'; editId: string };

type NoteModalState = NoteModalMode & {
	draft: NoteFields;
	openAdd: () => void;
	openEdit: (note: Omit<Note, 'date'>) => void;
	setField: (name: keyof NoteFields, value: string) => void;
	close: () => void;
};

const useNoteModalStore = create<NoteModalState>()((set) => ({
	open: false,
	mode: null,
	editId: null,
	draft: emptyDraft,
	openAdd: () => set({ open: true, mode: 'add', editId: null, draft: emptyDraft }),
	openEdit: (note) =>
		set({
			open: true,
			mode: 'edit',
			editId: note._id,
			draft: { title: note.title, description: note.description, tag: note.tag ?? '' },
		}),
	setField: (name, value) => set((state) => ({ draft: { ...state.draft, [name]: value } })),
	close: () => set({ open: false, mode: null, editId: null, draft: emptyDraft }),
}));

export default useNoteModalStore;
