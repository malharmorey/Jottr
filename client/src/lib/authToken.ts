import { isRecord } from './guards';

const TOKEN_KEY = 'token';

export const readToken = () => sessionStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => sessionStorage.setItem(TOKEN_KEY, token);
export const removeToken = () => sessionStorage.removeItem(TOKEN_KEY);

export const readUser = (token: string | null): { id?: string; name?: string } => {
	try {
		const payload = token?.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
		if (!payload) return {};
		// atob gives one character for each byte, but a name such as José needs UTF-8
		const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
		const content: unknown = JSON.parse(new TextDecoder().decode(bytes));
		const user = isRecord(content) ? content['user'] : undefined;
		if (!isRecord(user)) return {};
		return {
			...(typeof user['id'] === 'string' && { id: user['id'] }),
			...(typeof user['name'] === 'string' && { name: user['name'] }),
		};
	} catch {
		return {};
	}
};
