import express from 'express';
import mongoose, { type QueryFilter } from 'mongoose';
import Note, { type NoteDocument } from '../models/Note.ts';
import { visitorKey } from '../middleware/netlifyProxy.ts';
import { requireUser } from '../middleware/requireUser.ts';
import { readOptionalText, readText } from '../lib/body.ts';
import { messageOf, readSummaryFailure } from '../lib/errors.ts';
import { isRecord } from '../lib/guards.ts';
import { reportError } from '../lib/reportError.ts';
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

// Also null for the note of another user, so the reply does not show that it exists
const findOwnNote = async (id: unknown, userId: string): Promise<NoteDocument | null> =>
	typeof id === 'string' && mongoose.isValidObjectId(id)
		? Note.findOne({ _id: id, user: userId })
		: null;

const readLimit = (value: unknown): number => {
	const isText = typeof value === 'string' || typeof value === 'number';
	const parsed = isText ? parseInt(String(value), 10) : NaN;
	return parsed > 0 ? Math.min(parsed, 50) : 20;
};

type Sort = 'added' | 'edited';
type Filter = QueryFilter<NoteDocument>;

const readSort = (value: unknown): Sort => (value === 'edited' ? 'edited' : 'added');

// Finds the notes after the last note of the page before. null: the cursor is broken.
const readCursor = (value: unknown, sort: Sort): Filter | null => {
	if (!value) return {};
	if (typeof value !== 'string') return null;
	if (sort === 'added') return mongoose.isValidObjectId(value) ? { _id: { $lt: value } } : null;

	// Notes can have the same time, so the cursor also holds the id
	const [time, id] = value.split('_');
	const date = new Date(Number(time || NaN));
	if (!id || !mongoose.isValidObjectId(id) || Number.isNaN(date.getTime())) return null;
	return { date: { $lte: date }, $or: [{ date: { $lt: date } }, { _id: { $lt: id } }] };
};

const cursorOf = ({ _id, date }: NoteDocument, sort: Sort): string =>
	sort === 'edited' ? `${Number(date)}_${_id.toString()}` : _id.toString();

// Reads one extra note to see if another page exists
const findPage = async (
	matches: Filter,
	after: Filter,
	sort: Sort,
	limit: number
): Promise<NotesPageReply> => {
	const batch = await Note.find({ ...matches, ...after })
		.sort(sort === 'edited' ? { date: -1, _id: -1 } : { _id: -1 })
		.limit(limit + 1);
	const notes = batch.slice(0, limit);
	const last = batch.length > limit ? notes.at(-1) : undefined;
	return {
		success: true,
		notes: notes.map(toNoteDto),
		nextCursor: last ? cursorOf(last, sort) : null,
	};
};

const summarizeLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 20,
	keyGenerator: visitorKey,
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	handler: (_req, res) => {
		res.status(429).json({ success: false, message: 'Too many summary requests, try again later' });
	},
});

const searchLimiter = rateLimit({
	windowMs: 60 * 1000,
	limit: 30,
	keyGenerator: visitorKey,
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	handler: (_req, res) => {
		res.status(429).json({ success: false, message: 'Too many searches, slow down a little' });
	},
});

const changeLimiter = rateLimit({
	windowMs: 60 * 1000,
	limit: 30,
	keyGenerator: (req) => req.user?.id ?? '',
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	handler: (_req, res) => {
		res.status(429).json({ success: false, message: 'Too many changes, slow down a little' });
	},
});

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
	'/getallnotes',
	requireUser,
	withUser<NotesPageReply | Failure>(async (req, res, user) => {
		try {
			const sort = readSort(req.query['sort']);
			const after = readCursor(req.query['cursor'], sort);
			if (!after) return res.status(400).json({ success: false, message: 'Invalid cursor' });
			res.json(await findPage({ user: user.id }, after, sort, readLimit(req.query['limit'])));
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

router.post(
	'/addnote',
	requireUser,
	[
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
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

router.patch(
	'/updatenote/:id',
	requireUser,
	changeLimiter,
	[
		body('title', 'Title should contain at least 3 characters')
			.optional()
			.isString()
			.bail()
			.isLength({ min: 3 })
			.custom(maxLength(200))
			.withMessage('title is too long'),
		body('description', 'Description must contain at least 5 characters')
			.optional()
			.isString()
			.bail()
			.isLength({ min: 5 })
			.custom(maxLength(10000))
			.withMessage('description is too long'),
		body('tag', 'Tag must be text')
			.optional()
			.isString()
			.bail()
			.custom(maxLength(60))
			.withMessage('tag is too long'),
	],
	validate,
	withUser<UpdateNoteReply | Failure>(async (req, res, user) => {
		try {
			const changes: Record<string, string> = {};
			for (const field of ['title', 'description', 'tag']) {
				const text = readOptionalText(req.body, field);
				if (typeof text === 'string') changes[field] = text;
			}
			if (!Object.keys(changes).length) {
				return res.status(400).json({ success: false, message: 'Nothing to update' });
			}
			const id = req.params['id'];
			const date = new Date();
			const note = mongoose.isValidObjectId(id)
				? await Note.findOneAndUpdate(
						{ _id: String(id), user: user.id },
						{ $set: { ...changes, date } },
						{ runValidators: true }
					)
				: null;
			if (!note) {
				return res.status(404).json({ success: false, message: 'Note not found' });
			}
			res.json({
				success: true,
				message: 'Your note has been updated successfully',
				date: date.getTime(),
			});
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

router.delete(
	'/deletenote/:id',
	requireUser,
	changeLimiter,
	withUser<DeleteNoteReply | Failure>(async (req, res, user) => {
		try {
			const note = await findOwnNote(req.params['id'], user.id);
			if (!note) {
				return res.status(404).json({ success: false, message: 'Note not found' });
			}

			await note.deleteOne();
			res.json({ success: true, message: 'Your note has been deleted successfully' });
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

router.post(
	'/summarize/:id',
	summarizeLimiter,
	requireUser,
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
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

// POST, so the search text is not in the URL logs
router.post(
	'/search',
	searchLimiter,
	requireUser,
	withUser<NotesPageReply | Failure>(async (req, res, user) => {
		const { cursor, limit, sort: rawSort, q: rawQ } = isRecord(req.body) ? req.body : {};
		// q can also be a list or an object
		const q = typeof rawQ === 'string' ? rawQ.trim() : '';
		// MongoDB can not search for a null character
		if (!q || q.length > 100 || q.includes('\0')) {
			return res
				.status(400)
				.json({ success: false, message: 'Search text must be 1 to 100 characters' });
		}
		try {
			const sort = readSort(rawSort);
			const after = readCursor(cursor, sort);
			if (!after) return res.status(400).json({ success: false, message: 'Invalid cursor' });
			const matches = { user: user.id, title: new RegExp(escapeRegex(q), 'i') };
			res.json(await findPage(matches, after, sort, readLimit(limit)));
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	})
);

export default router;
