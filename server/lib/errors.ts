import mongoose from 'mongoose';
import { isRecord } from './guards.ts';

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

export const statusOf = (error: unknown): number | undefined => readNumber(error, 'status');

export const messageOf = (error: unknown): string => readText(error, 'message') ?? String(error);

export const readSummaryFailure = (error: unknown) => ({
	answered: isRecord(error) && error['answered'] === true,
	statusCode: readNumber(error, 'statusCode'),
	userMessage: readText(error, 'userMessage'),
});
