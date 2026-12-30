import request from './request.ts';
import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf } from './replies.ts';
import { loginOf } from './loginOf.ts';

const HOUR = 60 * 60 * 1000;
const userId = new mongoose.Types.ObjectId();
let cookie: string;

const addNote = () =>
	request(app)
		.post('/api/notes/addnote')
		.set('Cookie', cookie)
		.send({ title: 'One more', description: 'One more note' });

// the first 4 bytes of an ObjectId are its creation time
const idFrom = (hoursAgo: number) => {
	const time = Math.floor((Date.now() - hoursAgo * HOUR) / 1000).toString(16);
	return new mongoose.Types.ObjectId(time + new mongoose.Types.ObjectId().toString().slice(8));
};
const seed = (count: number, hoursAgo: number, user = userId) =>
	Note.insertMany(
		Array.from({ length: count }, () => ({
			_id: idFrom(hoursAgo),
			user,
			title: 'Seeded',
			description: 'Seeded note',
		}))
	);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
	await clearTestDb();
	cookie = await loginOf(userId);
});

describe('note limits', () => {
	it('allows the 50th note in 24 hours and refuses the 51st', async () => {
		await seed(49, 23);
		expect((await addNote()).status).toBe(200);

		const blocked = await addNote();
		expect(blocked.status).toBe(429);
		expect(messageOf(blocked)).toBe('You can add 50 notes in 24 hours. Please try again later.');
		expect(await Note.countDocuments()).toBe(50);
	});

	it('does not count older notes for the 24 hours', async () => {
		await seed(60, 25);
		expect((await addNote()).status).toBe(200);
	});

	it('allows the 1,000th note, refuses the next, and allows it after a delete', async () => {
		await seed(999, 48);
		expect((await addNote()).status).toBe(200);

		const blocked = await addNote();
		expect(blocked.status).toBe(403);
		expect(messageOf(blocked)).toBe(
			'You have reached the limit of 1,000 notes. Delete some notes to add new ones.'
		);

		await Note.deleteOne({ user: userId });
		expect((await addNote()).status).toBe(200);
	});

	it('does not count the notes of other users', async () => {
		await seed(1000, 1, new mongoose.Types.ObjectId());
		expect((await addNote()).status).toBe(200);
	});

	it('still allows an edit at the limit', async () => {
		const [note] = await seed(50, 1);
		if (!note) throw new Error('No note was made');
		const res = await request(app)
			.patch(`/api/notes/updatenote/${note.id}`)
			.set('Cookie', cookie)
			.send({ title: 'Edited', description: 'Edited text' });
		expect(res.status).toBe(200);
	});
});
