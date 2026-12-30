import { expect, test } from '../fixtures.ts';

const publicPages = ['/about', '/login', '/signup'];

test('loads fonts from our own site', async ({ page }) => {
	const hosts = new Set<string>();
	page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
	await page.goto('/about');
	for (const font of ['700 16px Kalam', '400 16px Raleway']) {
		await expect
			.poll(() => page.evaluate((name) => document.fonts.check(name), font), { message: font })
			.toBe(true);
	}
	expect([...hosts]).toEqual(['localhost']);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('the about page has its text', async ({ page }) => {
		await page.goto('/about');
		await expect(page.getByText('Your notes, AI-powered.')).toBeVisible();
		await expect(page.getByRole('link', { name: /create a free account/i })).toBeVisible();
	});

	// A form that works before the script could put the password in the address
	test('the login and signup pages have no form', async ({ page }) => {
		for (const path of ['/login', '/signup']) {
			await page.goto(path);
			await expect(page.locator('form, input')).toHaveCount(0);
		}
	});
});

test('each public page has its own title and address', async ({ page }) => {
	const titles = new Set<string>();
	for (const path of publicPages) {
		const reply = await page.goto(path);
		expect(reply?.status()).toBe(200);
		const html = (await reply?.text()) ?? '';
		expect(html).toContain(`<link rel="canonical" href="https://jottr.app${path}" />`);
		expect(html).not.toContain('noindex');
		const title = /<title>(.*)<\/title>/.exec(html)?.[1] ?? '';
		await expect(page).toHaveTitle(title);
		titles.add(title);
	}
	expect(titles.size).toBe(publicPages.length);
});

test('an unknown address gets a real 404', async ({ page, request }) => {
	const reply = await page.goto('/nope');
	expect(reply?.status()).toBe(404);
	expect(await reply?.text()).toContain('noindex');
	await expect(page.getByRole('heading', { name: /lost in space/i })).toBeVisible();
	expect((await request.get('/assets/missing.js')).status()).toBe(404);
});

test('has the files for search engines', async ({ request }) => {
	for (const [path, text] of [
		['/robots.txt', 'Sitemap: https://jottr.app/sitemap.xml'],
		['/sitemap.xml', '<loc>https://jottr.app/about</loc>'],
		['/llms.txt', '# Jottr'],
	] as const) {
		const reply = await request.get(path);
		expect(reply.status(), path).toBe(200);
		expect(await reply.text()).toContain(text);
	}
});

test('reloads one time when a page file is gone', async ({ page }) => {
	let loads = 0;
	page.on('request', (request) => {
		if (request.isNavigationRequest()) loads += 1;
	});
	await page.route(/\/assets\/SignUp-.*\.js/, (route) => route.abort());
	await page.goto('/signup');
	await expect(page.getByRole('heading', { name: /houston/i })).toBeVisible();
	expect(loads).toBe(2);
});
