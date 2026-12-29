import { isRecord } from './guards.ts';

// express-validator checks the body but gives no types, so these readers check again

export const readText = (body: unknown, field: string): string => {
	const value = isRecord(body) ? body[field] : undefined;
	if (typeof value !== 'string') throw new TypeError(`${field} is not text`);
	return value;
};

export const readOptionalText = (body: unknown, field: string): string | null | undefined => {
	const value = isRecord(body) ? body[field] : undefined;
	return value === null || value === undefined ? value : readText(body, field);
};
