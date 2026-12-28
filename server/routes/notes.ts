import express from 'express';
import mongoose, { type QueryFilter } from 'mongoose';
import Note, { type NoteDocument } from '../models/Note.ts';
import fetchuser from '../middleware/fetchuser.ts';
import { readOptionalText, readText } from '../lib/body.ts';
import { messageOf, readSummaryFailure } from '../lib/errors.ts';
import { isRecord } from '../lib/guards.ts';
import { toNoteDto } from '../lib/noteDto.ts';
import { withUser } from '../lib/withUser.ts';
import type {
	AddNoteReply,
	DeleteNoteReply,
	Failure,
	NotesPageReply,
	SummaryReply,
	UpdateNoteReply,
} from '../lib/wire.ts';
import { body } from 'express-validator';
import { formatMaxLengthError, maxLength, validate } from '../lib/validation.ts';
import { rateLimit } from 'express-rate-limit';
import { reserveSummary, refundSummary } from '../lib/quota.ts';
import checkNoteLimits from '../lib/noteLimits.ts';
import summarizeNote from '../lib/summarize.ts';

const router = express.Router();

// A bad id, a missing note and a note of another user all give null, so the reply is the same
const findOwnNote = async (id: unknown, userId: string): Promise<NoteDocument | null> =>
	typeof id === 'string' && mongoose.isValidObjectId(id)
		? Note.findOne({ _id: id, user: userId })
		: null;

// 1 to 50 notes for a page. A missing or wrong value gives 20.
const readLimit = (value: unknown): number => {
	const parsed = parseInt(String(value), 10);
	return parsed > 0 ? Math.min(parsed, 50) : 20;
};

// The id of the last note of the page before, or null for the first page
type Cursor = { valid: true; before: string | null } | { valid: false };

const readCursor = (value: unknown): Cursor => {
	if (!value) return { valid: true, before: null };
	return typeof value === 'string' && mongoose.isValidObjectId(value)
		? { valid: true, before: value }
		: { valid: false };
};

// One page, newest first. One extra note shows if another page exists.
const findPage = async (
	matches: QueryFilter<NoteDocument>,
	before: string | null,
	limit: number
): Promise<NotesPageReply> => {
	const batch = await Note.find(before ? { ...matches, _id: { $lt: before } } : matches)
		.sort({ _id: -1 })
		.limit(limit + 1);
	const notes = batch.slice(0, limit).map(toNoteDto);
	const nextCursor = batch.length > limit ? (notes.at(-1)?._id ?? null) : null;
	return { success: true, notes, nextCursor };
};

const summarizeLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 20,
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	handler: (_req, res) => {
		res.status(429).json({ success: false, message: 'Too many summary requests, try again later' });
	},
});

const searchLimiter = rateLimit({
	windowMs: 60 * 1000,
	limit: 30,
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	handler: (_req, res) => {
		res.status(429).json({ success: false, message: 'Too many searches, slow down a little' });
	},
});

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

//---------------------------------ROUTE 1---------------------------------
// fetching a page of a user's notes, newest first : get "api/notes/getallnotes".Login required
router.get(
	'/getallnotes',
	fetchuser,
	withUser<NotesPageReply | Failure>(async (req, res, user) => {
		try {
			const cursor = readCursor(req.query['cursor']);
			if (!cursor.valid) {
				return res.status(400).json({ success: false, message: 'Invalid cursor' });
			}
			res.json(await findPage({ user: user.id }, cursor.before, readLimit(req.query['limit'])));
		} catch {
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

//---------------------------------ROUTE 2---------------------------------
// Adding note of a user : POST "api/notes/addnote".Login required
router.post(
	'/addnote',
	fetchuser,
	[
		// Validating the input from user
		body('title', 'Title should contain at least 3 characters')
			.isString()
			.bail()
			.isLength({ min: 3 })
			.custom(maxLength(200))
			.withMessage('title is too long'),
		body('description', 'Description can not be blank')
			.isString()
			.bail()
			.notEmpty()
			.isLength({ min: 5 })
			.withMessage('Description must contain at least 5 characters')
			.custom(maxLength(10000))
			.withMessage('description is too long'),
		body('tag', 'Tag must be text')
			.optional({ values: 'null' })
			.isString()
			.bail()
			.custom(maxLength(60))
			.withMessage('tag is too long'),
	],
	validate,
	withUser<AddNoteReply | Failure>(async (req, res, user) => {
		try {
			const title = readText(req.body, 'title');
			const description = readText(req.body, 'description');
			const tag = readOptionalText(req.body, 'tag');
			const limit = await checkNoteLimits(user.id);
			if (limit) {
				return res.status(limit.status).json({ success: false, message: limit.message });
			}
			// Creating a new note
			const note = new Note({
				title,
				description,
				tag,
				user: user.id,
				date: new Date(),
			});
			await note.save();
			res.json({
				success: true,
				note: toNoteDto(note),
				message: 'Your note has been added successfully',
			});
		} catch (error) {
			if (error instanceof mongoose.Error.ValidationError) {
				const msg = formatMaxLengthError(error);
				if (msg) return res.status(400).json({ success: false, message: msg });
			}
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

//---------------------------------ROUTE 3---------------------------------
// Updating an existing note of a user : PUT "api/notes/updatenote".Login required
router.put(
	'/updatenote/:id',
	fetchuser,
	[
		// Validating the input from user
		body('title', 'Title should contain at least 3 characters')
			.isString()
			.bail()
			.isLength({ min: 3 })
			.custom(maxLength(200))
			.withMessage('title is too long'),
		body('description', 'Description can not be blank')
			.isString()
			.bail()
			.notEmpty()
			.isLength({ min: 5 })
			.withMessage('Description must contain at least 5 characters')
			.custom(maxLength(10000))
			.withMessage('description is too long'),
		body('tag', 'Tag must be text')
			.optional({ values: 'null' })
			.isString()
			.bail()
			.custom(maxLength(60))
			.withMessage('tag is too long'),
	],
	validate,
	withUser<UpdateNoteReply | Failure>(async (req, res, user) => {
		try {
			const title = readText(req.body, 'title');
			const description = readText(req.body, 'description');
			const tag = readOptionalText(req.body, 'tag');
			// Creating a new note object
			const newNote: { title?: string; date?: Date; description?: string; tag?: string } = {};
			if (title) {
				newNote.title = title;
				newNote.date = new Date();
			}
			if (description) {
				newNote.description = description;
			}
			if (tag) {
				newNote.tag = tag;
			}

			// Allowing the update only for the user's own note
			const note = await findOwnNote(req.params['id'], user.id);
			if (!note) {
				return res.status(404).json({ success: false, message: 'Note not found' });
			}

			// Updating note
			await Note.findByIdAndUpdate(note._id, { $set: newNote }, { runValidators: true });
			res.json({
				success: true,
				message: 'Your note has been updated successfully',
				date: Date.now(),
			});
		} catch (error) {
			if (error instanceof mongoose.Error.ValidationError) {
				const msg = formatMaxLengthError(error);
				if (msg) return res.status(400).json({ success: false, message: msg });
			}
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

//---------------------------------ROUTE 4---------------------------------
// Deleting an existing note of a user : DELETE "api/notes/deletenote".Login required
router.delete(
	'/deletenote/:id',
	fetchuser,
	withUser<DeleteNoteReply | Failure>(async (req, res, user) => {
		try {
			// Allowing deletion only for the user's own note
			const note = await findOwnNote(req.params['id'], user.id);
			if (!note) {
				return res.status(404).json({ success: false, message: 'Note not found' });
			}

			await note.deleteOne();
			res.json({ success: true, message: 'Your note has been deleted successfully' });
		} catch {
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

//---------------------------------ROUTE 5---------------------------------
// Summarizing a user's note via the AI helper : POST "api/notes/summarize/:id".Login required
router.post(
	'/summarize/:id',
	summarizeLimiter,
	fetchuser,
	withUser<SummaryReply | Failure>(async (req, res, user) => {
		try {
			const note = await findOwnNote(req.params['id'], user.id);
			if (!note) {
				return res.status(404).json({ success: false, message: 'Note not found' });
			}

			const reserved = await reserveSummary(user.id);
			if (!reserved) {
				return res
					.status(429)
					.json({ success: false, message: 'Daily summary limit reached, try again tomorrow' });
			}

			try {
				const summary = await summarizeNote(note);
				res.json({ success: true, summary });
			} catch (error) {
				const failure = readSummaryFailure(error);
				if (!failure.answered) await refundSummary(user.id);
				console.error('Summary generation failed:', messageOf(error));
				res.status(failure.statusCode || 502).json({
					success: false,
					message: failure.userMessage || 'Could not generate a summary, please try again',
				});
			}
		} catch {
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

//---------------------------------ROUTE 6---------------------------------
// Searching a user's notes by title, paged like getallnotes : POST "api/notes/search".Login required
// POST, because a URL stays in the request logs and the search text is private
router.post(
	'/search',
	searchLimiter,
	fetchuser,
	withUser<NotesPageReply | Failure>(async (req, res, user) => {
		const { cursor: rawCursor, limit, q: rawQ } = isRecord(req.body) ? req.body : {};
		// JSON can deliver q as an array/object — only a plain string may reach trim
		const q = typeof rawQ === 'string' ? rawQ.trim() : '';
		if (!q || q.length > 100) {
			return res
				.status(400)
				.json({ success: false, message: 'Search text must be 1 to 100 characters' });
		}
		try {
			const cursor = readCursor(rawCursor);
			if (!cursor.valid) {
				return res.status(400).json({ success: false, message: 'Invalid cursor' });
			}
			const matches = { user: user.id, title: new RegExp(escapeRegex(q), 'i') };
			res.json(await findPage(matches, cursor.before, readLimit(limit)));
		} catch {
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

export default router;
