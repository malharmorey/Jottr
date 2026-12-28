import { parseLogin } from './parse';
import { request } from './request';

const host = import.meta.env.VITE_HOST;

const headers = { 'Content-Type': 'application/json' };

export type LoginFields = { email: string; password: string };
export type SignupFields = LoginFields & { name: string };

// POST log in → { authToken }
export const login = ({ email, password }: LoginFields) =>
	request(
		`${host}/api/auth/login`,
		{
			method: 'POST',
			headers,
			body: JSON.stringify({ email, password }),
		},
		parseLogin,
		{ fallback: 'Unable to log in' }
	);

// POST create a new account → { authToken }
export const createUser = ({ name, email, password }: SignupFields) =>
	request(
		`${host}/api/auth/createUser`,
		{
			method: 'POST',
			headers,
			body: JSON.stringify({ name, email, password }),
		},
		parseLogin,
		{ fallback: 'Unable to sign up' }
	);
