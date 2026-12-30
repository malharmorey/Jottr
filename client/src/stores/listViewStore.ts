import { create } from 'zustand';
import { isRecord } from '../lib/guards';

export const SORTS = { edited: 'Last edited', added: 'Date added' };
export const GROUPS = { month: 'Month', year: 'Year', none: 'No groups' };

export type Sort = keyof typeof SORTS;
export type Group = keyof typeof GROUPS;

const KEY = 'list-view';

export const isSort = (value: unknown): value is Sort => value === 'edited' || value === 'added';
export const isGroup = (value: unknown): value is Group =>
	value === 'month' || value === 'year' || value === 'none';

const readSaved = (): { sort: Sort; group: Group } => {
	let saved: unknown;
	try {
		saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
	} catch {
		// broken data counts as no data
	}
	const { sort, group } = isRecord(saved) ? saved : {};
	return { sort: isSort(sort) ? sort : 'edited', group: isGroup(group) ? group : 'month' };
};

type ListViewState = {
	sort: Sort;
	group: Group;
	change: (choice: { sort?: Sort; group?: Group }) => void;
};

const useListViewStore = create<ListViewState>()((set, get) => ({
	...readSaved(),
	change: (choice) => {
		set(choice);
		const { sort, group } = get();
		localStorage.setItem(KEY, JSON.stringify({ sort, group }));
	},
}));

export default useListViewStore;
