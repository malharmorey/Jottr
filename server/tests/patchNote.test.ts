import mongoose from 'mongoose';
import app from '../app.ts';
import Note from '../models/Note.ts';
import { connectTestDb, clearTestDb, disconnectTestDb } from './db.ts';
import { messageOf } from './replies.ts';
import { loginOf } from './loginOf.ts';
import request from './request.ts';

const owner = new mongoose.Types.ObjectId();
const OLD = { title: 'Trip plan', description: 'Pack bags', tag: 'Travel' };

const createNote = () => Note.create({ user: owner, ...OLD, date: new Date(0) });
const patch = async (id: string, body: object, user = owner) =>
	request(app)
		.patch(`/api/notes/updatenote/${id}`)
		.set('Cookie', await loginOf(user))
		.send(body);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('a change of a part of a note', () => {
	it.each([
		[{ title: 'New title' }],
		[{ description: 'New text here' }],
		[{ tag: 'Home' }],
		[{ tag: '' }],
	])('saves only %j', async (change) => {
		const note = await createNote();
		const res = await patch(note.id, change);
		expect(res.status).toBe(200);
		const saved = await Note.findById(note.id).orFail();
		expect(saved).toMatchObject({ ...OLD, ...change });
		expect(saved.date.getTime()).toBeGreaterThan(0);
	});

	it('keeps both changes of two devices at the same time', async () => {
		const note = await createNote();
		await Promise.all([patch(note.id, { title: 'New title' }), patch(note.id, { tag: 'Home' })]);
		const saved = await Note.findById(note.id).orFail();
		expect(saved).toMatchObject({ ...OLD, title: 'New title', tag: 'Home' });
	});

	it('never changes the owner', async () => {
		const note = await createNote();
		const user = new mongoose.Types.ObjectId().toString();
		await patch(note.id, { title: 'New title', user, _id: user });
		expect((await Note.findById(note.id).orFail()).user?.toString()).toBe(owner.toString());
	});

	it.each([
		['nothing', {}],
		['an unknown field', { colour: 'red' }],
		['a short title', { title: 'ab' }],
		['a long title', { title: 'T'.repeat(201) }],
		['no text', { description: '' }],
		['a list', { title: ['long enough'] }],
		['null', { tag: null }],
	])('refuses %s', async (_case, body) => {
		const note = await createNote();
		expect((await patch(note.id, body)).status).toBe(400);
		expect(await Note.findById(note.id).orFail()).toMatchObject(OLD);
	});

	it('names each text that is too long', async () => {
		const note = await createNote();
		const title = await patch(note.id, { title: 'T'.repeat(201) });
		expect(messageOf(title)).toBe('title is too long');
		const both = await patch(note.id, { description: 'D'.repeat(10001), tag: 'G'.repeat(61) });
		expect(messageOf(both)).toBe('description and tag are too long');
	});

	it('gives one reply for a bad id, a missing note and a note of another user', async () => {
		const note = await createNote();
		const stranger = new mongoose.Types.ObjectId();
		const replies = [
			await patch('bad-id', { title: 'New title' }),
			await patch(stranger.toString(), { title: 'New title' }),
			await patch(note.id, { title: 'New title' }, stranger),
		];
		expect(replies.map((res) => [res.status, messageOf(res)])).toEqual(
			replies.map(() => [404, 'Note not found'])
		);
		expect(await Note.findById(note.id).orFail()).toMatchObject(OLD);
	});
});
