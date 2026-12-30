import { requireEnv } from './env.ts';

export const MAX_AGE = 24 * 60 * 60_000;

// Safari refuses a Secure cookie on http://localhost
const isSecure = requireEnv('CLIENT_ORIGIN').startsWith('https://');
const NAME = isSecure ? '__Host-id' : 'id';
const FLAGS = `Path=/; HttpOnly; SameSite=Strict${isSecure ? '; Secure' : ''}`;

export const cookieFor = (token: string) => `${NAME}=${token}; Max-Age=${MAX_AGE / 1000}; ${FLAGS}`;
export const emptyCookie = `${NAME}=; Max-Age=0; ${FLAGS}`;

export const readCookie = (header: string | undefined): string | null => {
	const pair = header?.split('; ').find((part) => part.startsWith(`${NAME}=`));
	const token = pair?.slice(NAME.length + 1) ?? '';
	return /^[\w-]{43}$/.test(token) ? token : null;
};
