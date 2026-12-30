import { isRecord, isUnknownArray } from '../lib/guards';

export class LoginEndedError extends Error {
	constructor() {
		super('Your login ended. Please log in again.');
	}
}

type Messages = {
	fallback: string;
	tooLong?: string;
};

export const request = async <Reply>(
	url: string,
	options: RequestInit,
	parse: (body: Record<string, unknown>) => Reply,
	{ fallback, tooLong }: Messages
): Promise<Reply> => {
	let response: Response;
	try {
		response = await fetch(url, options);
	} catch {
		throw new Error(fallback);
	}
	if (response.status === 401) throw new LoginEndedError();
	if (response.status === 413 && tooLong) throw new Error(tooLong);
	// a proxy or a crashed server can answer with HTML
	const body: unknown = await response.json().catch(() => ({}));
	const data = isRecord(body) ? body : {};
	if (!response.ok || !data['success']) {
		const { errors, message } = data;
		if (isUnknownArray(errors)) {
			throw new Error(errors.map((e) => (isRecord(e) ? e['msg'] : undefined)).join('; '));
		}
		throw new Error(typeof message === 'string' && message ? message : fallback);
	}
	try {
		return parse(data);
	} catch {
		throw new Error(fallback);
	}
};
