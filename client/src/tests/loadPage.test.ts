import { loadPage } from '../lib/loadPage';
import useNoteModalStore from '../stores/noteModalStore';

const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

describe('a page file that is gone after a deploy', () => {
	it('causes no second reload, until a page file loads again', async () => {
		sessionStorage.setItem('reloaded', 'yes');
		await expect(loadPage(gone)).rejects.toThrow('Failed to fetch');
		expect(sessionStorage.getItem('reloaded')).toBe('yes');
		expect(await loadPage(async () => 'page')).toBe('page');
		expect(sessionStorage.getItem('reloaded')).toBeNull();
	});

	it('causes no reload while a note is open', async () => {
		useNoteModalStore.getState().openAdd();
		await expect(loadPage(gone)).rejects.toThrow('Failed to fetch');
	});
});
