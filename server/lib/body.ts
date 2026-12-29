import { isRecord } from './guards.ts';

// express-validator has checked the body before a route reads it, but it gives no types. These
// readers check again, so the types are true. A wrong body here is our mistake, so they throw.

export const readText = (body: unknown, field: string): string => {
	const value = isRecord(body) ? body[field] : undefined;
	if (typeof value !== 'string') throw new TypeError(`${field} is not text`);
	return value;
};

export const readOptionalText = (body: unknown, field: string): string | null | undefined => {
	const value = isRecord(body) ? body[field] : undefined;
	return value === null || value === undefined ? value : readText(body, field);
};
