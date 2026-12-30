import { parseNothing, parseUser } from './parse';
import { request } from './request';

export type { User } from './parse';

export type LoginFields = { email: string; password: string };
export type SignupFields = LoginFields & { name: string };

const post = (body: object) => ({
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify(body),
});

export const login = ({ email, password }: LoginFields) =>
	request('/api/auth/login', post({ email, password }), parseUser, {
		fallback: 'Unable to log in',
	});

export const createUser = ({ name, email, password }: SignupFields) =>
	request('/api/auth/createUser', post({ name, email, password }), parseUser, {
		fallback: 'Unable to sign up',
	});

export const getMe = () =>
	request('/api/auth/me', {}, parseUser, { fallback: 'The server is not ready' });

export const logout = () =>
	request('/api/auth/logout', post({}), parseNothing, { fallback: 'Unable to log out' });
