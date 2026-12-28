import { validationResult } from 'express-validator';

const tooLongMessage = (fields) => {
	if (fields.length === 1) return `${fields[0]} is too long`;
	return `${fields.slice(0, -1).join(', ')} and ${fields.at(-1)} are too long`;
};

// isLength counts an emoji as 1, but the schema maxlength counts it as 2.
// Count the same way as the schema, so that nothing passes here and fails there.
export const maxLength = (max) => (value) => value.length <= max;

export const validate = (req, res, next) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		const all = errors.array();
		const tooLong = all.filter((e) => e.msg === tooLongMessage([e.path])).map((e) => e.path);
		if (tooLong.length === all.length) {
			return res.status(400).json({ success: false, message: tooLongMessage(tooLong) });
		}
		// "value" is what the user typed, also a password, so it does not go back
		const withoutValues = all.map(({ value: _value, ...error }) => error);
		return res.status(400).json({ success: false, errors: withoutValues });
	}
	next();
};

export const formatMaxLengthError = (err) => {
	const fields = Object.keys(err.errors || {}).filter((f) => err.errors[f].kind === 'maxlength');
	return fields.length ? tooLongMessage(fields) : null;
};
