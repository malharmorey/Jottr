import type { NextFunction, Request, Response } from 'express';
import { validationResult } from 'express-validator';
import type { Failure, FieldFailure } from './wire.ts';

const tooLongMessage = (fields: string[]): string => {
	if (fields.length === 1) return `${fields[0]} is too long`;
	return `${fields.slice(0, -1).join(', ')} and ${fields.at(-1)} are too long`;
};

// isLength counts an emoji as 1, but the schema maxlength counts it as 2.
// Count the same way as the schema, so that nothing passes here and fails there.
export const maxLength = (max: number) => (value: unknown) =>
	typeof value === 'string' && value.length <= max;

export const validate = (
	req: Request,
	res: Response<Failure | FieldFailure>,
	next: NextFunction
) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		// "value" is what the user typed, also a password, so it does not go back
		const all = errors
			.array()
			.filter((error) => error.type === 'field')
			.map(({ type, msg, path, location }) => ({ type, msg: String(msg), path, location }));
		const tooLong = all.filter((e) => e.msg === tooLongMessage([e.path])).map((e) => e.path);
		if (tooLong.length === all.length) {
			return res.status(400).json({ success: false, message: tooLongMessage(tooLong) });
		}
		return res.status(400).json({ success: false, errors: all });
	}
	next();
};

type SchemaError = { errors?: Record<string, { kind: string }> };

export const formatMaxLengthError = ({ errors = {} }: SchemaError): string | null => {
	const fields = Object.entries(errors)
		.filter(([, { kind }]) => kind === 'maxlength')
		.map(([field]) => field);
	return fields.length ? tooLongMessage(fields) : null;
};
