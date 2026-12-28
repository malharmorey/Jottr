import SummaryUsage from '../models/SummaryUsage.ts';
import type { UserId } from '../models/User.ts';
import { isDuplicateKeyError } from './errors.ts';

const DAILY_LIMIT = 5;

// UTC day string, e.g. '2026-06-14'
const utcDay = () => new Date().toISOString().slice(0, 10);

const reserveSummary = async (userId: UserId): Promise<boolean> => {
	try {
		const doc = await SummaryUsage.findOneAndUpdate(
			{ user: userId, day: utcDay(), count: { $lt: DAILY_LIMIT } },
			{ $inc: { count: 1 } },
			{ returnDocument: 'after', upsert: true }
		);
		return doc !== null;
	} catch (err) {
		if (isDuplicateKeyError(err)) return false;
		throw err;
	}
};

const refundSummary = (userId: UserId) =>
	SummaryUsage.updateOne(
		{ user: userId, day: utcDay(), count: { $gt: 0 } },
		{ $inc: { count: -1 } }
	);

export { reserveSummary, refundSummary, DAILY_LIMIT };
