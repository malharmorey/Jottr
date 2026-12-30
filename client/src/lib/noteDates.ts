import dayjs from 'dayjs';
import type { Note } from '../api/notes';
import type { Group, Sort } from '../stores/listViewStore';

type DatedNote = Pick<Note, '_id' | 'date'>;

// The first part of a database id is the time of adding, in full seconds
export const addedAt = ({ _id, date }: DatedNote): number =>
	/^[0-9a-f]{24}$/i.test(_id) ? parseInt(_id.slice(0, 8), 16) * 1000 : date;

const SAVE_TIME = 5_000;

export const isEdited = (note: DatedNote): boolean => note.date - addedAt(note) > SAVE_TIME;

export const groupOf = (note: DatedNote, sort: Sort, group: Group): string => {
	if (group === 'none') return '';
	const time = sort === 'edited' ? note.date : addedAt(note);
	return dayjs(time).format(group === 'month' ? 'MMMM YYYY' : 'YYYY');
};
