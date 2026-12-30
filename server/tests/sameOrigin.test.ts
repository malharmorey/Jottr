import supertest from 'supertest';
import app from '../app.ts';
import { messageOf } from './replies.ts';

const post = (origin?: string) => {
	const req = supertest(app).post('/api/notes/search');
	return origin === undefined ? req : req.set('Origin', origin);
};

describe('changes only from our own page', () => {
	it.each([
		['no origin', undefined],
		['a hidden origin', 'null'],
		['another site', 'https://evil.com'],
		['a longer name', 'http://localhost:5173.evil.com'],
		['https in place of http', 'https://localhost:5173'],
		['another port', 'http://localhost:5174'],
	])('refuses %s', async (_case, origin) => {
		const res = await post(origin);
		expect(res.status).toBe(403);
		expect(messageOf(res)).toBe('Request refused');
	});

	it.each(['post', 'put', 'patch', 'delete'] as const)('checks %s', async (method) => {
		expect((await supertest(app)[method]('/api/auth/login')).status).toBe(403);
	});

	it('lets our own page and all reading requests through', async () => {
		expect((await post('http://localhost:5173')).status).toBe(401);
		expect((await supertest(app).get('/api/notes/getallnotes')).status).toBe(401);
		expect((await supertest(app).get('/')).status).toBe(200);
	});

	it('writes a warning for another site, but not for a page that only reads', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await supertest(app).get('/api/notes/getallnotes');
		expect(warn).not.toHaveBeenCalled();
		await supertest(app).get('/api/notes/getallnotes').set('Origin', 'https://evil.com');
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('never lets a shared cache keep a reply', async () => {
		const res = await supertest(app).get('/api/notes/getallnotes');
		expect(res.headers['cache-control']).toBe('no-store');
	});
});
