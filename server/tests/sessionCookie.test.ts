const TOKEN = 'a'.repeat(43);
const load = async (origin: string) => {
	vi.resetModules();
	vi.stubEnv('CLIENT_ORIGIN', origin);
	return import('../lib/sessionCookie.ts');
};
afterEach(() => vi.unstubAllEnvs());

describe('the login cookie', () => {
	it('is locked on the live site', async () => {
		const { cookieFor, emptyCookie } = await load('https://jottr.app');
		const flags = 'Path=/; HttpOnly; SameSite=Strict; Secure';
		expect(cookieFor(TOKEN)).toBe(`__Host-id=${TOKEN}; Max-Age=86400; ${flags}`);
		expect(emptyCookie).toBe(`__Host-id=; Max-Age=0; ${flags}`);
	});

	it('works without https on a developer computer', async () => {
		const { cookieFor, readCookie } = await load('http://localhost:5173');
		expect(cookieFor(TOKEN)).toBe(`id=${TOKEN}; Max-Age=86400; Path=/; HttpOnly; SameSite=Strict`);
		expect(readCookie(`id=${TOKEN}`)).toBe(TOKEN);
	});

	it.each([
		['alone', `__Host-id=${TOKEN}`, TOKEN],
		['between others', `a=1; __Host-id=${TOKEN}; b=2`, TOKEN],
		['missing', undefined, null],
		['empty', '__Host-id=', null],
		['too long', `__Host-id=${TOKEN}x`, null],
		['with other characters', `__Host-id={"$ne":1}${'a'.repeat(34)}`, null],
		['under a similar name', `x__Host-id=${TOKEN}; id=${TOKEN}`, null],
	])('reads the value when it is %s', async (_case, header, expected) => {
		const { readCookie } = await load('https://jottr.app');
		expect(readCookie(header)).toBe(expected);
	});
});
