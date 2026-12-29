import { readToken, readUser, removeToken, saveToken } from '../lib/authToken';
import { forgetUser, identifyUser } from '../lib/statistics';

const useAuth = () => {
	const token = readToken();

	const login = (authToken: string) => {
		saveToken(authToken);
		identifyUser();
	};

	const logout = () => {
		removeToken();
		forgetUser();
	};

	return {
		token,
		userName: readUser(token).name,
		isLoggedIn: token !== null,
		login,
		logout,
	};
};

export default useAuth;
