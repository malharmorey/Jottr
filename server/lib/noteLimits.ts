import mongoose from 'mongoose';
import Note from '../models/Note.ts';
import type { UserId } from '../models/User.ts';

const DAILY_LIMIT = 50;
const TOTAL_LIMIT = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

type LimitReply = { status: 403 | 429; message: string };

// Gives the reply for a user at a limit, or null. An _id holds its creation time,
// so both counts read only the { user, _id } index and no note.
const checkNoteLimits = async (userId: UserId): Promise<LimitReply | null> => {
	const dayAgo = mongoose.Types.ObjectId.createFromTime(Math.floor((Date.now() - DAY_MS) / 1000));
	const [total, today] = await Promise.all([
		Note.countDocuments({ user: userId }).limit(TOTAL_LIMIT),
		Note.countDocuments({ user: userId, _id: { $gte: dayAgo } }).limit(DAILY_LIMIT),
	]);
	if (total >= TOTAL_LIMIT) {
		return {
			status: 403,
			message: 'You have reached the limit of 1,000 notes. Delete some notes to add new ones.',
		};
	}
	if (today >= DAILY_LIMIT) {
		return { status: 429, message: 'You can add 50 notes in 24 hours. Please try again later.' };
	}
	return null;
};

export default checkNoteLimits;
