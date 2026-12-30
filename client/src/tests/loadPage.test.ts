import { loadPage } from '../lib/loadPage';

const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

describe('a page file that is gone after a deploy', () => {
	it('never causes a second reload soon after the first', async () => {
		sessionStorage.setItem('reloaded', String(Date.now() - 1_000));
		await expect(loadPage(gone)).rejects.toThrow('Failed to fetch');
	});
});
