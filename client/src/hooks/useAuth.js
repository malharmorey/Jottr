const TOKEN_KEY = 'token';

const decodeJwt = (token) => {
	if (!token) return null;
	try {
		const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
		// atob gives one character for each byte, but a name such as José needs UTF-8
		const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
		return JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return null;
	}
};

const useAuth = () => {
	const token = sessionStorage.getItem(TOKEN_KEY);
	const userName = decodeJwt(token)?.user?.name;

	const login = (authToken) => {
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
