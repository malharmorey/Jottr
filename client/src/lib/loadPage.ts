export const loadHome = () => import('../Components/Home');
export const loadAbout = () => import('../Components/About');
export const loadLogin = () => import('../Components/Login');
export const loadSignUp = () => import('../Components/SignUp');

// Gets the other pages early, so an open tab still has them after a deploy
export const loadAllPages = () => {
	void Promise.allSettled([loadHome(), loadAbout(), loadLogin(), loadSignUp()]);
};

const RELOADED = 'reloaded';
const TEN_SECONDS = 10_000;

// After a deploy, an open tab can ask for a file that is gone. A reload brings the new files.
export const loadPage = async <T>(load: () => Promise<T>): Promise<T> => {
	try {
		return await load();
	} catch (error) {
		if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < TEN_SECONDS) throw error;
		sessionStorage.setItem(RELOADED, String(Date.now()));
		window.location.reload();
		return new Promise(() => {});
	}
};
