import SummaryUsage from '../models/SummaryUsage.ts';
import type { UserId } from '../models/User.ts';
import { isDuplicateKeyError } from './errors.ts';

const DAILY_LIMIT = 5;

const utcDay = () => new Date().toISOString().slice(0, 10);

const reserveSummary = async (userId: UserId, isRetry = false): Promise<boolean> => {
	try {
		const doc = await SummaryUsage.findOneAndUpdate(
			{ user: userId, day: utcDay(), count: { $lt: DAILY_LIMIT } },
			{ $inc: { count: 1 } },
			{ returnDocument: 'after', upsert: true }
		);
		return doc !== null;
	} catch (err) {
		if (!isDuplicateKeyError(err)) throw err;
		// The first requests of a day can all try to make its record, so the losers look again
		return isRetry ? false : reserveSummary(userId, true);
	}
};

const refundSummary = (userId: UserId) =>
	SummaryUsage.updateOne(
		{ user: userId, day: utcDay(), count: { $gt: 0 } },
		{ $inc: { count: -1 } }
	);

export { reserveSummary, refundSummary };
