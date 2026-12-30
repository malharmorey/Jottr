import { expect, test } from '../fixtures.ts';

const publicPages = ['/about', '/login', '/signup'];

test('loads fonts from our own site', async ({ page }) => {
	const hosts = new Set<string>();
	page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
	await page.goto('/about');
	const loaded = () =>
		page.evaluate(() =>
			[...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family)
		);
	await expect.poll(loaded).toEqual(expect.arrayContaining(['Kalam', 'Raleway']));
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
		expect(html.match(/rel="preload"[^>]*as="font"|as="font"[^>]*rel="preload"/g)).toHaveLength(2);
		expect(html).toContain('rel="modulepreload"');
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
		['/robots.txt', 'Disallow:\n\nSitemap: https://jottr.app/sitemap.xml'],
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

test('the ready text of the about page stays while the page file loads', async ({ page }) => {
	const file = Promise.withResolvers<void>();
	await page.route(/\/assets\/About-.*\.js/, async (route) => {
		await file.promise;
		await route.continue();
	});
	await page.goto('/about', { waitUntil: 'commit' });
	const text = page.getByText('Your notes, AI-powered.');
	await expect(text).toBeVisible();
	await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length);
	await page.waitForTimeout(500);
	await expect(text).toBeVisible();
	file.resolve();
	await expect(page.getByRole('button', { name: 'Summarize again' })).toBeVisible();
});

test('an open tab still opens the other pages after a deploy', async ({ page }) => {
	await page.goto('/about', { waitUntil: 'networkidle' });
	await page.route('**/assets/**', (route) => route.abort());
	await page.getByRole('link', { name: /create a free account/i }).click();
	await expect(page.getByRole('button', { name: 'Sign Up' })).toBeVisible();
});

test('take me home works after an error', async ({ home }) => {
	await home.route('**/api/notes/getallnotes*', (route) => route.fulfill({ status: 502 }));
	await home.reload();
	await expect(home.getByRole('heading', { name: /houston/i })).toBeVisible();
	await home.unroute('**/api/notes/getallnotes*');
	await home.getByRole('link', { name: 'Take me home' }).click();
	await expect(home.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
});
