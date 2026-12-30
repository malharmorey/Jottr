import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { loginOf } from './loginOf.ts';
import { messageOf, nextCursorOf, notesOf } from './replies.ts';
import request from './request.ts';

const owner = new mongoose.Types.ObjectId();
let cookie: string;

// added in the order of the list, and edited on the given day
const createNotes = async (days: number[], user = owner) => {
	for (const day of days) {
		const date = new Date(Date.UTC(2026, 0, day));
		await Note.create({ user, title: `Milk day ${day}`, description: 'Some text', date });
	}
};

const list = (query: string) =>
	request(app).get(`/api/notes/getallnotes?${query}`).set('Cookie', cookie);
const search = (body: object) =>
	request(app)
		.post('/api/notes/search')
		.set('Cookie', cookie)
		.send({ q: 'milk', ...body });

type Read = (cursor: string) => ReturnType<typeof list>;
const readAll = async (read: Read) => {
	const titles: unknown[] = [];
	let cursor = '';
	do {
		const res = await read(cursor);
		expect(res.status).toBe(200);
		titles.push(...notesOf(res).map((note) => note.title));
		const next = nextCursorOf(res);
		cursor = typeof next === 'string' ? next : '';
	} while (cursor && titles.length < 50);
	return titles;
};

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(owner);
});

describe.each<[string, Read]>([
	['the list', (cursor) => list(`limit=2&sort=edited&cursor=${cursor}`)],
	['the search', (cursor) => search({ limit: 2, sort: 'edited', cursor })],
])('%s sorted by the last edit', (_name, read) => {
	it('shows each note one time, also with the same time, and never the notes of others', async () => {
		await createNotes([3, 9, 5, 5, 5, 1]);
		await createNotes([7], new mongoose.Types.ObjectId());
		expect(await readAll(read)).toEqual([9, 5, 5, 5, 3, 1].map((day) => `Milk day ${day}`));
	});

	it.each([
		'x',
		'_',
		'5',
		'abc_def',
		`99999999999999999_${owner.toString()}`,
		`x_${owner.toString()}`,
	])('refuses the broken cursor %s', async (cursor) => {
		const res = await read(cursor);
		expect(res.status).toBe(400);
		expect(messageOf(res)).toBe('Invalid cursor');
	});
});

it.each(['added', 'other', undefined])(
	'sorts the search by the day of adding with %s',
	async (sort) => {
		await createNotes([3, 9, 5]);
		expect(notesOf(await search({ sort })).map((note) => note.title)).toEqual(
			[5, 9, 3].map((day) => `Milk day ${day}`)
		);
	}
);

it.each(['sort=added', 'sort=other', ''])('sorts by the day of adding with "%s"', async (sort) => {
	await createNotes([3, 9, 5]);
	expect(await readAll((cursor) => list(`limit=2&${sort}&cursor=${cursor}`))).toEqual(
		[5, 9, 3].map((day) => `Milk day ${day}`)
	);
});

it('puts a changed note on top', async () => {
	await createNotes([3, 9, 5]);
	const first = await Note.findOne({ title: 'Milk day 3' }).orFail();
	await request(app)
		.patch(`/api/notes/updatenote/${first.id}`)
		.set('Cookie', cookie)
		.send({ tag: 'Home' });
	expect(notesOf(await list('sort=edited'))[0]?.title).toBe('Milk day 3');
});

it('has an index for the last edit', () => {
	expect(Note.schema.indexes().map(([fields]) => fields)).toContainEqual({
		user: 1,
		date: -1,
		_id: -1,
	});
});
