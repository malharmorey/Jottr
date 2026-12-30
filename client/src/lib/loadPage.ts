import type Home from '../Components/Home';
import useNoteModalStore from '../stores/noteModalStore';

let home: typeof Home | undefined;

export const readHome = () => home;
export const loadHome = async () => {
	const file = await import('../Components/Home');
	home = file.default;
	return file;
};
export const loadUserMenu = () => import('../Components/UserMenu');
export const loadAbout = () => import('../Components/About');
export const loadLogin = () => import('../Components/Login');
export const loadSignUp = () => import('../Components/SignUp');

// Gets the other pages early, so an open tab still has them after a deploy
export const loadAllPages = () => {
	void Promise.allSettled([loadHome(), loadUserMenu(), loadAbout(), loadLogin(), loadSignUp()]);
};

const RELOADED = 'reloaded';

// After a deploy, an open tab can ask for a file that is gone. One reload brings the new files.
export const loadPage = async <T>(load: () => Promise<T>): Promise<T> => {
	try {
		const page = await load();
		sessionStorage.removeItem(RELOADED);
		return page;
	} catch (error) {
		// a reload would delete the text of an open note
		if (sessionStorage.getItem(RELOADED) || useNoteModalStore.getState().open) throw error;
		sessionStorage.setItem(RELOADED, 'yes');
		window.location.reload();
		return new Promise(() => {});
	}
};
