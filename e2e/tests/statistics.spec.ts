import { gunzipSync } from 'node:zlib';
import { addNote, deleteNote, expect, newUser, test } from '../fixtures.ts';
import { STATISTICS_URL } from '../ports.ts';

test('sends what the user does, but no private text', async ({ page }) => {
	const sent: string[] = [];
	await page.addInitScript(() => {
		// Without these, automated browsers send nothing or hide the data from this test
		Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
		Object.defineProperty(Navigator.prototype, 'userAgentData', { value: undefined });
		Object.defineProperty(Navigator.prototype, 'sendBeacon', { value: undefined });
	});
	await page.route(`${STATISTICS_URL}/**`, async (route) => {
		const body = route.request().postDataBuffer();
		if (body) sent.push((body[0] === 0x1f ? gunzipSync(body) : body).toString('utf8'));
		await route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } });
	});
	const user = { ...newUser(), name: 'Asha Statistics' };

	await page.goto('/signup');
	await page.getByLabel('Full Name').fill(user.name);
	await page.getByLabel('Username').fill(user.email);
	await page.getByLabel('Password', { exact: true }).fill(user.password);
	await page.getByRole('button', { name: 'Sign Up' }).click();

	await addNote(page, 'secret-title', 'secret-text of the note');
	await page.getByText('secret-text').click();
	await page.getByRole('button', { name: 'Edit note' }).click();
	const editor = page.getByRole('dialog', { name: 'Edit Note' });
	await editor.getByLabel('Tags:').fill('secret-tag');
	await editor.getByRole('button', { name: 'Save' }).click();
	await page.getByText('secret-tag').click();

	await page.getByRole('button', { name: 'Summarize note' }).click();
	const summary = page.getByRole('dialog', { name: 'AI Summary' });
	await summary.getByText('fake AI').click();
	await summary.getByRole('button', { name: 'Close' }).click();

	const search = page.getByRole('textbox', { name: 'Search notes' });
	await search.fill('secret-search');
	await expect(page.getByText(/no notes match/i)).toBeVisible();
	await search.fill('');

	await deleteNote(page);
	await page.getByRole('button', { name: 'Undo' }).click();
	await deleteNote(page);
	await page.getByRole('alert').getByRole('button', { name: 'Close' }).click();
	await expect(page.getByText('Note deleted')).toBeHidden();

	await page.getByRole('button', { name: user.name }).click();
	await page.getByRole('menuitem', { name: 'Logout' }).click();
	await page.getByRole('link', { name: 'Sign Up here' }).click();
	await page.getByRole('link', { name: 'Login Here' }).click();
	await expect(page.getByRole('button', { name: 'Log In' })).toBeVisible();
	await page.getByLabel('Username').fill(user.email);
	await page.getByLabel('Password', { exact: true }).fill(user.password);
	await page.getByRole('button', { name: 'Log In' }).click();
	await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();

	const data = () => sent.join('\n');
	for (const event of [
		'$pageview',
		'$autocapture',
		'$web_vitals',
		'$$heatmap',
		'signup',
		'login',
		'logout',
		'user menu opened',
		'note created',
		'note edited',
		'note deleted',
		'undo used',
		'search used',
		'summary made',
	]) {
		await expect.poll(data, { message: event, timeout: 10_000 }).toContain(`"event":"${event}"`);
	}
	expect(data()).toContain(user.name);
	const signupViews = data()
		.split('"event":')
		.filter((event) => event.startsWith('"$pageview"') && event.includes('"$pathname":"/signup"'));
	expect(signupViews).toHaveLength(2);
	for (const view of signupViews) expect(view).toContain('"$is_identified":false');

	for (const secret of ['secret-', 'fake AI', user.email, user.password]) {
		expect(data(), secret).not.toContain(secret);
	}

	// Without a login, the next person is a new visitor
	await page.context().clearCookies();
	await page.evaluate(() => localStorage.removeItem('user'));
	sent.length = 0;
	await page.goto('/login');
	await expect.poll(data).toContain('"event":"$pageview"');
	expect(data()).not.toContain('"$is_identified":true');
});
