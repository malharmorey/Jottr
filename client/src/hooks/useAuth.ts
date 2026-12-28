import { isRecord } from '../lib/guards';

const TOKEN_KEY = 'token';

// The name in the token, only to show it. The server checks the token.
const readUserName = (token: string | null): string | undefined => {
	try {
		const payload = token?.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
		if (!payload) return undefined;
		// atob gives one character for each byte, but a name such as José needs UTF-8
		const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
		const content: unknown = JSON.parse(new TextDecoder().decode(bytes));
		const user = isRecord(content) ? content['user'] : undefined;
		const name = isRecord(user) ? user['name'] : undefined;
		return typeof name === 'string' ? name : undefined;
	} catch {
		return undefined;
	}
};

const useAuth = () => {
	const token = sessionStorage.getItem(TOKEN_KEY);
	const userName = readUserName(token);

	const login = (authToken: string) => {
		sessionStorage.setItem(TOKEN_KEY, authToken);
	};

	const logout = () => {
		sessionStorage.removeItem(TOKEN_KEY);
	};

	return {
		token,
		userName,
		isLoggedIn: token !== null,
		login,
		logout,
	};
};

export default useAuth;
