import mongoose from 'mongoose';
import { isRecord } from './guards.ts';

// A unique index refused a second record with the same value
export const isDuplicateKeyError = (error: unknown): boolean =>
	error instanceof mongoose.mongo.MongoServerError && error.code === 11000;

const readNumber = (error: unknown, field: string): number | undefined => {
	const value = isRecord(error) ? error[field] : undefined;
	return typeof value === 'number' ? value : undefined;
};

const readText = (error: unknown, field: string): string | undefined => {
	const value = isRecord(error) ? error[field] : undefined;
	return typeof value === 'string' ? value : undefined;
};

// The HTTP status that a library puts on its errors
export const statusOf = (error: unknown): number | undefined => readNumber(error, 'status');

export const messageOf = (error: unknown): string => readText(error, 'message') ?? String(error);

// The extra facts that summarize.ts puts on its errors
export const readSummaryFailure = (error: unknown) => ({
	answered: isRecord(error) && error['answered'] === true,
	statusCode: readNumber(error, 'statusCode'),
	userMessage: readText(error, 'userMessage'),
});
